// FUNDSIM_01 - shapes of the shared state (the logic itself is plain JavaScript) and of the framework-free handlers.
export type Account = 'citizen' | 'merchant' | 'fund';
export type ItemId = 'oil' | 'tomato' | 'sugar' | 'flour';
export type Qty = Record<ItemId, number>;
export interface Slot { day: string; time: string; wd: string; dnum: number; mon: string }
export interface Family { id: string; name: string; members?: number; status: string; resId: string | null }
export interface Market { id: string; name: string; fails?: number; stock: Record<ItemId, { a: number; r: number; d: number }> }
export interface Reservation {
  id: string; familyId: string; marketId: string; code?: string; status: string; paid: boolean; posRef: string | null;
  items: { id: ItemId; qty: number }[]; amount: number; slot: Slot;
}
export interface Settlement { id: string; resId: string; marketId: string; amount: number; status: string }
export interface Note { id: number; title: string; body: string; tone: string; when: string; unread: boolean }
export interface Ticket { id: string; title: string; when: string }

export interface State {
  seq: number; rejected: number;
  families: Family[]; markets: Market[]; reservations: Reservation[]; settlements: Settlement[];
  comp: Record<string, Qty>;
  log: { t: string; who: string; text: string }[];
  nid: number; notes: Record<string, Note[]>; tickets: Record<string, Ticket[]>;
  /** One verified reservation per market: the logic keeps a single slot, but several markets are live here. */
  verified: Record<string, string | null>;
  /** The logic's own scratch object; present only while a logic call runs, never stored. */
  ui?: { verifiedResId: string | null };
}

export interface Session { account: Account; scope: string | null; expiresAt: number }

export interface Req { method: string; path: string; query: URLSearchParams; headers: Record<string, string | undefined>; body: string; ip: string }
export interface Res { status: number; headers: Record<string, string>; body: string }
