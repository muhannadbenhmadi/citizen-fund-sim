// FUNDSIM_01 - the mock's date helpers for the server; every date is Africa/Tripoli, whatever the host's clock zone.
import type { Slot } from './types.js';

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

/** A Date whose local fields read as Tripoli wall time. */
const today = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'Africa/Tripoli' }));
const pad = (n: number) => String(n).padStart(2, '0');

export const now = () => { const d = today(); return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); };
export const mon = () => MONTHS[today().getMonth()]!;
export const slots = (): Slot[] => ([[1, 'غدًا', '10:00 – 12:00'], [1, 'غدًا', '16:00 – 18:00'], [2, 'بعد غد', '10:00 – 12:00']] as const).map(x => {
  const d = today(); d.setDate(d.getDate() + x[0]);
  return { day: x[1], time: x[2], wd: WD[d.getDay()]!, dnum: d.getDate(), mon: MONTHS[d.getMonth()]! };
});
