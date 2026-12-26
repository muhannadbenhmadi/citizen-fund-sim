// FUNDSIM_01 - the meeting in miniature: three accounts over HTTP against the running dev server.
// Expected values are derived from the opening stock and family 1's quota, not copied from a run.
import assert from 'node:assert';

const BASE = process.env.SMOKE_URL ?? 'http://127.0.0.1:' + (process.env.PORT ?? 3000);
const code = process.env.MEETING_CODE;
if (!code) throw new Error('MEETING_CODE must be set for this process, the same as for the dev server');

const QUOTA = { oil: 18, tomato: 24, sugar: 12, flour: 24 }, AMOUNT = 183;
const OPENING = { oil: { a: 1000, r: 620, d: 300 }, tomato: { a: 2000, r: 1100, d: 700 }, sugar: { a: 800, r: 500, d: 260 }, flour: { a: 1600, r: 900, d: 550 } };
const moved = (r: number, d: number) => Object.fromEntries(Object.entries(OPENING).map(([k, s]) =>
  [k, { a: s.a, r: s.r + r * QUOTA[k as 'oil'], d: s.d + d * QUOTA[k as 'oil'] }]));

function device() {
  let cookie = '';
  const call = async (method: string, path: string, body?: unknown) => {
    const r = await fetch(BASE + path, { method, headers: { cookie, ...(body ? { origin: BASE, 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const set = r.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0]!;
    const raw = await r.text();
    return { status: r.status, raw, json: JSON.parse(raw) };
  };
  return { call, state: async () => (await call('GET', '/api/state')), act: (a: string, v?: unknown) => call('POST', '/api/act', { a, v }) };
}
const m1 = (view: any) => view.markets.find((m: any) => m.id === 'm1');
let last = 0;
const step = (n: number, text: string, rev: number) => { last = rev; console.log(`${n}. ${text} | rev ${rev}`); };

const citizen = device(), merchant = device(), fund = device(), stranger = device();

const health = (await stranger.call('GET', '/api/health')).json;
assert.deepStrictEqual([health.ok, health.codeConfigured, health.store], [true, true, 'memory']);
step(1, 'health: code configured, memory store', health.rev);

for (const [d, account] of [[citizen, 'citizen'], [merchant, 'merchant'], [fund, 'fund']] as const)
  assert.strictEqual((await d.call('POST', '/api/login', { account, code })).status, 200, account);
assert.strictEqual((await stranger.call('POST', '/api/login', { account: 'fund', code: code + 'x' })).status, 401);
assert.strictEqual((await stranger.state()).status, 401);
await fund.act('reset');
const start = (await citizen.state()).json;
assert.deepStrictEqual(m1(start.view).stock, OPENING);
step(2, 'three sign-ins, a wrong code refused', start.rev);

const reserved = (await citizen.act('reserve', { marketId: 'm1', slot: 0 })).json;
assert.strictEqual(reserved.ok, true);
const res = reserved.view.reservations[0];
assert.match(res.code, /^\d{6}$/);
const seen = await merchant.state();
assert.deepStrictEqual(seen.json.view.reservations.map((r: any) => [r.id, r.amount]), [[res.id, AMOUNT]]);
assert.ok(!seen.raw.includes(res.code) && !seen.raw.includes('"code"'));
assert.deepStrictEqual(m1(seen.json.view).stock, moved(1, 0));
step(3, 'citizen reserved; merchant sees it without the code', seen.json.rev);

const wrong = (await merchant.act('verify', res.code === '000000' ? '111111' : '000000')).json;
assert.deepStrictEqual([wrong.ok, wrong.reason, m1(wrong.view).fails], [false, 'unknown', 1]);
for (const [a, v] of [['verify', res.code], ['pay', res.id], ['handover', res.id]]) assert.strictEqual((await merchant.act(a!, v)).json.ok, true, a);
step(4, 'wrong code counted once, then right code, payment, handover', (await merchant.state()).json.rev);

const done = (await citizen.state()).json;
assert.strictEqual(done.view.reservations[0].status, 'received');
assert.match(done.view.notes.f1[0].title, /^تم استلام حصة /);
assert.deepStrictEqual(m1(done.view).stock, moved(0, 1));
step(5, 'citizen sees the handover and a notification; stock moved by the quota', done.rev);

const statement = (await fund.state()).json.view.settlements;
assert.deepStrictEqual(statement, [{ id: 'S0001', resId: res.id, marketId: 'm1', amount: AMOUNT, status: 'pending' }]);
assert.strictEqual((await fund.act('approve', 'S0001')).json.ok, true);
const paid = (await merchant.state()).json;
assert.strictEqual(paid.view.settlements[0].status, 'approved');
step(6, 'fund approved the statement; merchant sees it approved', paid.rev);

assert.strictEqual((await fund.act('reset')).json.ok, true);
const again = (await citizen.state()).json;
assert.deepStrictEqual([again.view.reservations, again.view.families[0].status, m1(again.view).stock], [[], 'none', OPENING]);
assert.ok(again.rev > paid.rev);
step(7, 'fund reset; citizen is back at the start', again.rev);
console.log('SMOKE PASS, final revision ' + last);
