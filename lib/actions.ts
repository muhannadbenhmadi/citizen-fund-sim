// FUNDSIM_01 - the closed table action -> account (guard 4), the ownership checks (guard 5) and the mock's notifications.
import { randomInt } from 'node:crypto';
import * as logicJs from '../public/logic.js';
import { ACCOUNTS } from './accounts.js';
import { mon, now, slots } from './dates.js';
import type { Account, Market, Reservation, Session, State } from './types.js';

const logic: any = logicJs; // plain JavaScript by ruling LA-6
const rng = () => randomInt(0, 2 ** 32) / 2 ** 32;
const money = (n: number) => n.toFixed(2) + ' د.ل';

/** 'forbidden' = 403, 'bad_request' = 400, a reason = a business refusal, null = done. */
export type Outcome = { error: 'forbidden' | 'bad_request' } | { reason: string } | null;
const FORBIDDEN = { error: 'forbidden' } as const, BAD = { error: 'bad_request' } as const;
const refusal = (r: { ok: boolean; reason?: string }): Outcome => r.ok ? null : { reason: r.reason ?? 'refused' };

function push(s: State, k: string, title: string, body: string, tone: string) {
  s.notes[k]!.unshift({ id: ++s.nid, title, body, tone, when: now().slice(0, 5), unread: true });
}

/** The mock's fresh(): initial state plus the seeded notifications. Ids continue after `nid`, so a reset never reuses one. */
export function freshState(nid = 0): State {
  const { ui: _ui, ...base } = logic.initialState();
  const s: State = { ...base, nid, notes: { fund: [] }, tickets: {}, verified: {} };
  const add = (k: string, title: string, body: string, tone: string, when: string, unread: boolean) =>
    s.notes[k]!.push({ id: ++s.nid, title, body, tone, when, unread });
  s.families.forEach(f => {
    s.notes[f.id] = []; s.tickets[f.id] = [];
    add(f.id, 'فُتح حجز حصة ' + mon(), 'يمكنكم حجز حصة الأسرة واختيار السوق وموعد الاستلام.', 'info', 'قبل يومين', true);
    add(f.id, 'تحديث بيانات الأسرة', 'عدد الأفراد المعتمد ' + f.members + ' وفق السجل المدني.', 'ok', 'قبل 5 أيام', false);
  });
  s.markets.forEach(m => {
    s.notes[m.id] = []; s.verified[m.id] = null;
    logic.ITEMS.forEach((i: any) => {
      const av = logic.avail(m, i.id), a = m.stock[i.id as 'oil'].a;
      if (av / a < 0.06) {
        add(m.id, 'اقترب نفاد ' + i.name, 'المتاح ' + av + ' ' + i.unit + ' من ' + a + '. أُرسل طلب التعويض إلى تاجر الجملة.', 'warn', 'قبل ساعة', true);
        add('fund', i.name + ' قارب النفاد لدى ' + m.name, 'المتاح ' + av + ' ' + i.unit + ' من ' + a + '.', 'warn', 'قبل ساعة', true);
      }
    });
    add(m.id, 'اكتملت المطابقة اليومية', 'لا فروقات بين المخصص والمحجوز والمستلم.', 'ok', 'اليوم 06:00', false);
  });
  add('fund', 'اكتملت المطابقة اليومية', 'لا فروقات في الأسواق الثلاثة.', 'ok', 'اليوم 06:00', false);
  return s;
}

/** Runs a logic call with this market's verified reservation in the logic's single slot. */
function atMarket<T>(s: State, mid: string, call: () => T): T {
  s.ui = { verifiedResId: s.verified[mid] ?? null };
  try { return call(); } finally { s.verified[mid] = s.ui!.verifiedResId; delete s.ui; }
}

const market = (s: State, id: unknown) => s.markets.find(m => m.id === id);
const family = (s: State, id: string) => s.families.find(f => f.id === id)!;
/** A reservation of someone else and one that does not exist are answered alike. */
const ownRes = (s: State, id: unknown, key: 'familyId' | 'marketId', scope: string): Reservation | undefined =>
  s.reservations.find(r => r.id === id && r[key] === scope);

type Run = (s: State, scope: string, v: any) => Outcome;

const reserve: Run = (s, fid, v) => {
  const m = market(s, v?.marketId), sl = Number.isInteger(v?.slot) ? slots()[v.slot] : undefined;
  if (!m || !sl) return BAD;
  const f = family(s, fid), r = logic.reserve(s, fid, m.id, rng, now);
  if (!r.ok) return refusal(r);
  r.res.slot = sl;
  push(s, fid, 'تم حجز حصة ' + mon(), 'موعد الاستلام ' + sl.day + ' ' + sl.time + ' لدى ' + m.name + '. رمز الاستلام في صفحة «حصتي».', 'ok');
  push(s, m.id, 'حجز جديد', f.name + ' · ' + sl.day + ' ' + sl.time + ' · ' + money(r.res.amount), 'info');
  return null;
};

