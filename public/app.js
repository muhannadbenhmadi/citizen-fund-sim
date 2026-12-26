// FUNDSIM_01 - UI layer of the mock, one surface per account. Render functions are the mock's (moved by script); the
// server owns the state: actions go to /api/act and the screen is drawn from the view that comes back.
import { ITEMS, ITEM, MAX_FAILS, initialState, famById, mktById, resById, quota, quotaTotal, avail, shortages, stage } from './logic.js';

const T = {
  reset: 'إعادة ضبط العرض', logout: 'تسجيل الخروج', tools: 'أدوات العرض التجريبي',
  net: 'انقطع الاتصال، نعيد المحاولة',
  pick: 'اختر الحساب ثم أدخل رمز الاجتماع', enter: 'دخول',
  bad_code: 'الرمز غير صحيح', too_many: 'محاولات كثيرة، حاول بعد قليل', not_configured: 'النموذج غير مهيأ بعد'
};

// ---------- dates (today's real date, in Tripoli whatever the device says) ----------
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const tripoli = () => new Date(new Date().toLocaleString('en-US', {timeZone:'Africa/Tripoli'}));
const TODAY = tripoli();
const addDays = n => { const d = new Date(TODAY); d.setDate(d.getDate() + n); return d; };
const mon = off => MONTHS[(TODAY.getMonth() + (off || 0) + 12) % 12];
const LAST = new Date(TODAY.getFullYear(), TODAY.getMonth() + 1, 0);
const daysLeft = LAST.getDate() - TODAY.getDate();
const daysTxt = n => n === 0 ? 'اليوم' : n === 1 ? 'يوم واحد' : n === 2 ? 'يومان' : n <= 10 ? n + ' أيام' : n + ' يومًا';
const slots = () => [[1, 'غدًا', '10:00 – 12:00'], [1, 'غدًا', '16:00 – 18:00'], [2, 'بعد غد', '10:00 – 12:00']].map(x => {
  const d = addDays(x[0]); return {day:x[1], time:x[2], wd:WD[d.getDay()], dnum:d.getDate(), mon:MONTHS[d.getMonth()]}; });
const THU = addDays(((4 - TODAY.getDay() + 7) % 7) || 7);
// other families' activity this cycle, consistent with the opening stock figures (synthetic)
const BASE = {m1:{wait:34, done:17}, m2:{wait:17, done:14}, m3:{wait:11, done:6}};

