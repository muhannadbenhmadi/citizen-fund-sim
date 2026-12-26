// FUNDSIM_01 - what each account may see (contract section 5 with ruling D4). Same shape the mock's render functions read.
import type { Reservation, Session, State } from './types.js';

const withoutCode = ({ code: _code, ...rest }: Reservation): Reservation => rest;
const EMPTY = { families: [], markets: [], reservations: [], settlements: [], comp: {}, log: [], notes: {}, tickets: {} };

export function project(s: State, me: Pick<Session, 'account' | 'scope'>) {
  if (me.account === 'citizen') {
    const f = me.scope!;
    return {
      ...EMPTY,
      families: s.families.filter(x => x.id === f),
      markets: s.markets.map(({ fails: _fails, ...m }) => m),
      reservations: s.reservations.filter(r => r.familyId === f),
      notes: { [f]: s.notes[f] },
      tickets: { [f]: s.tickets[f] },
    };
  }
  if (me.account === 'merchant') {
    const m = me.scope!;
    const here = s.reservations.filter(r => r.marketId === m);
    const verified = here.find(r => r.id === s.verified[m]);
    return {
      ...EMPTY,
      // D4.2: the member count only for the reservation currently verified at this market.
      families: s.families.filter(f => here.some(r => r.familyId === f.id))
        .map(f => ({ id: f.id, name: f.name, ...(verified?.familyId === f.id ? { members: f.members } : {}) })),
      markets: s.markets.filter(x => x.id === m),
      reservations: here.map(withoutCode),
      settlements: s.settlements.filter(x => x.marketId === m),
      comp: { [m]: s.comp[m] },
      notes: { [m]: s.notes[m] },
      ui: { verifiedResId: verified?.id ?? null },
    };
  }
  return {
    ...EMPTY,
    rejected: s.rejected,
    markets: s.markets,
    reservations: s.reservations.map(withoutCode),
    settlements: s.settlements,
    comp: s.comp,
    log: s.log,
    notes: { fund: s.notes.fund },
    tickets: s.tickets,
  };
}
