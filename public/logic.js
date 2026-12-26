// FUNDSIM_01 - the mock's tested cycle logic, byte for byte between the markers (scripts/split-mock.ts). Do not edit.
/*LOGIC-START*/
const ITEMS = [
  {id:'oil',    name:'زيت الطهي',      unit:'لتر',  perPerson:3, price:4.5},
  {id:'tomato', name:'معجون الطماطم',  unit:'علبة', perPerson:4, price:1.25},
  {id:'sugar',  name:'السكر',          unit:'كغ',   perPerson:2, price:3},
  {id:'flour',  name:'الدقيق',         unit:'كغ',   perPerson:4, price:1.5}
];
const ITEM = Object.fromEntries(ITEMS.map(i => [i.id, i]));
const MAX_FAILS = 3;

function initialState() {
  const zero = () => ({oil:0, tomato:0, sugar:0, flour:0});
  return {
    seq: 0, rejected: 0,
    families: [
      {id:'f1', name:'الأسرة التجريبية 1', members:6, status:'none', resId:null},
      {id:'f2', name:'الأسرة التجريبية 2', members:4, status:'none', resId:null},
      {id:'f3', name:'الأسرة التجريبية 3', members:8, status:'none', resId:null}
    ],
    // a = allocated to the fund, r = reserved (not yet picked up), d = delivered
    markets: [
      {id:'m1', name:'السوق التجريبي 1', fails:0, stock:{oil:{a:1000,r:620,d:300}, tomato:{a:2000,r:1100,d:700}, sugar:{a:800,r:500,d:260}, flour:{a:1600,r:900,d:550}}},
      {id:'m2', name:'السوق التجريبي 2', fails:0, stock:{oil:{a:600,r:300,d:250},  tomato:{a:1200,r:600,d:500},  sugar:{a:400,r:250,d:142}, flour:{a:900,r:400,d:380}}},
      {id:'m3', name:'السوق التجريبي 3', fails:0, stock:{oil:{a:800,r:200,d:100},  tomato:{a:1500,r:400,d:300},  sugar:{a:600,r:150,d:100}, flour:{a:1200,r:300,d:200}}}
    ],
    reservations: [], settlements: [],
    comp: {m1:zero(), m2:zero(), m3:zero()},
    log: [],
    ui: {tab:'citizen', familyId:'f1', marketId:'m1', merchantMarketId:'m1', channel:'qr', verifiedResId:null, code:'', msg:null}
  };
}

const famById = (s, id) => s.families.find(f => f.id === id);
const mktById = (s, id) => s.markets.find(m => m.id === id);
const resById = (s, id) => s.reservations.find(r => r.id === id);
const quota = f => ITEMS.map(i => ({id:i.id, qty:i.perPerson * f.members, cost:i.perPerson * f.members * i.price}));
const quotaTotal = f => quota(f).reduce((a, q) => a + q.cost, 0);
const avail = (m, id) => m.stock[id].a - m.stock[id].r - m.stock[id].d;
const shortages = (f, m) => quota(f).filter(q => q.qty > avail(m, q.id)).map(q => q.id);

function addLog(s, who, text, now) { s.log.unshift({t: now(), who, text}); }

function reserve(s, fid, mid, rng, now) {
  const f = famById(s, fid), m = mktById(s, mid);
  if (f.status === 'received') return {ok:false, reason:'received'};
  if (f.status === 'reserved') return {ok:false, reason:'has'};
  if (shortages(f, m).length) return {ok:false, reason:'short'};
  let code;
  do { code = String(Math.floor(rng() * 900000) + 100000); } while (s.reservations.some(r => r.code === code));
  const q = quota(f);
  q.forEach(x => { m.stock[x.id].r += x.qty; });
  s.seq++;
  const res = {id:'R' + String(s.seq).padStart(4, '0'), familyId:fid, marketId:mid, code, status:'active',
               paid:false, posRef:null, items:q.map(x => ({id:x.id, qty:x.qty})), amount:quotaTotal(f)};
  s.reservations.push(res);
  f.status = 'reserved'; f.resId = res.id;
  addLog(s, 'المواطن', f.name + ' حجزت حصتها لدى ' + m.name + ' (' + res.id + ')', now);
  return {ok:true, res};
}

