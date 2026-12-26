// FUNDSIM_01 - the closed set of three demo accounts and the scopes each may select.
import type { Account } from './types.js';

export const ACCOUNTS: Record<Account, readonly string[]> = {
  citizen: ['f1', 'f2', 'f3'],
  merchant: ['m1', 'm2', 'm3'],
  fund: [],
};
export const isAccount = (x: unknown): x is Account => typeof x === 'string' && Object.hasOwn(ACCOUNTS, x);
