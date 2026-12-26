// FUNDSIM_01 - test client: the router called directly, one cookie jar per device, a random code per run, a movable clock.
import assert from 'node:assert';
import { randomInt } from 'node:crypto';
import { createApp } from '../lib/router.js';
import { MemoryStore, type Store } from '../lib/store.js';
import type { Account, State } from '../lib/types.js';

export const CODE = String(randomInt(100_000, 99_999_999));
export const WRONG = CODE === '000000' ? '111111' : '000000';

export function setup(opts: { store?: Store | null; env?: Record<string, string | undefined> } = {}) {
  const clock = { t: Date.UTC(2026, 11, 27, 9) };
  const store = opts.store === undefined ? new MemoryStore(() => clock.t) : opts.store;
  const app = createApp({ env: opts.env ?? { MEETING_CODE: CODE }, store, clock: () => clock.t });

  const device = (ip = '10.0.0.1') => {
    let cookie = '';
    const call = async (method: string, url: string, body?: unknown, headers: Record<string, string> = {}) => {
      const u = new URL(url, 'https://demo.test');
      const res = await app({
        method, path: u.pathname, query: u.searchParams, ip,
        headers: { host: 'demo.test', cookie, ...(method === 'POST' ? { origin: 'https://demo.test', 'content-type': 'application/json' } : {}), ...headers },
        body: body === undefined ? '' : JSON.stringify(body),
      });
      const set = res.headers['Set-Cookie'];
      if (set) cookie = set.split(';')[0]!;
      return { status: res.status, headers: res.headers, raw: res.body, json: JSON.parse(res.body) };
    };
    return {
      call,
      login: (account: string, code = CODE) => call('POST', '/api/login', { account, code }),
      act: (a: string, v?: unknown) => call('POST', '/api/act', { a, v }),
      scope: (id: string) => call('POST', '/api/scope', { id }),
      state: () => call('GET', '/api/state'),
      get cookie() { return cookie; },
      set cookie(c: string) { cookie = c; },
    };
  };
  const signedIn = async (account: Account, scope?: string) => {
    const d = device();
    assert.strictEqual((await d.login(account)).status, 200);
    if (scope) assert.strictEqual((await d.scope(scope)).status, 200);
    return d;
  };
  const full = async (): Promise<State> => JSON.parse((await store!.read()).state!);
  return { clock, store, app, device, signedIn, full };
}
