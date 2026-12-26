// FUNDSIM_01 - guard 7 and the shared cycle: compare-and-set, retry, reset, notifications, polling, the Redis adapter.
import test from 'node:test';
import assert from 'node:assert';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import * as logicJs from '../public/logic.js';
import { MemoryStore, selectStore } from '../lib/store.js';
import type { State } from '../lib/types.js';
import { CODE, WRONG, setup } from './helpers.js';

const logic: any = logicJs;
const at = (marketId: string, slot = 0) => ({ marketId, slot });

/** Holds the first two state reads until both have happened, so two actions really start on the same revision. */
class RacingStore extends MemoryStore {
  racing = false; private waiting: (() => void)[] = []; private seen = 0; lost = 0;
  override async read() {
    const doc = await super.read();
    if (this.racing && this.seen < 2) {
      this.seen++;
      await new Promise<void>(go => { this.waiting.push(go); if (this.waiting.length === 2) this.waiting.forEach(f => f()); });
    }
    return doc;
  }
  override async compareAndSet(rev: number, state: string) {
    const ok = await super.compareAndSet(rev, state);
    if (this.racing && !ok) this.lost++;
    return ok;
  }
}

test('9 compare-and-set: two reservations on one revision for the last stock - one ok, availability never negative', async () => {
  const store = new RacingStore(), s = setup({ store });
  const f1 = await s.signedIn('citizen', 'f1'), f2 = await s.signedIn('citizen', 'f2');
  // Leave market 3 with stock for family 1 (the larger share) alone, not for both.
  const doc = await store.read(), st: State = JSON.parse(doc.state!);
  for (const q of logic.quota(st.families[0])) { const k = st.markets[2]!.stock[q.id as 'oil']; k.a = k.r + k.d + q.qty; }
  await store.compareAndSet(doc.rev, JSON.stringify(st));

  store.racing = true;
  const out = await Promise.all([f1.act('reserve', at('m3')), f2.act('reserve', at('m3'))]);
  assert.strictEqual(store.lost, 1, 'the two writes really raced');
  assert.deepStrictEqual(out.map(r => r.status), [200, 200]);
  assert.strictEqual(out.filter(r => r.json.ok).length, 1);
  assert.strictEqual(out.find(r => !r.json.ok)!.json.reason, 'short');
  const after = await s.full();
  assert.strictEqual(after.reservations.length, 1);
  for (const i of logic.ITEMS) assert.ok(logic.avail(after.markets[2], i.id) >= 0);
});

test('10 retry: a failed first write is re-applied once on fresh state; a store that always loses answers 409', async () => {
  class Failing extends MemoryStore {
    fail = 0;
    override async compareAndSet(rev: number, state: string) { return this.fail-- > 0 ? false : super.compareAndSet(rev, state); }
  }
  const store = new Failing(), s = setup({ store }), c = await s.signedIn('citizen');
  await c.state();
  store.fail = 1;
  assert.strictEqual((await c.act('reserve', at('m1'))).json.ok, true);
  assert.strictEqual((await s.full()).reservations.length, 1);
  store.fail = 3;
  const busy = await c.act('callback');
  assert.deepStrictEqual([busy.status, busy.json], [409, { error: 'busy' }]);
});

test('12 reset: fund only, initial state again, revision increases, notification ids are not reused', async () => {
  const s = setup(), c = await s.signedIn('citizen'), fund = await s.signedIn('fund');
  const before = (await c.act('reserve', at('m1'))).json;
  const nid = (await s.full()).nid;
  assert.strictEqual((await c.act('reset')).status, 403);
  const r = await fund.act('reset');
  assert.ok(r.json.ok && r.json.rev > before.rev);
  const { nid: _n, notes, tickets, verified, ...core } = await s.full(), { ui: _ui, ...initial } = logic.initialState();
  assert.deepStrictEqual(core, initial);
  assert.ok(Object.values(notes).flat().every(n => n.id > nid));
  assert.deepStrictEqual([Object.values(tickets).flat(), Object.values(verified)], [[], [null, null, null]]);
});

