// FUNDSIM_01 - guards 4 to 6: allow-list, ownership, projection.
import test from 'node:test';
import assert from 'node:assert';
import { setup } from './helpers.js';

// The Phase 0 table (wave plan 9.1), written out here on purpose: it must not be read from the code under test.
const TABLE: Record<string, string> = {
  reserve: 'citizen', cancel: 'citizen', callback: 'citizen',
  verify: 'merchant', unverify: 'merchant', pay: 'merchant', handover: 'merchant',
  approve: 'fund', unlockm: 'fund', reset: 'fund',
};
const UNKNOWN = ['release', 'expire', 's-expire', 's-wrong', 'next', 'go', '', 'toString', '__proto__', 'constructor'];
const reserveAt = (marketId: string, slot = 0) => ({ marketId, slot });

test('6 allow-list: every action x every account is exactly the Phase 0 table; unknown actions are 403', async () => {
  for (const account of ['citizen', 'merchant', 'fund'] as const) {
    for (const [a, owner] of Object.entries(TABLE)) {
      const s = setup(), citizen = await s.signedIn('citizen'), merchant = await s.signedIn('merchant');
      // Bring the state to where the action is legitimate, so that a 403 can only come from the table.
      const v: Record<string, unknown> = { reserve: reserveAt('m1'), verify: '000000', unlockm: 'm1' };
      if (['cancel', 'pay', 'handover', 'approve'].includes(a)) {
        const id = (await citizen.act('reserve', reserveAt('m1'))).json.view.reservations[0].id;
        v.cancel = v.pay = v.handover = id; v.approve = 'S0001';
        if (a !== 'cancel') await merchant.act('verify', (await s.full()).reservations[0]!.code);
        if (a === 'handover' || a === 'approve') await merchant.act('pay', id);
        if (a === 'approve') await merchant.act('handover', id);
      }
      const r = await (await s.signedIn(account)).act(a, v[a]);
      assert.strictEqual(r.status, account === owner ? 200 : 403, `${account} ${a}`);
    }
    const d = await setup().signedIn(account);
    for (const a of UNKNOWN) assert.strictEqual((await d.act(a)).status, 403, `${account} ${a}`);
  }
});

test('7 ownership: another family\'s reservation and another market are 403; scope stays inside the account\'s set', async () => {
  const s = setup(), f1 = await s.signedIn('citizen', 'f1'), f2 = await s.signedIn('citizen', 'f2');
  const m1 = await s.signedIn('merchant', 'm1'), m3 = await s.signedIn('merchant', 'm3');
  const id = (await f1.act('reserve', reserveAt('m1'))).json.view.reservations[0].id;
  const { code } = (await s.full()).reservations[0]!;
  assert.strictEqual((await f2.act('cancel', id)).status, 403);
  assert.deepStrictEqual((await m3.act('verify', code)).json.reason, 'othermarket');
  assert.strictEqual((await m1.act('verify', code)).json.ok, true);
  for (const a of ['pay', 'handover']) assert.strictEqual((await m3.act(a, id)).status, 403);
  assert.strictEqual((await m1.act('pay', id)).json.ok, true);
  assert.strictEqual((await m3.act('handover', id)).status, 403);
  assert.strictEqual((await f1.scope('m1')).status, 403);
  assert.strictEqual((await f1.scope('f9')).status, 403);
  assert.strictEqual((await m1.scope('f1')).status, 403);
  assert.strictEqual((await (await s.signedIn('fund')).scope('m1')).status, 403);
});

test('two markets verify at the same time without disturbing each other; handover needs this market\'s verification', async () => {
  const s = setup(), f1 = await s.signedIn('citizen', 'f1'), f2 = await s.signedIn('citizen', 'f2');
  const m1 = await s.signedIn('merchant', 'm1'), m3 = await s.signedIn('merchant', 'm3');
  const r1 = (await f1.act('reserve', reserveAt('m1'))).json.view.reservations[0];
  const r2 = (await f2.act('reserve', reserveAt('m3'))).json.view.reservations[0];
  await m1.act('verify', r1.code);
  assert.strictEqual((await m3.act('verify', r2.code)).json.view.ui.verifiedResId, r2.id);
  assert.strictEqual((await m1.act('pay', r1.id)).json.ok, true);
  await m1.act('unverify');
  assert.deepStrictEqual([(await m1.act('handover', r1.id)).json.ok, (await s.full()).settlements.length], [false, 0]);
  await m1.act('verify', r1.code);
  assert.strictEqual((await m1.act('handover', r1.id)).json.ok, true);
  assert.strictEqual((await m3.act('pay', r2.id)).json.ok, true);
});