function verify(s, mid, code, now) {
  const m = mktById(s, mid);
  if (m.fails >= MAX_FAILS) return {ok:false, reason:'locked'};
  const res = s.reservations.find(r => r.code === code);
  if (!res) {
    m.fails++; s.rejected++;
    addLog(s, 'المنظومة', 'رمز غير صحيح لدى ' + m.name + ' (محاولة ' + m.fails + ' من ' + MAX_FAILS + ')', now);
    return {ok:false, reason:'unknown', left: MAX_FAILS - m.fails};
  }
  if (res.status === 'received') {
    s.rejected++;
    addLog(s, 'المنظومة', 'رفض رمز مستعمل (' + res.id + ') لدى ' + m.name, now);
    return {ok:false, reason:'used'};
  }
  if (res.status !== 'active') {
    s.rejected++;
    addLog(s, 'المنظومة', 'رفض رمز منتهٍ (' + res.id + ') لدى ' + m.name, now);
    return {ok:false, reason:'expired'};
  }
  if (res.marketId !== mid) {
    s.rejected++;
    addLog(s, 'المنظومة', 'رفض رمز يخص سوقًا آخر (' + res.id + ') لدى ' + m.name, now);
    return {ok:false, reason:'othermarket'};
  }
  m.fails = 0;
  s.ui.verifiedResId = res.id;
  addLog(s, 'التاجر', 'تحقق من الرمز لدى ' + m.name + ' (' + res.id + ')', now);
  return {ok:true, res};
}

function pay(s, resId, now) {
  const res = resById(s, resId);
  if (!res || res.status !== 'active' || s.ui.verifiedResId !== resId || res.paid) return {ok:false};
  res.paid = true;
  res.posRef = 'POS-' + String(100000 + s.seq * 37 + s.reservations.indexOf(res)).slice(-6);
  addLog(s, 'التاجر', 'دفع عبر POS بمرجع ' + res.posRef + ' (' + res.id + ')', now);
  return {ok:true, res};
}

function handover(s, resId, now) {
  const res = resById(s, resId);
  if (!res || res.status !== 'active' || !res.paid) return {ok:false};
  const m = mktById(s, res.marketId), f = famById(s, res.familyId);
  res.items.forEach(x => {
    m.stock[x.id].r -= x.qty;
    m.stock[x.id].d += x.qty;
    s.comp[m.id][x.id] += x.qty;
  });
  res.status = 'received';
  f.status = 'received';
  s.settlements.push({id:'S' + String(s.settlements.length + 1).padStart(4, '0'), resId:res.id, marketId:m.id, amount:res.amount, status:'pending'});
  if (s.ui.verifiedResId === resId) s.ui.verifiedResId = null;
  addLog(s, 'المنظومة', 'استلام موثق: خصم من المخزون وإنشاء حق تعويض وسجل تسوية (' + res.id + ')', now);
  return {ok:true, res};
}

function release(s, resId, how, now) {
  const res = resById(s, resId);
  if (!res || res.status !== 'active' || res.paid) return {ok:false};
  const m = mktById(s, res.marketId), f = famById(s, res.familyId);
  res.items.forEach(x => { m.stock[x.id].r -= x.qty; });
  res.status = how;
  f.status = 'none'; f.resId = null;
  if (s.ui.verifiedResId === resId) s.ui.verifiedResId = null;
  addLog(s, how === 'expired' ? 'المنظومة' : 'المواطن',
         (how === 'expired' ? 'انتهت مهلة الحجز' : 'أُلغي الحجز') + ' وعادت الكمية إلى المتاح (' + res.id + ')', now);
  return {ok:true};
}

function approve(s, sid, now) {
  const st = s.settlements.find(x => x.id === sid);
  if (!st || st.status !== 'pending') return {ok:false};
  st.status = 'approved';
  addLog(s, 'الصندوق', 'اعتماد التسوية ' + st.id + ' من مستخدم غير مُنشئها', now);
  return {ok:true};
}

function unlock(s, mid, now) {
  mktById(s, mid).fails = 0;
  addLog(s, 'الصندوق', 'فتح قفل المحاولات لدى ' + mktById(s, mid).name, now);
}

// 0 nothing yet, 1 reserved, 2 verified, 3 paid, 4 handed over, 5 settlement approved
function stage(s, f) {
  const res = f.resId ? resById(s, f.resId) : null;
  if (!res) return 0;
  if (res.status === 'received') {
    const st = s.settlements.find(x => x.resId === res.id);
    return st && st.status === 'approved' ? 5 : 4;
  }
  if (res.paid) return 3;
  if (s.ui.verifiedResId === res.id) return 2;
  return 1;
}
/*LOGIC-END*/
export { ITEMS, ITEM, MAX_FAILS, initialState, famById, mktById, resById, quota, quotaTotal, avail, shortages, addLog, reserve, verify, pay, handover, release, approve, unlock, stage };
