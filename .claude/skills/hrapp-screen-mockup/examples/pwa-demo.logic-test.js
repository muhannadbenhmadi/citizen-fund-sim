// Runs the mock's pure logic (between LOGIC markers) through the demo scenario.
const fs = require('fs');
const assert = require('assert');
const html = fs.readFileSync(process.argv[2], 'utf8');
const src = html.split('/*LOGIC-START*/')[1].split('/*LOGIC-END*/')[0];
const api = new Function(src + '; return {ITEMS, initialState, famById, mktById, quota, quotaTotal, avail, shortages, reserve, verify, pay, handover, release, approve, unlock, stage};')();
const now = () => '00:00:00';
let seed = 7; const rng = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };

const s = api.initialState();
const f1 = api.famById(s, 'f1'), m1 = api.mktById(s, 'm1'), m2 = api.mktById(s, 'm2'), m3 = api.mktById(s, 'm3');

// quota from the proposal's example: 6 members
assert.deepStrictEqual(api.quota(f1).map(q => q.qty), [18, 24, 12, 24]);
assert.strictEqual(api.quotaTotal(f1), 183);
// availability from the proposal's stock table
assert.deepStrictEqual(api.ITEMS.map(i => api.avail(m1, i.id)), [80, 200, 40, 150]);
// m2 sugar: 8 kg left -> f1 (12) and f3 (16) short, f2 (8) fits
assert.deepStrictEqual(api.shortages(f1, m2), ['sugar']);
assert.deepStrictEqual(api.shortages(api.famById(s, 'f3'), m2), ['sugar']);
assert.deepStrictEqual(api.shortages(api.famById(s, 'f2'), m2), []);
assert.strictEqual(api.reserve(s, 'f1', 'm2', rng, now).reason, 'short');
assert.strictEqual(api.stage(s, f1), 0);

// reserve
const r = api.reserve(s, 'f1', 'm1', rng, now);
assert.ok(r.ok && /^\d{6}$/.test(r.res.code));
assert.strictEqual(m1.stock.oil.r, 638);
assert.strictEqual(api.avail(m1, 'oil'), 62);
assert.strictEqual(api.reserve(s, 'f1', 'm1', rng, now).reason, 'has');
assert.strictEqual(api.stage(s, f1), 1);

// wrong code three times -> locked
const wrong = r.res.code === '000000' ? '111111' : '000000';
assert.strictEqual(api.verify(s, 'm1', wrong, now).left, 2);
assert.strictEqual(api.verify(s, 'm1', wrong, now).left, 1);
assert.strictEqual(api.verify(s, 'm1', wrong, now).left, 0);
assert.strictEqual(api.verify(s, 'm1', r.res.code, now).reason, 'locked');
api.unlock(s, 'm1', now);

// right code, wrong market
assert.strictEqual(api.verify(s, 'm3', r.res.code, now).reason, 'othermarket');
// handover/pay before verify are refused
assert.strictEqual(api.pay(s, r.res.id, now).ok, false);
assert.strictEqual(api.handover(s, r.res.id, now).ok, false);
// verify -> pay -> handover
assert.ok(api.verify(s, 'm1', r.res.code, now).ok);
assert.strictEqual(api.stage(s, f1), 2);
assert.strictEqual(api.handover(s, r.res.id, now).ok, false); // not paid yet
assert.ok(api.pay(s, r.res.id, now).ok);
assert.strictEqual(api.pay(s, r.res.id, now).ok, false);      // no double payment
assert.strictEqual(api.release(s, r.res.id, 'expired', now).ok, false); // paid reservations do not expire
assert.strictEqual(api.stage(s, f1), 3);
assert.ok(api.handover(s, r.res.id, now).ok);
assert.strictEqual(api.handover(s, r.res.id, now).ok, false); // no double handover
assert.strictEqual(m1.stock.oil.r, 620);
assert.strictEqual(m1.stock.oil.d, 318);
assert.strictEqual(api.avail(m1, 'oil'), 62);
assert.deepStrictEqual(s.comp.m1, {oil: 18, tomato: 24, sugar: 12, flour: 24});
assert.strictEqual(s.settlements.length, 1);
assert.strictEqual(s.settlements[0].amount, 183);
assert.strictEqual(api.stage(s, f1), 4);

// used code, second reservation in same cycle
assert.strictEqual(api.verify(s, 'm1', r.res.code, now).reason, 'used');
assert.strictEqual(api.reserve(s, 'f1', 'm3', rng, now).reason, 'received');

// settlement approval, once
assert.ok(api.approve(s, 'S0001', now).ok);
assert.strictEqual(api.approve(s, 'S0001', now).ok, false);
assert.strictEqual(api.stage(s, f1), 5);

// release returns stock
const before = JSON.stringify(m3.stock);
const r2 = api.reserve(s, 'f2', 'm3', rng, now);
assert.ok(r2.ok);
assert.notStrictEqual(JSON.stringify(m3.stock), before);
assert.ok(api.release(s, r2.res.id, 'cancelled', now).ok);
assert.strictEqual(JSON.stringify(m3.stock), before);
assert.strictEqual(api.famById(s, 'f2').status, 'none');
assert.strictEqual(api.verify(s, 'm3', r2.res.code, now).reason, 'expired');

// invariant: available never negative anywhere
s.markets.forEach(m => api.ITEMS.forEach(i => assert.ok(api.avail(m, i.id) >= 0)));
console.log('all checks passed; rejected attempts counted:', s.rejected, '; log entries:', s.log.length);