test('8 projection leak scan over whole response bodies', async () => {
  const s = setup();
  const f1 = await s.signedIn('citizen', 'f1'), f2 = await s.signedIn('citizen', 'f2'), f3 = await s.signedIn('citizen', 'f3');
  const m1 = await s.signedIn('merchant', 'm1'), m3 = await s.signedIn('merchant', 'm3'), fund = await s.signedIn('fund');
  const everyone = [['f1', f1], ['f2', f2], ['f3', f3], ['m1', m1], ['m3', m3], ['fund', fund]] as const;
  const id1 = (await f1.act('reserve', reserveAt('m1'))).json.view.reservations[0].id;
  await f2.act('reserve', reserveAt('m3'));
  await f2.act('callback');
  const [r1, r2] = (await s.full()).reservations as unknown as [{ code: string }, { code: string }];

  const scan = async (step: string, extra: [string, string][] = []) => {
    const bodies = [...await Promise.all(everyone.map(async ([k, d]) => [k, (await d.state()).raw] as [string, string])), ...extra];
    for (const [who, raw] of bodies) {
      assert.strictEqual(raw.includes(r1.code), who === 'f1', `${step}: code 1 in ${who}`);
      assert.strictEqual(raw.includes(r2.code), who === 'f2', `${step}: code 2 in ${who}`);
      if (who.startsWith('f') && who !== 'fund') for (const other of ['f1', 'f2', 'f3']) if (other !== who) {
        assert.ok(!raw.includes(`"${other}"`), `${step}: ${other} in ${who}`);
        assert.ok(!raw.includes('الأسرة التجريبية ' + other[1]), `${step}: name of ${other} in ${who}`);
      }
      const view = JSON.parse(raw).view;
      assert.strictEqual(view.log.length > 0, who === 'fund', `${step}: log in ${who}`);
      if (who.startsWith('m')) {
        for (const r of [...view.reservations, ...view.settlements]) assert.strictEqual(r.marketId, who);
        assert.deepStrictEqual([Object.keys(view.tickets), Object.keys(view.comp), Object.keys(view.notes), view.markets.map((m: { id: string }) => m.id)], [[], [who], [who], [who]]);
      } else if (who !== 'fund') assert.deepStrictEqual([view.settlements, 'rejected' in view, 'ui' in view], [[], false, false]);
    }
  };
  await scan('reserved');
  await scan('verified', [['m1', (await m1.act('verify', r1.code)).raw]]);
  await scan('paid', [['m1', (await m1.act('pay', id1)).raw]]);
  await scan('handed over', [['m1', (await m1.act('handover', id1)).raw]]);
  await scan('used code', [['m1', (await m1.act('verify', r1.code)).raw]]);
});

test('D4.2: the merchant sees the member count only while that reservation is verified at that market', async () => {
  const s = setup(), f1 = await s.signedIn('citizen', 'f1'), f2 = await s.signedIn('citizen', 'f2'), m1 = await s.signedIn('merchant');
  const r1 = (await f1.act('reserve', reserveAt('m1'))).json.view.reservations[0];
  await f2.act('reserve', reserveAt('m1'));
  const families = async () => (await m1.state()).json.view.families;
  assert.ok((await families()).every((f: object) => !('members' in f)));
  await m1.act('verify', r1.code);
  assert.deepStrictEqual((await families()).map((f: { id: string; members?: number }) => [f.id, f.members]), [['f1', 6], ['f2', undefined]]);
  await m1.act('unverify');
  assert.ok((await families()).every((f: object) => !('members' in f)));
});

test('malformed action values are refused without touching the state', async () => {
  const s = setup(), c = await s.signedIn('citizen'), m = await s.signedIn('merchant'), fund = await s.signedIn('fund');
  const { rev } = (await c.state()).json;
  for (const v of [undefined, null, 'm1', {}, { marketId: 'm9', slot: 0 }, { marketId: 'm1', slot: 3 }, { marketId: 'm1', slot: '0' }]) assert.strictEqual((await c.act('reserve', v)).status, 400);
  for (const v of [undefined, 123456, '12345', '1234567', 'abcdef']) assert.strictEqual((await m.act('verify', v)).status, 400);
  assert.strictEqual((await fund.act('approve', 'S9999')).status, 400);
  assert.strictEqual((await fund.act('unlockm', 'm9')).status, 400);
  assert.strictEqual((await c.state()).json.rev, rev);
});