const cancel: Run = (s, fid, v) => {
  const res = ownRes(s, v, 'familyId', fid);
  if (!res) return FORBIDDEN;
  const r = atMarket(s, res.marketId, () => logic.release(s, res.id, 'cancelled', now));
  if (!r.ok) return refusal(r);
  push(s, fid, 'أُلغي الحجز', 'عادت الكمية إلى المتاح. يمكنكم الحجز من جديد.', 'warn');
  push(s, res.marketId, 'أُلغي حجز', family(s, fid).name + ' · ' + res.id, 'info');
  return null;
};

const callback: Run = (s, fid) => {
  const id = 'T-' + String(1000 + s.tickets[fid]!.length + s.nid).slice(-4);
  s.tickets[fid]!.unshift({ id, title: 'طلب معاودة اتصال', when: 'اليوم ' + now().slice(0, 5) });
  push(s, fid, 'استلمنا طلبكم ' + id, 'يتصل بكم مركز خدمات المواطن على الرقم المسجل.', 'info');
  return null;
};

const verify: Run = (s, mid, v) => {
  if (typeof v !== 'string' || !/^\d{6}$/.test(v)) return BAD;
  const m = market(s, mid)!, r = atMarket(s, mid, () => logic.verify(s, mid, v, now));
  if (r.reason === 'unknown' && r.left === 0) push(s, 'fund', 'قفل المحاولات لدى ' + m.name, 'أُدخلت 3 رموز خاطئة متتالية. الإدخال موقوف حتى فتح القفل.', 'warn');
  if (r.reason === 'used') push(s, 'fund', 'محاولة استعمال رمز مستلم', 'رُفضت المحاولة لدى ' + m.name + ' وسُجّلت في سجل التدقيق.', 'warn');
  if (r.reason === 'othermarket') push(s, 'fund', 'رمز استُعمل في سوق آخر', 'رُفضت المحاولة لدى ' + m.name + '.', 'warn');
  return refusal(r);
};

const unverify: Run = (s, mid) => { s.verified[mid] = null; return null; };

const pay: Run = (s, mid, v) => {
  const res = ownRes(s, v, 'marketId', mid);
  if (!res) return FORBIDDEN;
  const r = atMarket(s, mid, () => logic.pay(s, res.id, now));
  if (!r.ok) return refusal(r);
  push(s, res.familyId, 'تم الدفع عبر POS', money(res.amount) + ' · المرجع ' + res.posRef, 'ok');
  return null;
};

const handover: Run = (s, mid, v) => {
  const res = ownRes(s, v, 'marketId', mid), m = market(s, mid)!;
  if (!res) return FORBIDDEN;
  if (s.verified[mid] !== res.id) return { reason: 'refused' }; // the mock's act() asks for it; the logic call itself does not
  const r = atMarket(s, mid, () => logic.handover(s, res.id, now));
  if (!r.ok) return refusal(r);
  const st = s.settlements.at(-1)!;
  push(s, res.familyId, 'تم استلام حصة ' + mon(), 'استُلمت الحصة كاملة من ' + m.name + '.', 'ok');
  push(s, mid, 'استلام موثق', family(s, res.familyId).name + '. أُضيف حق التعويض وتسوية بقيمة ' + money(res.amount) + '.', 'ok');
  push(s, 'fund', 'تسوية جديدة بانتظار الاعتماد', st.id + ' · ' + m.name + ' · ' + money(st.amount), 'info');
  return null;
};

const approve: Run = (s, _scope, v) => {
  const st = s.settlements.find(x => x.id === v);
  if (!st) return BAD;
  const r = logic.approve(s, st.id, now);
  if (!r.ok) return refusal(r);
  push(s, st.marketId, 'اعتُمدت التسوية ' + st.id, 'القيمة ' + money(st.amount) + '.', 'ok');
  return null;
};

const unlockm: Run = (s, _scope, v) => {
  const m: Market | undefined = market(s, v);
  if (!m) return BAD;
  if (m.fails! < logic.MAX_FAILS) return { reason: 'refused' };
  logic.unlock(s, m.id, now);
  push(s, m.id, 'فُتح قفل المحاولات', 'يمكنكم إدخال رموز الاستلام من جديد.', 'ok');
  return null;
};

const reset: Run = s => { Object.assign(s, freshState(s.nid)); return null; };

export const ACTIONS: ReadonlyMap<string, { account: Account; run: Run }> = new Map([
  ['reserve', { account: 'citizen', run: reserve }],
  ['cancel', { account: 'citizen', run: cancel }],
  ['callback', { account: 'citizen', run: callback }],
  ['verify', { account: 'merchant', run: verify }],
  ['unverify', { account: 'merchant', run: unverify }],
  ['pay', { account: 'merchant', run: pay }],
  ['handover', { account: 'merchant', run: handover }],
  ['approve', { account: 'fund', run: approve }],
  ['unlockm', { account: 'fund', run: unlockm }],
  ['reset', { account: 'fund', run: reset }],
]);

export function apply(s: State, me: Session, a: unknown, v: unknown): Outcome {
  const action = typeof a === 'string' ? ACTIONS.get(a) : undefined;
  if (!action || action.account !== me.account) return FORBIDDEN;
  if (me.account !== 'fund' && !ACCOUNTS[me.account].includes(me.scope!)) return FORBIDDEN;
  return action.run(s, me.scope ?? '', v);
}