test('13 notifications: each shared action tells the mock\'s audience, on the server, with the mock\'s text', async () => {
  const s = setup(), c = await s.signedIn('citizen'), m = await s.signedIn('merchant'), m3 = await s.signedIn('merchant', 'm3'), fund = await s.signedIn('fund');
  let last = 0;
  const fresh = async () => {
    const st = await s.full(), out = Object.entries(st.notes).flatMap(([k, l]) => l.filter(n => n.id > last).map(n => k + ': ' + n.title)).sort();
    last = st.nid;
    return out;
  };
  await c.state(); await fresh();
  const mon = new Intl.DateTimeFormat('ar-LY', { month: 'long', timeZone: 'Africa/Tripoli' }).format(new Date());
  const res = (await c.act('reserve', at('m1'))).json.view.reservations[0];
  assert.deepStrictEqual(await fresh(), ['f1: تم حجز حصة ' + mon, 'm1: حجز جديد']);
  const slot = res.slot.day + ' ' + res.slot.time, notes = (await s.full()).notes;
  assert.strictEqual(notes.f1![0]!.body, 'موعد الاستلام ' + slot + ' لدى السوق التجريبي 1. رمز الاستلام في صفحة «حصتي».');
  assert.strictEqual(notes.m1![0]!.body, 'الأسرة التجريبية 1 · ' + slot + ' · 183.00 د.ل');
  await m3.act('verify', res.code);
  assert.deepStrictEqual(await fresh(), ['fund: رمز استُعمل في سوق آخر']);
  const wrong = res.code === '000000' ? '111111' : '000000';
  await m.act('verify', wrong); await m.act('verify', wrong);
  assert.deepStrictEqual(await fresh(), []);
  await m.act('verify', wrong);
  assert.deepStrictEqual(await fresh(), ['fund: قفل المحاولات لدى السوق التجريبي 1']);
  assert.strictEqual((await m.act('verify', res.code)).json.reason, 'locked');
  await fund.act('unlockm', 'm1');
  assert.deepStrictEqual(await fresh(), ['m1: فُتح قفل المحاولات']);
  await m.act('verify', res.code);
  assert.deepStrictEqual(await fresh(), []);
  await m.act('pay', res.id);
  assert.deepStrictEqual(await fresh(), ['f1: تم الدفع عبر POS']);
  await m.act('handover', res.id);
  assert.deepStrictEqual(await fresh(), ['f1: تم استلام حصة ' + mon, 'fund: تسوية جديدة بانتظار الاعتماد', 'm1: استلام موثق']);
  await m.act('verify', res.code);
  assert.deepStrictEqual(await fresh(), ['fund: محاولة استعمال رمز مستلم']);
  await fund.act('approve', 'S0001');
  assert.deepStrictEqual(await fresh(), ['m1: اعتُمدت التسوية S0001']);
  await c.act('callback');
  assert.match((await fresh())[0]!, /^f1: استلمنا طلبكم T-\d{4}$/);
  const f2 = await s.signedIn('citizen', 'f2'), r2 = (await f2.act('reserve', at('m3'))).json.view.reservations[0];
  await fresh();
  await f2.act('cancel', r2.id);
  assert.deepStrictEqual(await fresh(), ['f2: أُلغي الحجز', 'm3: أُلغي حجز']);
});

test('poll: unchanged for the current revision; a newer revision than the cache forces a fresh read; a stale cached scope is noticed', async () => {
  const s = setup(), a = await s.signedIn('citizen', 'f1'), fund = await s.signedIn('fund');
  const { rev } = (await a.state()).json;
  assert.deepStrictEqual((await a.call('GET', '/api/state?rev=' + rev)).json, { rev, unchanged: true });
  // A second instance over the same store, with its own caches.
  const other = setup({ store: s.store }), b = other.device();
  b.cookie = a.cookie;
  assert.strictEqual((await b.state()).json.rev, rev);
  const { rev: newer } = (await a.act('callback')).json;
  assert.strictEqual((await b.call('GET', '/api/state?rev=' + newer)).json.rev, newer);
  await a.scope('f2');
  assert.strictEqual((await b.call('GET', '/api/state?rev=0&scope=f2')).json.me.scope, 'f2');
  assert.strictEqual((await fund.state()).json.rev, newer);
  // An action never trusts a cached session: signed out on one instance, refused at once on the other.
  await b.call('GET', '/api/state?rev=0&scope=f2');
  await a.call('POST', '/api/logout', {});
  assert.strictEqual((await b.act('callback')).status, 401);
});

test('scope switched in another tab: the poll at the current revision, a reload elsewhere and an action all answer with the new scope', async () => {
  const s = setup(), a = await s.signedIn('citizen', 'f1'), b = s.device(), elsewhere = setup({ store: s.store }).device();
  b.cookie = elsewhere.cookie = a.cookie;
  const { rev } = (await a.state()).json;
  await elsewhere.state();
  await b.scope('f2');
  assert.strictEqual((await a.call('GET', `/api/state?rev=${rev}&scope=f1`)).json.me?.scope, 'f2');
  assert.strictEqual((await elsewhere.state()).json.me.scope, 'f2');
  assert.strictEqual((await a.act('callback')).json.me?.scope, 'f2');
});