// ---------- state: the server's view of this account, plus what only this device knows (ui) ----------
const ui = Object.assign(initialState().ui, {cs:'home', ms:'home', fs:'home', drawer:null, danim:false, slot:0});
let me = null, rev = -1, state = null, topic = '';
const root = document.documentElement;
const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : window.matchMedia('(prefers-color-scheme:dark)').matches;
try { const t = localStorage.getItem('fund-mock-theme'); if (t === 'dark' || t === 'light') root.dataset.theme = t; } catch (e) {}
const el = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');
const now = () => { const d = tripoli(); return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); };
const money = n => n.toFixed(2) + ' د.ل';
const ic = (n, c) => '<svg class="ic' + (c ? ' ' + c : '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>';
const say = (kind, text) => { state.ui.msg = {kind, text}; };
const note = m => '<div class="note ' + m.kind + '" role="status">' + ic(m.kind === 'ok' ? 'check' : 'alert') + '<span>' + m.text + '</span></div>';
const SKEY = {citizen:'cs', merchant:'ms', fund:'fs'};
const scr = r => state.ui[SKEY[r]];
const nkey = r => r === 'citizen' ? state.ui.familyId : r === 'merchant' ? state.ui.merchantMarketId : 'fund';
const unread = r => state.notes[nkey(r)].filter(n => n.unread).length;
const pendingAt = mid => state.settlements.filter(x => x.status === 'pending' && (!mid || x.marketId === mid));
const fam = () => famById(state, state.ui.familyId);
const curRes = () => { const f = fam(); return f.resId ? resById(state, f.resId) : null; };
const lowStock = (m, id) => avail(m, id) / m.stock[id].a < 0.06;
const qbar = (k, flash) => '<div class="qbar' + (flash ? ' flash' : '') + '" role="img" aria-label="مستلم ' + k.d + '، محجوز ' + k.r + '، متاح ' + (k.a - k.r - k.d) + ' من ' + k.a + '"><i class="d" style="width:' + (k.d / k.a * 100) + '%"></i><i class="r" style="width:' + (k.r / k.a * 100) + '%"></i></div>';
const LEGEND = '<span class="legend"><span><i class="d"></i>مستلم</span><span><i class="r"></i>محجوز</span><span><i></i>متاح</span></span>';
const tile = (d, m) => '<div class="tile" aria-hidden="true"><span>' + m + '</span><b class="num">' + d + '</b></div>';
const rowlink = (v, icon, t, sub) => '<button class="rowlink" type="button" data-act="go" data-v="' + v + '"><span class="rl-ic">' + ic(icon) + '</span><span class="rl-t">' + t + (sub ? '<small>' + sub + '</small>' : '') + '</span>' + ic('chev') + '</button>';
const LOGO = '<svg class="logo" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" style="fill:var(--logo-bg)"/><rect x="9" y="11" width="22" height="5" rx="2.5" fill="#0e6266"/><rect x="9" y="18" width="15" height="5" rx="2.5" fill="#6fb0b3"/><rect x="9" y="25" width="9" height="5" rx="2.5" fill="#c9dcdc"/></svg>';
const SB = '<svg width="46" height="12" viewBox="0 0 46 12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y=".5" width="3" height="11.5" rx="1"/><rect x="26.5" y="1.5" width="16" height="9" rx="2.5" fill="none" stroke="currentColor"/><rect x="28.5" y="3.5" width="10" height="5" rx="1"/><rect x="44" y="4.5" width="1.6" height="3" rx=".8"/></svg>';
const NAV = {
  citizen: [['home', 'الرئيسية', 'home'], ['quota', 'حصتي', 'basket'], ['notifs', 'الإشعارات', 'bell'], ['history', 'سجل الاستلام', 'clock'], ['support', 'مركز خدمات المواطن', 'chat'], ['family', 'بيانات الأسرة', 'users']],
  merchant: [['home', 'الرئيسية', 'home'], ['handover', 'تسليم حصة', 'code'], ['stock', 'المخزون والتعويض', 'box'], ['settle', 'التسويات', 'receipt'], ['notifs', 'الإشعارات', 'bell']],
  fund: [['home', 'الرئيسية', 'home'], ['stock', 'المخزون والتعويض', 'box'], ['settle', 'التسويات', 'receipt'], ['audit', 'سجل التدقيق', 'shield'], ['notifs', 'التنبيهات', 'bell']]
};
const ident = r => r === 'citizen' ? {name:fam().name, sub:fam().members + ' أفراد · حساب رب الأسرة'}
  : r === 'merchant' ? {name:mktById(state, state.ui.merchantMarketId).name, sub:'تاجر معتمد · حصة الصندوق'}
  : {name:'إدارة الصندوق', sub:'مشرف التسويات والمخزون'};

// ---------- demo tools and sign-out, at the end of the drawer ----------
function extras(role) {
  const all = initialState();
  const pick = (id, label, list, cur) => '<label class="fam" for="' + id + '"><span>' + label + '</span><select id="' + id + '">' +
    list.map(x => '<option value="' + x.id + '"' + (x.id === cur ? ' selected' : '') + '>' + x.name + (x.members ? ' · ' + x.members + ' أفراد' : '') + '</option>').join('') + '</select></label>';
  const btn = (a, icon, label) => '<button class="sw" type="button" data-act="' + a + '">' + ic(icon) + '<span>' + label + '</span></button>';
  return '<section class="tools"><h4>' + T.tools + '</h4>' +
    (role === 'citizen' ? pick('family-select', 'الأسرة', all.families, ui.familyId) : role === 'merchant' ? pick('merchant-market', 'السوق', all.markets, ui.merchantMarketId) : btn('reset', 'clock', T.reset)) + '</section>' + btn('logout', 'flow', T.logout);
}

// ---------- shared shell: status bar, app bar, drawer ----------
function drawer(role) {
  const id = ident(role), cur = scr(role);
  return '<button class="scrim" type="button" data-act="drawer" data-v="" aria-label="إغلاق القائمة"></button>' +
    '<nav class="drawer' + (state.ui.danim ? ' in' : '') + '" aria-label="القائمة الرئيسية"><div class="drawer-in"><div class="dh">' + LOGO + '<div><b>' + id.name + '</b><span>' + id.sub + '</span></div>' +
    '<button class="ib" type="button" data-act="drawer" data-v="" aria-label="إغلاق القائمة">' + ic('x') + '</button></div><div class="dn">' +
    NAV[role].map(n => { const cnt = n[0] === 'notifs' ? unread(role) : n[0] === 'settle' ? pendingAt(role === 'merchant' ? state.ui.merchantMarketId : null).length : 0;
      return '<button type="button" data-act="go" data-v="' + role + ':' + n[0] + '"' + (n[0] === cur ? ' aria-current="page"' : '') + '>' + ic(n[2]) + '<span>' + n[1] + '</span>' + (cnt ? '<em class="num">' + cnt + '</em>' : '') + '</button>'; }).join('') +
    '</div><button class="sw" type="button" role="switch" aria-checked="' + isDark() + '" data-act="theme">' + ic('moon') + '<span>الوضع الداكن</span><i aria-hidden="true"></i></button>' + extras(role) + '<p class="df">صندوق دعم وخدمات المواطن</p></div></nav>';
}
function rail() {
  const cur = scr('fund');
  return '<nav class="rail" aria-label="القائمة الرئيسية"><div class="rh">' + LOGO + '<div class="rx"><b>صندوق دعم المواطن</b><span>لوحة الإدارة</span></div></div><div class="rn">' +
    NAV.fund.map(n => { const cnt = n[0] === 'notifs' ? unread('fund') : n[0] === 'settle' ? pendingAt(null).length : 0;
      return '<button type="button" data-act="go" data-v="fund:' + n[0] + '"' + (n[0] === cur ? ' aria-current="page"' : '') + ' aria-label="' + n[1] + (cnt ? '، ' + cnt : '') + '">' + ic(n[2]) + '<span class="rx">' + n[1] + '</span>' + (cnt ? '<em class="num">' + cnt + '</em>' : '') + '</button>'; }).join('') + '</div>' +
    '<button class="rsw" type="button" role="switch" aria-checked="' + isDark() + '" data-act="theme" aria-label="الوضع الداكن">' + ic('moon') + '<span class="rx">الوضع الداكن</span><i aria-hidden="true"></i></button>' +
    '<button class="rsw" type="button" data-act="reset" aria-label="' + T.reset + '">' + ic('clock') + '<span class="rx">' + T.reset + '</span></button>' +
    '<div class="ru"><span class="av" aria-hidden="true">م</span><div class="rx"><b>مشرف التسويات</b><span>إدارة الصندوق</span></div></div>' +
    '<button class="rsw" type="button" data-act="logout" aria-label="' + T.logout + '">' + ic('flow') + '<span class="rx">' + T.logout + '</span></button></nav>';
}
function shell(role, o) {
  const u = unread(role), open = state.ui.drawer === role, bell = role === 'fund' ? 'التنبيهات' : 'الإشعارات';
  const web = role === 'fund';
  return (web ? rail() + '<div class="main">' : '') + '<div class="top">' + (role !== 'fund' ? '<div class="statusbar" aria-hidden="true"><span class="num">' + now().slice(0, 5) + '</span>' + SB + '</div>' : '') +
    '<header class="appbar"><button class="ib" type="button" data-act="drawer" data-v="' + role + '" aria-label="القائمة" aria-expanded="' + open + '">' + ic('menu') + '</button>' +
    '<div class="tt"><h3>' + o.title + '</h3>' + (o.sub ? '<p>' + o.sub + '</p>' : '') + '</div>' +
    '<button class="ib" type="button" data-act="go" data-v="' + role + ':notifs" aria-label="' + bell + (u ? '، ' + u + ' غير مقروءة' : '') + '">' + ic('bell') + (u ? '<span class="badge num">' + u + '</span>' : '') + '</button></header>' + (o.hello || '') + '</div>' +
    '<div class="scroll' + (o.hello ? ' lift' : '') + '">' + o.body + '</div>' +
    (o.bottom ? '<div class="bottom' + (o.flow ? ' flow' : '') + '">' + o.bottom + '</div>' : '') + (web ? '</div>' : '') + (open ? drawer(role) : '');
}
function notifList(k, limit) {
  const list = state.notes[k].slice(0, limit || 99);
  if (!list.length) return '<p class="empty">لا إشعارات بعد.</p>';
  return '<ul class="nts">' + list.map(n => '<li class="nt' + (n.unread ? ' un' : '') + '"><span class="ni ' + n.tone + '">' + ic(n.tone === 'ok' ? 'check' : n.tone === 'warn' ? 'alert' : 'info') + '</span><b>' + n.title + '</b><time>' + n.when + '</time><p>' + n.body + '</p></li>').join('') + '</ul>';
}
const notifBlock = (role, title) => '<section class="blk"><h4>' + title + '<button class="more" type="button" data-act="go" data-v="' + role + ':notifs">عرض الكل</button></h4>' + notifList(nkey(role), 2) + '</section>';

// ---------- citizen app ----------
function renderCitizen() {
  const s = state, f = fam(), m = mktById(s, s.ui.marketId), res = curRes(), v = scr('citizen'), n = stage(s, f);
  const lines = '<ul class="lines">' + quota(f).map(q => '<li><span>' + ITEM[q.id].name + '<small>' + ITEM[q.id].perPerson + ' ' + ITEM[q.id].unit + ' للفرد</small></span><span class="q num">' + q.qty + ' ' + ITEM[q.id].unit + '</span><span class="p num">' + q.cost.toFixed(2) + '</span></li>').join('') + '</ul>';
  let o;
  if (v === 'home') {
    let card;
    if (f.status === 'none') card = '<div class="nx">' + tile(LAST.getDate(), mon()) + '<div class="nxd"><strong>آخر موعد لحجز حصة ' + mon() + '</strong><span>' + WD[LAST.getDay()] + ' ' + LAST.getDate() + ' ' + mon() + '</span><span class="pill warn">بقي ' + daysTxt(daysLeft) + '</span></div></div>' +
      '<button class="cta center sm" type="button" data-act="go" data-v="citizen:quota">احجز حصة ' + mon() + '</button>';
    else if (f.status === 'reserved' && res) card = '<div class="nx">' + tile(res.slot.dnum, res.slot.mon) + '<div class="nxd"><strong>' + res.slot.day + ' · <bdi>' + res.slot.time + '</bdi></strong><span>استلام الحصة · ' + mktById(s, res.marketId).name + '</span>' +
      (res.paid ? '<span class="pill ok">' + ic('check') + 'تم الدفع</span>' : '<span class="pill">بانتظار الاستلام</span>') + '</div></div>' +
      '<button class="cta center sm" type="button" data-act="go" data-v="citizen:quota">عرض رمز الاستلام</button>';
    else card = '<div class="nx">' + tile(1, mon(1)) + '<div class="nxd"><strong>فتح حجز حصة ' + mon(1) + '</strong><span>1 ' + mon(1) + ' · بعد ' + daysTxt(daysLeft + 1) + '</span><span class="pill ok">' + ic('check') + 'استُلمت حصة ' + mon() + '</span></div></div>';
    const st = f.status === 'none' ? 'لم تُحجز بعد' : f.status === 'received' ? 'استُلمت' : res && res.paid ? 'تم الدفع' : 'محجوزة';
    o = {title:'الرئيسية', hello:'<div class="hello"><h3>مرحبًا، ' + f.name + '</h3><p>' + f.members + ' أفراد · دورة ' + mon() + '</p></div>',
      body:'<section class="next"><h4>الموعد القادم</h4>' + card + '</section>' +
        '<section class="blk"><h4>حصة ' + mon() + '<span>' + st + '</span></h4><ol class="mini"><li class="' + (n >= 1 ? 'done' : '') + '">الحجز</li><li class="' + (n >= 3 ? 'done' : '') + '">الدفع</li><li class="' + (n >= 4 ? 'done' : '') + '">الاستلام</li></ol>' +
        '<div class="total"><span>4 سلع بسعر التكلفة</span><b class="num">' + money(quotaTotal(f)) + '</b></div></section>' +
        notifBlock('citizen', 'آخر الإشعارات') +
        '<section class="blk">' + rowlink('citizen:quota', 'basket', 'حصتي', 'السلة والسوق وموعد الاستلام') + rowlink('citizen:history', 'clock', 'سجل الاستلام', 'الدورات السابقة') + rowlink('citizen:support', 'chat', 'مركز خدمات المواطن', 'أسئلة شائعة وطلب مساعدة') + '</section>'};
  } else if (v === 'quota' && f.status === 'none') {
    const short = shortages(f, m), sl = slots();
    o = {title:'حصتي', sub:'حصة ' + mon() + ' · لم تُحجز',
      body:'<section class="blk"><h4>سلة هذا الشهر</h4>' + lines + '<div class="total"><span>الإجمالي بسعر التكلفة</span><b class="num">' + money(quotaTotal(f)) + '</b></div></section>' +
        '<section class="blk"><h4 id="mk-h">السوق</h4><div class="opts" role="radiogroup" aria-labelledby="mk-h">' +
        s.markets.map(x => { const sh = shortages(f, x);
          return '<button type="button" class="opt" role="radio" aria-checked="' + (x.id === m.id) + '" data-act="market" data-v="' + x.id + '"><span class="nm">' + x.name + '</span><span class="st' + (sh.length ? ' warn' : '') + '">' + (sh.length ? 'لا يكفي: ' + sh.map(id => ITEM[id].name).join('، ') : 'الحصة كاملة متوفرة') + '</span></button>'; }).join('') + '</div></section>' +
        '<section class="blk"><h4 id="sl-h">موعد الاستلام</h4><div class="slotsel" role="radiogroup" aria-labelledby="sl-h">' +
        sl.map((x, i) => '<button type="button" role="radio" aria-checked="' + (i === (s.ui.slot || 0)) + '" data-act="slot" data-v="' + i + '"><b>' + x.day + '</b><span class="num">' + x.time + '</span></button>').join('') + '</div>' +
        '<p class="fine">' + sl[s.ui.slot || 0].wd + ' ' + sl[s.ui.slot || 0].dnum + ' ' + sl[s.ui.slot || 0].mon + '. يبقى الحجز صالحًا حتى نهاية يوم الموعد.</p></section>',
      bottom:'<div class="foot">' + (short.length ? note({kind:'warn', text:'الكمية المتاحة في هذا السوق لا تكفي. اختر سوقًا آخر.'}) : '') +
        '<button class="cta" type="button" data-act="reserve"' + (short.length ? ' disabled' : '') + '><span>احجز الحصة</span><span class="num">' + money(quotaTotal(f)) + '</span></button></div>'};
  } else if (v === 'quota' && f.status === 'reserved' && res) {
    const rm = mktById(s, res.marketId), ch = s.ui.channel;
    let t = '<section class="ticket"><div class="seg" role="group" aria-label="قناة وصول الرمز">' +
      [['qr', 'التطبيق'], ['sms', 'رسالة نصية'], ['ussd', 'USSD']].map(c => '<button type="button" data-act="chan" data-v="' + c[0] + '" aria-pressed="' + (ch === c[0]) + '">' + c[1] + '</button>').join('') + '</div>';
    if (ch === 'qr') t += '<canvas class="qr" id="qr" width="148" height="148" role="img" aria-label="رمز QR للاستلام"></canvas><div class="code num">' + res.code + '</div>';
    if (ch === 'sms') t += '<div class="sms">رمز استلام حصتكم <b class="num" dir="ltr">' + res.code + '</b>. صالح لمرة واحدة لدى ' + rm.name + '.</div>';
    if (ch === 'ussd') t += '<div class="ussd">1 › حصتي هذا الشهر<br>2 › الحجز وأقرب سوق<br>3 › رمز الاستلام: <b dir="ltr">' + res.code + '</b><br>4 › حالة الحجز: ' + (res.paid ? 'تم الدفع' : 'محجوزة') + '</div>';
    t += '<dl class="kv"><div><dt>الموعد</dt><dd>' + res.slot.day + ' · <bdi>' + res.slot.time + '</bdi></dd></div><div><dt>السوق</dt><dd>' + rm.name + '</dd></div><div><dt>رقم الحجز</dt><dd><bdi>' + res.id + '</bdi></dd></div><div><dt>المبلغ عند الاستلام</dt><dd class="num">' + money(res.amount) + '</dd></div></dl>' +
      '<p class="fine" style="margin:0">الرمز صالح لمرة واحدة، ولدى هذا السوق فقط.</p></section>';
    o = {title:'حصتي', sub:'حصة ' + mon() + ' · ' + (res.paid ? 'تم الدفع' : 'محجوزة'), body:t, flow:true,
      bottom:'<div class="foot">' + (res.paid ? note({kind:'ok', text:'تم الدفع. بانتظار تأكيد التسليم من التاجر.'}) : '<button class="link" type="button" data-act="cancel">إلغاء الحجز</button>') + '</div>'};
  } else if (v === 'quota' && res) {
    o = {title:'حصتي', sub:'حصة ' + mon() + ' · استُلمت', flow:true,
      body:'<section class="ticket"><div class="done-mark">' + ic('check') + '</div><h4 style="font-size:18px">استُلمت حصة ' + mon() + '</h4>' +
        '<dl class="kv"><div><dt>السوق</dt><dd>' + mktById(s, res.marketId).name + '</dd></div><div><dt>مرجع الدفع</dt><dd><bdi>' + res.posRef + '</bdi></dd></div><div><dt>المبلغ</dt><dd class="num">' + money(res.amount) + '</dd></div></dl></section>' +
        '<section class="blk"><h4>ما استلمته</h4>' + lines + '</section>',
      bottom:'<div class="foot">' + note({kind:'ok', text:'تُفتح حصة ' + mon(1) + ' في 1 ' + mon(1) + '.'}) + '</div>'};
  } else if (v === 'notifs') {
    o = {title:'الإشعارات', sub:unread('citizen') ? unread('citizen') + ' غير مقروءة' : 'كلها مقروءة', body:'<section class="blk">' + notifList(f.id) + '</section>'};
  } else if (v === 'history') {
    const cur = f.status === 'received' ? '<span class="pill ok">' + ic('check') + 'استُلمت</span>' : f.status === 'reserved' ? '<span class="pill">محجوزة</span>' : '<span class="pill warn">لم تُحجز</span>';
    o = {title:'سجل الاستلام', sub:f.name,
      body:'<section class="blk"><ul class="rows"><li><span><b>حصة ' + mon() + '</b><small class="num">' + money(quotaTotal(f)) + '</small></span>' + cur + '</li>' +
        [-1, -2].map(k => '<li><span><b>حصة ' + mon(k) + '</b><small class="num">السوق التجريبي 1 · ' + money(quotaTotal(f)) + '</small></span><span class="pill ok">' + ic('check') + 'استُلمت</span></li>').join('') + '</ul></section>'};
  } else if (v === 'support') {
    const tk = s.tickets[f.id];
    o = {title:'مركز خدمات المواطن', sub:'نرد على استفساراتكم ونتابع طلباتكم',
      body:'<section class="blk"><h4>طلباتي</h4>' + (tk.length ? '<ul class="rows">' + tk.map(x => '<li><span><b>' + x.title + '</b><small><bdi>' + x.id + '</bdi> · ' + x.when + '</small></span><span class="pill">قيد المتابعة</span></li>').join('') + '</ul>' : '<p class="empty">لا طلبات مفتوحة.</p>') +
        '<button class="btn" type="button" data-act="callback" style="margin-top:12px;width:100%;min-height:46px">اطلب معاودة اتصال</button><p class="fine">يتصل بكم المركز على الرقم المسجل باسم رب الأسرة.</p></section>' +
        '<section class="blk faq"><h4>أسئلة شائعة</h4>' +
        [['كيف أحصل على رمز الاستلام دون إنترنت؟', 'يصلكم الرمز برسالة نصية إلى الرقم المسجل، أو تطلبونه من قائمة USSD من أي هاتف.'],
         ['ماذا لو لم أحضر في الموعد؟', 'يبقى الحجز حتى نهاية يوم الموعد، ثم يُلغى تلقائيًا وتعود الكمية إلى المتاح، ويمكنكم الحجز من جديد.'],
         ['هل يستطيع غيري استعمال رمزي؟', 'الرمز مرتبط بأسرتكم وبحجز واحد وسوق واحد، ويصلح لمرة واحدة فقط. لا تشاركوه مع أحد، والمركز لا يطلبه منكم.'],
         ['تغيّر رقم هاتفي أو عدد أفراد أسرتي', 'اطلبوا معاودة اتصال. يحيل المركز الطلب إلى الاتصالات أو السجل المدني ويتابعه برقم متابعة حتى إغلاقه.']]
          .map(q => '<details><summary>' + q[0] + '</summary><p>' + q[1] + '</p></details>').join('') + '</section>'};
  } else {
    const ch = s.ui.channel;
    o = {title:'بيانات الأسرة', sub:'المصدر: السجل المدني',
      body:'<section class="blk"><dl class="kv"><div><dt>رب الأسرة</dt><dd>' + f.name + '</dd></div><div><dt>عدد الأفراد المعتمد</dt><dd class="num">' + f.members + '</dd></div><div><dt>الرقم الوطني</dt><dd><bdi>•••• •••• ' + (4100 + f.members * 97) + '</bdi></dd></div><div><dt>الهاتف المسجل</dt><dd><bdi>09• ••• ••' + (30 + f.members) + '</bdi></dd></div></dl></section>' +
        '<section class="blk"><h4>طريقة استلام الرمز</h4><div class="seg" role="group" aria-label="طريقة استلام الرمز">' +
        [['qr', 'التطبيق'], ['sms', 'رسالة نصية'], ['ussd', 'USSD']].map(c => '<button type="button" data-act="chan" data-v="' + c[0] + '" aria-pressed="' + (ch === c[0]) + '">' + c[1] + '</button>').join('') + '</div>' +
        '<p class="fine">لتصحيح أي بيان تواصلوا مع مركز خدمات المواطن.</p></section>'};
  }
  el('citizen').innerHTML = shell('citizen', o);
  const cv = el('qr');
  if (cv && res) drawQR(cv, res.code);
}

// ---------- merchant app ----------
function renderMerchant() {
  const s = state, m = mktById(s, s.ui.merchantMarketId), v = scr('merchant');
  const vr = s.ui.verifiedResId ? resById(s, s.ui.verifiedResId) : null;
  const open = vr && vr.marketId === m.id && vr.status === 'active';
  const locked = m.fails >= MAX_FAILS;
  const act = s.reservations.filter(r => r.status === 'active' && r.marketId === m.id);
  const done = s.reservations.filter(r => r.status === 'received' && r.marketId === m.id);
  const mine = s.settlements.filter(x => x.marketId === m.id);
  const sum = st => mine.filter(x => x.status === st).reduce((a, x) => a + x.amount, 0);
  let o;
  if (v === 'home') {
    const nx = act[0], sl = slots()[0];
    const card = nx ? '<div class="nx">' + tile(nx.slot.dnum, nx.slot.mon) + '<div class="nxd"><strong>' + nx.slot.day + ' · <bdi>' + nx.slot.time + '</bdi></strong><span>' + famById(s, nx.familyId).name + ' · ' + money(nx.amount) + '</span>' +
        (nx.paid ? '<span class="pill ok">' + ic('check') + 'تم الدفع</span>' : '<span class="pill">بانتظار الاستلام</span>') + '</div></div>'
      : '<div class="nx">' + tile(sl.dnum, sl.mon) + '<div class="nxd"><strong>' + sl.day + ' · <bdi>' + sl.time + '</bdi></strong><span>فترة الاستلام القادمة</span><span class="pill num">' + BASE[m.id].wait + ' حجزًا بانتظار الاستلام</span></div></div>';
    const lows = ITEMS.filter(i => lowStock(m, i.id));
    o = {title:'الرئيسية', hello:'<div class="hello"><h3>' + m.name + '</h3><p>تاجر معتمد · دورة ' + mon() + '</p></div>',
      body:'<section class="next"><h4>الموعد القادم</h4>' + card + '</section>' +
        '<section class="blk"><h4>هذه الدورة</h4><dl class="stats three"><div><dt>استلامات موثقة</dt><dd class="num">' + (BASE[m.id].done + done.length) + '</dd></div><div><dt>بانتظار الاستلام</dt><dd class="num">' + (BASE[m.id].wait + act.length) + '</dd></div><div><dt>للتسوية (د.ل)</dt><dd class="num">' + sum('pending').toFixed(2) + '</dd></div></dl></section>' +
        '<section class="blk"><h4>المخزون<button class="more" type="button" data-act="go" data-v="merchant:stock">التفاصيل</button></h4>' +
        (lows.length ? '<div class="stock">' + lows.map(i => '<div class="it"><div class="hd"><b>' + i.name + '</b><span class="num"><span class="low">قارب النفاد</span> متاح ' + avail(m, i.id) + ' ' + i.unit + '</span></div>' + qbar(m.stock[i.id], s.ui.flash === m.id) + '</div>').join('') + '</div>'
                     : '<p class="empty">كل السلع ضمن الحد الآمن.</p>') + '</section>' +
        notifBlock('merchant', 'آخر الإشعارات'),
      bottom:'<div class="foot"><button class="cta center" type="button" data-act="go" data-v="merchant:handover">تسليم حصة</button></div>'};
  } else if (v === 'handover' && open) {
    const vf = famById(s, vr.familyId);
    o = {title:'تسليم حصة', sub:vf.name + ' · ' + vf.members + ' أفراد',
      body:'<section class="blk"><h4><b>' + vr.slot.day + ' · <bdi>' + vr.slot.time + '</bdi></b><span><bdi>' + vr.id + '</bdi></span></h4>' + (s.ui.msg ? note(s.ui.msg) : '') +
        '<ul class="lines">' + vr.items.map(x => '<li><span>' + ITEM[x.id].name + '</span><span class="q num">' + x.qty + ' ' + ITEM[x.id].unit + '</span><span></span></li>').join('') + '</ul>' +
        '<div class="total"><span>' + (vr.paid ? 'المدفوع عبر POS' : 'المطلوب دفعه') + '</span><b class="num">' + money(vr.amount) + '</b></div>' +
        (vr.paid ? '<p class="fine">مرجع العملية <bdi>' + vr.posRef + '</bdi></p>' : '') + '</section>',
      bottom:'<div class="foot">' + (vr.paid ? '<button class="cta center" type="button" data-act="handover">تأكيد تسليم الحصة</button>'
        : '<button class="cta center" type="button" data-act="pay">تسجيل الدفع عبر POS</button><button class="link calm" type="button" data-act="unverify">رجوع</button>') + '</div>'};
  } else if (v === 'handover') {
    const code = s.ui.code || '';
    o = {title:'تسليم حصة', sub:m.name,
      body:'<section class="blk"><h4 style="justify-content:center">أدخل رمز الاستلام الذي يبرزه المواطن</h4>' +
        '<div class="slots" role="img" aria-label="الرمز المدخل: ' + (code || 'فارغ') + '">' + [0, 1, 2, 3, 4, 5].map(i => '<span class="' + (code[i] ? 'f' : '') + '">' + (code[i] || '') + '</span>').join('') + '</div>' +
        '<div style="max-width:320px;margin:12px auto 0">' + (locked ? note({kind:'bad', text:'أُوقف الإدخال بعد 3 محاولات خاطئة. يفتحه الصندوق.'}) : s.ui.msg ? note(s.ui.msg) : '') + '</div>' +
        '<div class="keys">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => '<button type="button" data-act="key" data-v="' + d + '"' + (locked ? ' disabled' : '') + '>' + d + '</button>').join('') +
        '<button type="button" data-act="bksp" aria-label="حذف رقم"' + (locked ? ' disabled' : '') + '>' + ic('bksp') + '</button>' +
        '<button type="button" data-act="key" data-v="0"' + (locked ? ' disabled' : '') + '>0</button>' +
        '<button type="button" class="ok" data-act="verify"' + (locked || code.length !== 6 ? ' disabled' : '') + '>تحقق</button></div></section>'};
  } else if (v === 'stock') {
    const c = s.comp[m.id];
    o = {title:'المخزون والتعويض', sub:m.name,
      body:'<section class="blk"><h4>حصة الصندوق' + LEGEND + '</h4><div class="stock">' +
        ITEMS.map(i => { const k = m.stock[i.id], av = avail(m, i.id);
          return '<div class="it"><div class="hd"><b>' + i.name + '</b><span class="num">' + (lowStock(m, i.id) ? '<span class="low">قارب النفاد</span> ' : '') + 'متاح ' + av + ' ' + i.unit + '</span></div>' + qbar(k, s.ui.flash === m.id) +
            '<p class="nums num">مخصص ' + k.a + ' · محجوز ' + k.r + ' · مستلم ' + k.d + '</p></div>'; }).join('') + '</div><p class="fine">المتاح = المخصص − المحجوز − المستلم.</p></section>' +
        '<section class="blk"><h4>رصيد التعويض<span>من تاجر الجملة</span></h4><dl class="kv">' + ITEMS.map(i => '<div><dt>' + i.name + '</dt><dd class="num">' + c[i.id] + ' ' + i.unit + '</dd></div>').join('') + '</dl>' +
        '<p class="fine">كل كمية تُسلَّم من حصة الصندوق يعيدها تاجر الجملة إلى الرف بمثلها.</p></section>'};
  } else if (v === 'settle') {
    o = {title:'التسويات', sub:m.name,
      body:'<section class="blk"><dl class="stats"><div><dt>بانتظار الاعتماد</dt><dd class="num">' + money(sum('pending')) + '</dd></div><div><dt>معتمد هذه الدورة</dt><dd class="num">' + money(sum('approved')) + '</dd></div></dl></section>' +
        '<section class="blk"><h4>كشف التسوية</h4>' + (mine.length ? '<ul class="rows">' + mine.map(x => '<li><span><b class="num">' + money(x.amount) + '</b><small><bdi>' + x.id + '</bdi> عن <bdi>' + x.resId + '</bdi></small></span>' +
          (x.status === 'approved' ? '<span class="pill ok">' + ic('check') + 'معتمدة</span>' : '<span class="pill warn">بانتظار الاعتماد</span>') + '</li>').join('') + '</ul>' : '<p class="empty">لا تسويات جديدة. تظهر هنا بعد كل استلام موثق.</p>') +
        '<p class="fine">تُحتسب التسوية عن الكميات التي استلمها المواطن فقط.</p></section>'};
  } else {
    o = {title:'الإشعارات', sub:unread('merchant') ? unread('merchant') + ' غير مقروءة' : 'كلها مقروءة', body:'<section class="blk">' + notifList(m.id) + '</section>'};
  }
  el('merchant').innerHTML = shell('merchant', o);
}

// ---------- fund console ----------
function renderFund() {
  const s = state, v = scr('fund');
  const active = s.reservations.filter(r => r.status === 'active').length + 62;
  const done = s.reservations.filter(r => r.status === 'received').length + 37;
  const pend = pendingAt(null), pending = pend.reduce((a, x) => a + x.amount, 0);
  const approved = s.settlements.filter(x => x.status === 'approved').reduce((a, x) => a + x.amount, 0);
  const tot = id => s.markets.reduce((a, m) => a + s.comp[m.id][id], 0);
  let o;
  if (v === 'home') {
    const todo = [];
    if (pend.length) todo.push('<li><span><b>' + (pend.length === 1 ? 'تسوية واحدة بانتظار الاعتماد' : pend.length + ' تسويات بانتظار الاعتماد') + '</b><small class="num">' + money(pending) + '</small></span><button class="btn" type="button" data-act="go" data-v="fund:settle">مراجعة</button></li>');
    s.markets.forEach(m => { if (m.fails >= MAX_FAILS) todo.push('<li><span><b>قفل المحاولات لدى ' + m.name + '</b><small>3 رموز خاطئة متتالية</small></span><button class="btn" type="button" data-act="unlockm" data-v="' + m.id + '">فتح القفل</button></li>'); });
    s.markets.forEach(m => ITEMS.forEach(i => { if (lowStock(m, i.id)) todo.push('<li><span><b>' + i.name + ' لدى ' + m.name + '</b><small class="num">المتاح ' + avail(m, i.id) + ' ' + i.unit + ' من ' + m.stock[i.id].a + '</small></span><span class="low">قارب النفاد</span></li>'); }));
    o = {title:'لوحة الصندوق', sub:'دورة ' + mon() + ' · ' + WD[TODAY.getDay()] + ' ' + TODAY.getDate() + ' ' + mon(),
      body:'<div class="dash"><section class="blk span"><dl class="stats"><div><dt>حجوزات نشطة</dt><dd class="num">' + active + '</dd></div><div><dt>استلامات موثقة</dt><dd class="num">' + done + '</dd></div>' +
        '<div><dt>بانتظار الاعتماد</dt><dd class="num">' + money(pending) + '</dd></div><div><dt>محاولات مرفوضة</dt><dd class="num">' + s.rejected + '</dd></div></dl></section>' +
        '<div class="col"><section class="blk"><h4>الموعد القادم</h4><div class="nx">' + tile(TODAY.getDate(), mon()) + '<div class="nxd"><strong>المطابقة اليومية · <bdi>23:59</bdi></strong><span>مقارنة المخصص والمحجوز والمستلم في كل الأسواق</span></div></div>' +
        '<ul class="rows" style="margin-top:8px"><li><span><b>إقفال تسوية الأسبوع</b><small>' + WD[THU.getDay()] + ' ' + THU.getDate() + ' ' + MONTHS[THU.getMonth()] + '</small></span></li><li><span><b>فتح حجز حصة ' + mon(1) + '</b><small>1 ' + mon(1) + ' · بعد ' + daysTxt(daysLeft + 1) + '</small></span></li></ul></section>' +
        '<section class="blk"><h4>يحتاج إجراءً<span class="num">' + todo.length + '</span></h4>' + (todo.length ? '<ul class="rows">' + todo.join('') + '</ul>' : '<p class="empty">لا شيء يحتاج إجراءً الآن.</p>') + '</section></div><div class="col">' +
        '<section class="blk"><h4>تقدّم الاستلام حسب السوق' + LEGEND + '</h4><div class="perf">' + s.markets.map(m => {
          const d = ITEMS.reduce((a, i) => a + m.stock[i.id].d / m.stock[i.id].a, 0) / ITEMS.length * 100, r = ITEMS.reduce((a, i) => a + m.stock[i.id].r / m.stock[i.id].a, 0) / ITEMS.length * 100;
          return '<div><div class="hd"><span>' + m.name + '</span><span class="num">' + Math.round(d) + '% مستلم</span></div><div class="qbar' + (s.ui.flash === m.id ? ' flash' : '') + '" role="img" aria-label="مستلم ' + Math.round(d) + '%، محجوز ' + Math.round(r) + '%"><i class="d" style="width:' + d + '%"></i><i class="r" style="width:' + r + '%"></i></div></div>'; }).join('') + '</div></section>' +
        '<section class="blk"><h4>آخر العمليات<button class="more" type="button" data-act="go" data-v="fund:audit">السجل كاملًا</button></h4>' + (s.log.length
          ? '<ol class="log">' + s.log.slice(0, 3).map(x => '<li><time>' + x.t + '</time><em>' + x.who + '</em><span>' + x.text + '</span></li>').join('') + '</ol>' : '<p class="empty">لا عمليات منذ بدء الجلسة.</p>') + '</section></div></div>'};
  } else if (v === 'stock') {
    const any = ITEMS.some(i => tot(i.id) > 0);
    o = {title:'المخزون والتعويض', sub:'المتاح للحجز في كل سوق',
      body:'<section class="blk"><h4>المخزون حسب السوق' + LEGEND + '</h4>' + s.markets.map(m => '<div class="mk"><h5>' + m.name + '</h5><div class="mk-grid">' +
          ITEMS.map(i => '<div><div class="hd"><span>' + i.name + '</span><span class="num">' + (lowStock(m, i.id) ? '<span class="low">قارب النفاد</span> ' : '') + avail(m, i.id) + '</span></div>' + qbar(m.stock[i.id], s.ui.flash === m.id) + '</div>').join('') + '</div></div>').join('') +
        '<p class="fine">الرقم هو المتاح للحجز. «قارب النفاد» عند أقل من 6% من المخصص.</p></section>' +
        '<section class="blk"><h4>سلسلة التعويض الكمي</h4><div class="chain"><span>الأسواق</span>' + ic('flow') + '<span>تاجر الجملة</span>' + ic('flow') + '<span>الشركة الأم</span></div>' +
        (any ? '<div class="tags">' + ITEMS.filter(i => tot(i.id) > 0).map(i => '<span class="num">' + i.name + ' ' + tot(i.id) + ' ' + i.unit + '</span>').join('') + '</div><p class="fine">كل كمية مستلمة تُعوَّض بمثلها صعودًا حتى الشركة الأم.</p>'
             : '<p class="empty" style="margin-top:10px">لا كميات مستحقة التعويض منذ آخر مطابقة.</p>') + '</section>'};
  } else if (v === 'settle') {
    o = {title:'التسويات', sub:'لا دفع إلا عن كمية استُلمت فعلًا',
      body:'<section class="blk"><dl class="stats"><div><dt>بانتظار الاعتماد</dt><dd class="num">' + money(pending) + '</dd></div><div><dt>معتمد منذ آخر إقفال</dt><dd class="num">' + money(approved) + '</dd></div></dl></section>' +
        '<section class="blk"><h4>كشف التسوية</h4>' + (s.settlements.length
          ? '<ul class="rows">' + s.settlements.map(x => '<li><span><b class="num">' + money(x.amount) + '</b><small>' + mktById(s, x.marketId).name + ' · <bdi>' + x.id + '</bdi> عن <bdi>' + x.resId + '</bdi></small></span>' +
              (x.status === 'approved' ? '<span class="pill ok">' + ic('check') + 'معتمدة</span>' : '<button class="btn" type="button" data-act="approve" data-v="' + x.id + '">اعتماد</button>') + '</li>').join('') + '</ul>' +
            '<p class="fine">المنظومة تنشئ التسوية عند الاستلام، ويعتمدها مستخدم آخر.</p>'
          : '<p class="empty">لا تسويات جديدة منذ آخر إقفال. تظهر هنا بعد كل استلام موثق.</p>') + '</section>'};
  } else if (v === 'audit') {
    o = {title:'سجل التدقيق', sub:'من فعل، ومتى، وعلى أي حجز',
      body:'<section class="blk">' + (s.log.length ? '<ol class="log">' + s.log.map(x => '<li><time>' + x.t + '</time><em>' + x.who + '</em><span>' + x.text + '</span></li>').join('') + '</ol>' : '<p class="empty">لا عمليات منذ بدء الجلسة.</p>') + '</section>'};
  } else {
    o = {title:'التنبيهات', sub:unread('fund') ? unread('fund') + ' غير مقروءة' : 'كلها مقروءة', body:'<section class="blk">' + notifList('fund') + '</section>'};
  }
  if (v !== 'home') o.body = '<div class="dash">' + o.body.split('<section class="blk">').join('<section class="blk span">').split('<section class="blk faq">').join('<section class="blk span faq">') + '</div>';
  el('fund').classList.toggle('mini', !!s.ui.railMin);
  el('fund').innerHTML = shell('fund', o);
}

function drawQR(cv, code) {
  const n = 21, c = cv.getContext('2d'), z = cv.width / n;
  let seed = Number(code) || 1;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const inFinder = (x, y) => (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
  const qbg = getComputedStyle(document.documentElement).getPropertyValue('--qr-bg').trim() || '#fff';
  c.fillStyle = qbg; c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = '#012424';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!inFinder(x, y) && rnd() > 0.5) c.fillRect(Math.round(x * z), Math.round(y * z), Math.ceil(z), Math.ceil(z));
  [[0, 0], [14, 0], [0, 14]].forEach(p => {
    c.fillStyle = '#012424'; c.fillRect(p[0] * z, p[1] * z, 7 * z, 7 * z);
    c.fillStyle = qbg; c.fillRect((p[0] + 1) * z, (p[1] + 1) * z, 5 * z, 5 * z);
    c.fillStyle = '#012424'; c.fillRect((p[0] + 2) * z, (p[1] + 2) * z, 3 * z, 3 * z);
  });
}

// ---------- sign-in: the mock's drawer header, list row, code boxes and keypad ----------
const ACCOUNTS = [['citizen', 'users', 'مواطن (رب أسرة)', 'تطبيق المواطن'], ['merchant', 'basket', 'تاجر (سوق)', 'تطبيق التاجر'], ['fund', 'shield', 'موظف الصندوق', 'لوحة الصندوق · جهاز لوحي']];
const login = {account:null, code:'', msg:null};
function renderLogin() {
  const c = login.code, n = Math.max(6, c.length);
  const key = d => '<button type="button" data-act="key" data-v="' + d + '">' + d + '</button>';
  el('login').innerHTML = '<div class="dh">' + LOGO + '<div><b>صندوق دعم المواطن</b><span>' + T.pick + '</span></div></div><div class="scroll">' +
    '<section class="blk" role="radiogroup" aria-label="' + T.pick + '">' + ACCOUNTS.map(a => { const on = a[0] === login.account;
      return '<button class="rowlink" type="button" role="radio" aria-checked="' + on + '" data-act="account" data-v="' + a[0] + '"><span class="rl-ic">' + ic(a[1]) + '</span><span class="rl-t">' + a[2] + '<small>' + a[3] + '</small></span>' + (on ? ic('check') : '') + '</button>'; }).join('') + '</section>' +
    '<section class="blk"><div class="slots" style="grid-template-columns:repeat(' + n + ',1fr)" role="img" aria-label="الرمز المدخل: ' + (c || 'فارغ') + '">' +
    Array.from({length:n}, (_, i) => '<span class="' + (c[i] ? 'f' : '') + '">' + (c[i] || '') + '</span>').join('') + '</div>' +
    '<div style="max-width:320px;margin:12px auto 0">' + (login.msg ? note({kind:'bad', text:login.msg}) : '') + '</div>' +
    '<div class="keys">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(key).join('') +
    '<button type="button" data-act="bksp" aria-label="حذف رقم">' + ic('bksp') + '</button>' + key('0') +
    '<button type="button" class="ok" data-act="login"' + (login.account && c.length >= 6 ? '' : ' disabled') + '>' + T.enter + '</button></div></section></div>';
}
async function loginAct(a, v) {
  if (a === 'login') {
    if (busy) return;
    busy = true;
    try {
      const r = await api('POST', '/api/login', {account:login.account, code:login.code});
      login.code = ''; login.msg = r.status === 200 ? null : T[r.error] || null;
      if (r.status === 200) { Object.assign(ui, {cs:'home', ms:'home', fs:'home', drawer:null, code:'', msg:null}); await boot(); return; }
    } catch (e) { /* the connection line is already on */ } finally { busy = false; }
  } else {
    login.msg = null;
    if (a === 'account') login.account = v;
    else if (a === 'key' && login.code.length < 8) login.code += v;
    else if (a === 'bksp') login.code = login.code.slice(0, -1);
  }
  render();
}

// ---------- render: rebuilds the surface and keeps scroll, focus and opened questions ----------
const SURFACE = {citizen:renderCitizen, merchant:renderMerchant, fund:renderFund, login:renderLogin};
const SCROLLERS = ['.scroll', '.drawer-in', '.rail'];
let shown = '';
function render() {
  const role = me ? me.account : 'login', pane = el('pane');
  if (!el(role)) {
    pane.className = 'pane on' + (role === 'fund' ? ' tab' : '');
    pane.innerHTML = '<div class="screen ' + (role === 'fund' ? 'web' : 'phone') + '" id="' + role + '"></div>';
  }
  const key = role + ':' + (me ? scr(role) : ''), same = key === shown, y = window.scrollY;
  const tops = SCROLLERS.map(q => { const x = pane.querySelector(q); return x ? x.scrollTop : 0; });
  const open = [...pane.querySelectorAll('details')].map(d => d.open);
  const f = document.activeElement, held = f && pane.contains(f)
    ? f.id ? '#' + f.id : f.dataset.act ? '[data-act="' + f.dataset.act + '"]' + (f.dataset.v === undefined ? '' : '[data-v="' + f.dataset.v + '"]') : null : null;
  const nth = held ? [...pane.querySelectorAll(held)].indexOf(f) : 0;
  SURFACE[role]();
  shown = key; ui.flash = null; ui.danim = false;
  SCROLLERS.forEach((q, i) => { const x = pane.querySelector(q); if (x && (same || i > 0)) x.scrollTop = tops[i]; });
  if (same) pane.querySelectorAll('details').forEach((d, i) => { d.open = !!open[i]; });
  window.scrollTo(0, same ? y : 0);
  const back = held && pane.querySelectorAll(held)[nth];
  if (back) { const at = picking; back.focus({preventScroll:true}); picking = at; } // giving focus back does not restart the hold
}

// ---------- server ----------
let busy = false, turn = 0, timer = 0, picking = 0;
function offline(on) { document.documentElement.classList.toggle('offline', on); el('net').textContent = on ? T.net : ''; }
async function api(method, url, body) {
  try {
    const r = await fetch(url, {method, cache:'no-store', signal:AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined, headers:body ? {'Content-Type':'application/json'} : {}, body:body && JSON.stringify(body)});
    const out = Object.assign({}, await r.json(), {status:r.status});
    offline(r.status >= 500 && out.error !== 'not_configured');
    return out;
  } catch (e) { offline(true); throw e; }
}
// Read marks stay on this device: the highest notification id seen per list.
const marks = () => { try { return JSON.parse(sessionStorage.getItem('fund-read') || '{}'); } catch (e) { return {}; } };
function markRead(r) {
  const k = nkey(r), list = state.notes[k], seen = marks();
  list.forEach(n => { n.unread = false; });
  seen[k] = Math.max(0, ...list.map(n => n.id));
  try { sessionStorage.setItem('fund-read', JSON.stringify(seen)); } catch (e) {}
}
function accept(r) {
  const before = state, scope = me && me.scope, seen = marks(), verified = (r.view.ui && r.view.ui.verifiedResId) || null;
  if (r.me) me = r.me;
  rev = r.rev; state = r.view;
  if (me.account === 'citizen') ui.familyId = me.scope;
  if (me.account === 'merchant') ui.merchantMarketId = me.scope;
  ui.verifiedResId = verified;
  // a message about the code or the payment ends when another device moves what it speaks about
  const about = me.account === 'merchant' ? [verified, verified && resById(state, verified).paid, mktById(state, me.scope).fails].join() : '';
  if (about !== topic) ui.msg = null;
  topic = about;
  const moved = before && scope === me.scope && state.markets.find(m => { const o = mktById(before, m.id); return o && JSON.stringify(o.stock) !== JSON.stringify(m.stock); });
  ui.flash = moved ? moved.id : null;
  Object.keys(state.notes).forEach(k => state.notes[k].forEach(n => { if (n.id <= (seen[k] || 0)) n.unread = false; }));
  state.ui = ui;
}
function signedOut() { me = null; state = null; rev = -1; ui.verifiedResId = null; render(); }
async function boot() {
  try {
    const r = await api('GET', '/api/state');
    if (r.status === 200) { accept(r); render(); schedule(); }
    else if (r.status === 401 || r.error === 'not_configured') { login.msg = T[r.error] || null; signedOut(); }
    else throw new Error('server');
  } catch (e) { if (!me) render(); setTimeout(boot, 2500); }
}
const schedule = () => { clearTimeout(timer); timer = setTimeout(poll, 2500); };
async function poll() {
  if (document.hidden || !me) return;
  // an open native select would close under the user's finger, so it holds the poll back, for 15 seconds at most
  if (!busy && !(document.activeElement.tagName === 'SELECT' && Date.now() - picking < 15000)) {
    const mine = ++turn; // a newer poll or action makes this answer stale
    try {
      const r = await api('GET', '/api/state?rev=' + rev + '&scope=' + (me.scope || ''));
      if (mine === turn && me) {
        if (r.status === 401) return signedOut();
        if (r.status === 200 && !r.unchanged) { accept(r); render(); }
      }
    } catch (e) { /* the next poll tries again */ }
    if (mine !== turn) return; // whatever replaced this poll keeps the schedule
  }
  schedule();
}
/** One shared change at a time; a poll that was already on its way is ignored when it lands. */
async function send(url, body) {
  if (busy) return null;
  busy = true; turn++;
  try {
    const r = await api('POST', url, body);
    if (r.status === 401) { signedOut(); return null; }
    if (r.view) accept(r); else if (r.status === 409) offline(true);
    return r;
  } catch (e) { return null; } finally { busy = false; schedule(); }
}

// ---------- actions: local cases as in the mock, shared cases through the API ----------
const REASONS = {
  locked: 'أُوقف الإدخال بعد 3 محاولات خاطئة. يفتحه الصندوق.',
  used: 'الرمز مستعمل. كل رمز يصلح لمرة واحدة.',
  expired: 'الرمز منتهٍ. الحجز أُلغي أو انقضت مهلته.',
  othermarket: 'الرمز صحيح لكنه يخص سوقًا آخر.'
};
function go(r, k) { const s = state; if (s.ui[SKEY[r]] === 'notifs' && k !== 'notifs') markRead(r); s.ui[SKEY[r]] = k; s.ui.drawer = null; s.ui.tab = r; }

const share = (a, v) => send('/api/act', {a, v});
async function act(a, v) {
  if (a === 'theme') { const t = isDark() ? 'light' : 'dark'; root.dataset.theme = t; try { localStorage.setItem('fund-mock-theme', t); } catch (e) {} render(); return; }
  if (!me) return loginAct(a, v);
  if (a !== 'key' && a !== 'bksp' && a !== 'drawer') ui.msg = null;
  const cur = me.account === 'citizen' ? curRes() : null;
  let r;
  if (a === 'drawer') { if (v === 'fund' && el('fund').offsetWidth >= 720) ui.railMin = !ui.railMin; else { ui.drawer = v || null; ui.danim = !!v; } }
  else if (a === 'go') { const p = v.split(':'); go(p[0], p[1]); }
  else if (a === 'chan') ui.channel = v;
  else if (a === 'market') ui.marketId = v;
  else if (a === 'slot') ui.slot = Number(v);
  else if (a === 'key') { if (ui.code.length < 6) ui.code += v; }
  else if (a === 'bksp') ui.code = ui.code.slice(0, -1);
  else if (a === 'reserve') await share(a, {marketId:ui.marketId, slot:ui.slot});
  else if (a === 'cancel' && cur) await share(a, cur.id);
  else if (a === 'callback' || a === 'unverify') await share(a);
  else if (a === 'verify') {
    r = await share(a, ui.code);
    if (r && r.ok) { say('ok', 'الرمز صحيح. راجع الحصة ثم سجّل الدفع.'); ui.code = ''; }
    else if (r && r.reason) {
      const left = MAX_FAILS - mktById(state, ui.merchantMarketId).fails;
      say('bad', r.reason === 'unknown' ? (left > 0 ? 'رمز غير صحيح. بقيت ' + left + ' محاولة.' : REASONS.locked) : REASONS[r.reason]);
      if (r.reason !== 'locked') ui.code = '';
    }
  }
  else if (a === 'pay' && ui.verifiedResId) { r = await share(a, ui.verifiedResId); if (r && r.ok) say('ok', 'سُجّل الدفع. سلّم الحصة ثم أكّد التسليم.'); }
  else if (a === 'handover' && ui.verifiedResId) { r = await share(a, ui.verifiedResId); if (r && r.ok) ui.ms = 'home'; }
  else if (a === 'approve' || a === 'unlockm') await share(a, v);
  else if (a === 'reset') { if (!window.confirm(T.reset + '؟')) return; ui.drawer = null; await share(a); }
  else if (a === 'logout') { r = await send('/api/logout', {}); if (r && r.ok) { signedOut(); return; } }
  if (!me) return;
  render();
  if (a === 'drawer' && v) { const d = document.querySelector('#' + v + ' .dn button'); if (d) d.focus({preventScroll:true}); }
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled) act(b.dataset.act, b.dataset.v);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.drawer) act('drawer', ''); });
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id !== 'family-select' && t.id !== 'merchant-market') return;
  t.blur(); ui.msg = null;
  await send('/api/scope', {id:t.value});
  if (me) render();
});
['focusin', 'pointerdown'].forEach(k => document.addEventListener(k, e => { if (e.target.tagName === 'SELECT') picking = Date.now(); }));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (tripoli().getDate() !== TODAY.getDate()) location.reload(); // the page was left open past midnight
  else poll();
});

// FUNDSIM_01: the mock's claude.hot snapshot code, not used by the app.
// const hot = window.claude && window.claude.hot;
// const start = saved => { if (saved && saved.families && saved.markets && saved.ui && saved.notes && saved.tickets) state = saved; render(); };
// if (hot && hot.snapshot) hot.snapshot(() => state);
// if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);

boot();
