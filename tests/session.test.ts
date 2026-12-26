// FUNDSIM_01 - guards 1 to 3: meeting code, attempt limit, sessions, store selection, request checks.
import test from 'node:test';
import assert from 'node:assert';
import { selectStore } from '../lib/store.js';
import { CODE, WRONG, setup } from './helpers.js';

test('3 sign-in: right 200, wrong 401, malformed or missing configuration 503', async () => {
  const s = setup();
  const ok = await s.device().login('citizen');
  assert.strictEqual(ok.status, 200);
  assert.deepStrictEqual(ok.json, { account: 'citizen', scope: 'f1' });
  assert.match(ok.headers['Set-Cookie']!, /^fundsim_sid=[0-9a-f]{32}; HttpOnly; Secure; SameSite=Lax; Path=\/; Max-Age=43200$/);
  const bad = await s.device().login('citizen', WRONG);
  assert.strictEqual(bad.status, 401);
  assert.deepStrictEqual(bad.json, { error: 'bad_code' });
  assert.strictEqual((await s.device().login('admin')).status, 400);
  for (const code of [undefined, '', '12345', '123456789', '12345a', ' 123456']) {
    const r = await setup({ env: { MEETING_CODE: code } }).device().login('citizen', code ?? '');
    assert.strictEqual(r.status, 503);
    assert.deepStrictEqual(r.json, { error: 'not_configured' });
  }
});

test('4 attempt limit (D4.3): the 31st wrong code is 429, a right code works after the window, other addresses are unaffected', async () => {
  const s = setup(), d = s.device();
  for (let i = 1; i <= 30; i++) assert.strictEqual((await d.login('fund', WRONG)).status, 401, 'attempt ' + i);
  const r = await d.login('fund', WRONG);
  assert.strictEqual(r.status, 429);
  assert.ok(r.json.retryAfterSec > 0 && r.json.retryAfterSec <= 600);
  assert.strictEqual((await d.login('fund')).status, 429);
  assert.strictEqual((await s.device('10.0.0.2').login('fund')).status, 200);
  s.clock.t += 601_000;
  assert.strictEqual((await d.login('fund')).status, 200);
});

test('4c attempt limit holds for parallel guesses: the right code hidden in a burst is refused', async () => {
  const s = setup(), d = s.device();
  const burst = await Promise.all([...Array(60).fill(WRONG), CODE].map(c => d.login('fund', c)));
  assert.strictEqual(burst.filter(r => r.status === 401).length, 30);
  assert.strictEqual(burst.at(-1)!.status, 429);
});

test('4d two right codes sent together at 29 wrong ones do not lock the address', async () => {
  const s = setup(), d = s.device();
  for (let i = 0; i < 29; i++) await d.login('fund', WRONG);
  await Promise.all([s.device().login('fund'), s.device().login('fund')]);
  assert.strictEqual((await d.login('fund')).status, 200);
});

test('4e refused attempts still in flight when the window ends buy nothing in the next window', async () => {
  const s = setup(), d = s.device(), store = s.store!;
  const takeBack = store.decrement.bind(store), late: (() => Promise<void>)[] = [];
  for (let i = 0; i < 30; i++) await d.login('fund', WRONG);
  store.decrement = async key => { late.push(() => takeBack(key)); };
  for (let i = 0; i < 20; i++) assert.strictEqual((await d.login('fund', WRONG)).status, 429);
  s.clock.t += 601_000;
  assert.strictEqual((await d.login('fund', WRONG)).status, 401);
  for (const f of late) await f();
  for (let i = 0; i < 29; i++) await d.login('fund', WRONG);
  assert.strictEqual((await d.login('fund', WRONG)).status, 429);
});

test('4b right codes are never counted', async () => {
  const s = setup();
  for (let i = 0; i < 35; i++) assert.strictEqual((await s.device().login('citizen')).status, 200);
});

test('5 session: none, unknown, expired and signed out are 401', async () => {
  const s = setup(), none = s.device();
  assert.strictEqual((await none.state()).status, 401);
  for (const [m, p] of [['POST', '/api/act'], ['POST', '/api/scope'], ['POST', '/api/logout']] as const) assert.strictEqual((await none.call(m, p, {})).status, 401);
  none.cookie = 'fundsim_sid=' + 'a'.repeat(32);
  assert.strictEqual((await none.state()).status, 401);

  const out = await s.signedIn('citizen'), old = out.cookie;
  assert.strictEqual((await out.state()).status, 200);
  assert.strictEqual((await out.call('POST', '/api/logout', {})).status, 200);
  out.cookie = old;
  assert.strictEqual((await out.state()).status, 401);

  const exp = await s.signedIn('citizen');
  s.clock.t += 12 * 3600_000 - 1000;
  assert.strictEqual((await exp.state()).status, 200);
  s.clock.t += 1001;
  assert.strictEqual((await exp.state()).status, 401);
});

test('11 store selection: no memory store on Vercel, no store names -> the API refuses with 503', async () => {
  assert.strictEqual(selectStore({ STORE: 'memory' })?.kind, 'memory');
  assert.strictEqual(selectStore({ STORE: 'memory', VERCEL: '1' }), null);
  assert.strictEqual(selectStore({}), null);
  assert.strictEqual(selectStore({ KV_REST_API_URL: 'https://store.test' }), null);
  assert.strictEqual(selectStore({ KV_REST_API_URL: 'not an address', KV_REST_API_TOKEN: 'x' }), null);
  for (const p of ['KV_REST_API', 'UPSTASH_REDIS_REST']) assert.strictEqual(selectStore({ VERCEL: '1', [p + '_URL']: 'https://store.test', [p + '_TOKEN']: 'x' })?.kind, 'redis');
  const d = setup({ store: selectStore({ STORE: 'memory', VERCEL: '1' }) }).device();
  for (const r of [await d.login('citizen'), await d.state(), await d.call('GET', '/api/health')]) assert.strictEqual(r.status, 503);
});

test('POST needs JSON and its own origin; every answer is no-store and noindex; health shows booleans only', async () => {
  const s = setup(), d = s.device(), body = { account: 'citizen', code: CODE };
  assert.strictEqual((await d.call('POST', '/api/login', body, { origin: 'https://evil.test' })).status, 403);
  assert.strictEqual((await d.call('POST', '/api/login', body, { origin: '' })).status, 403);
  assert.strictEqual((await d.call('POST', '/api/login', body, { 'content-type': 'text/plain' })).status, 415);
  const h = await d.call('GET', '/api/health');
  assert.deepStrictEqual(h.json, { ok: true, store: 'memory', codeConfigured: true, rev: 1 });
  for (const r of [h, await d.state(), await d.login('citizen'), await d.call('GET', '/api/nothing')]) {
    assert.strictEqual(r.headers['Cache-Control'], 'no-store');
    assert.strictEqual(r.headers['X-Robots-Tag'], 'noindex, nofollow');
  }
});