test('a store that throws: a plain 500 without the error text, and nothing but its name in the log', async t => {
  class Down extends MemoryStore { override async read(): Promise<never> { throw new TypeError('state with a code 123456'); } }
  const logged: unknown[][] = [];
  t.mock.method(console, 'error', (...a: unknown[]) => { logged.push(a); });
  const r = await setup({ store: new Down() }).device().call('GET', '/api/health');
  assert.deepStrictEqual([r.status, r.json, logged], [500, { error: 'server' }, [['api error:', 'TypeError']]]);
});

test('Vercel adapter: path, body, headers and the platform\'s client address reach the router', async () => {
  Object.assign(process.env, { STORE: 'memory', MEETING_CODE: CODE });
  const { default: fn } = await import('../api/index.js');
  const post = (code: string, ip: string) => fn.fetch(new Request('https://demo.test/api/login', {
    method: 'POST', body: JSON.stringify({ account: 'fund', code }),
    headers: { host: 'demo.test', origin: 'https://demo.test', 'content-type': 'application/json', 'x-forwarded-for': ip },
  }));
  for (let i = 0; i < 30; i++) assert.strictEqual((await post(WRONG, '10.1.1.1')).status, 401);
  assert.strictEqual((await post(CODE, '10.1.1.1')).status, 429);
  const ok = await post(CODE, '10.1.1.2');
  const state = await fn.fetch(new Request('https://demo.test/api/state?rev=-1', { headers: { cookie: ok.headers.get('set-cookie')!.split(';')[0]! } }));
  assert.deepStrictEqual([ok.status, state.status, state.headers.get('cache-control')], [200, 200, 'no-store']);
});

test('Redis store: the real client over HTTP against a local stand-in runs a cycle, a lost race and the attempt limit', async () => {
  // Minimal Upstash REST stand-in. The two scripts are recognised by their text and mirrored in JavaScript.
  const hash = new Map<string, string>(), keys = new Map<string, string>();
  const run = ([name, ...a]: (string | number)[]): unknown => {
    const k = String(a[0]);
    switch (String(name).toLowerCase()) {
      case 'hmget': return a.slice(1).map(f => hash.get(String(f)) ?? null);
      case 'get': return keys.get(k) ?? null;
      case 'set': keys.set(k, String(a[1])); return 'OK';
      case 'del': return keys.delete(k) ? 1 : 0;
      case 'ttl': return keys.has(k) ? 600 : -2;
      case 'eval': {
        const key = String(a[2]);
        if (k.includes("'DECR'")) { if (Number(keys.get(key) ?? 0) > 0) keys.set(key, String(Number(keys.get(key)) - 1)); return 1; }
        if (k.includes("'EXPIRE'")) { if (Number(keys.get(key) ?? 0) >= Number(a[4])) return 0; keys.set(key, String(Number(keys.get(key) ?? 0) + 1)); return 1; }
        if ((hash.get('rev') ?? '0') !== String(a[3])) return 0;
        hash.set('rev', String(a[4])); hash.set('state', String(a[5])); return 1;
      }
    }
    throw new Error('unexpected command ' + name);
  };
  const enc = (v: unknown): unknown => typeof v === 'string' ? Buffer.from(v).toString('base64') : Array.isArray(v) ? v.map(enc) : v;
  const srv = createServer(async (q, r) => {
    let text = ''; for await (const c of q) text += c;
    const cmd = JSON.parse(text), b64 = q.headers['upstash-encoding'] === 'base64';
    const one = (c: (string | number)[]) => ({ result: b64 ? enc(run(c)) : run(c) });
    r.setHeader('content-type', 'application/json');
    r.end(JSON.stringify(Array.isArray(cmd[0]) ? cmd.map(one) : one(cmd)));
  });
  await new Promise<void>(go => srv.listen(0, '127.0.0.1', go));
  try {
    const store = selectStore({ VERCEL: '1', KV_REST_API_URL: 'http://127.0.0.1:' + (srv.address() as AddressInfo).port, KV_REST_API_TOKEN: 'x' });
    assert.strictEqual(store?.kind, 'redis');
    const s = setup({ store }), c = await s.signedIn('citizen'), m = await s.signedIn('merchant');
    const res = (await c.act('reserve', at('m1'))).json;
    assert.deepStrictEqual([res.ok, res.rev], [true, 2]);
    const { id, code } = res.view.reservations[0];
    for (const [a, v] of [['verify', code], ['pay', id], ['handover', id]]) assert.strictEqual((await m.act(a, v)).json.ok, true);
    assert.strictEqual((await c.state()).json.view.reservations[0].status, 'received');
    assert.strictEqual(await store.compareAndSet(1, '{}'), false);
    for (let i = 0; i < 30; i++) assert.strictEqual((await c.login('fund', WRONG)).status, 401);
    assert.strictEqual((await c.login('fund', WRONG)).status, 429);
  } finally { srv.close(); srv.closeAllConnections(); }
});
