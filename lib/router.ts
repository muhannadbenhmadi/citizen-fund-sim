// FUNDSIM_01 - every /api endpoint as one framework-free handler: (Req) -> Res. Contract sections 2 to 6.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { ACCOUNTS, isAccount } from './accounts.js';
import { apply, freshState } from './actions.js';
import { project } from './projection.js';
import type { Store } from './store.js';
import type { Req, Res, Session, State } from './types.js';

const SESSION_SEC = 12 * 3600, WINDOW_SEC = 600, MAX_WRONG = 30; // 30: ruling D4.3
const STATE_CACHE_MS = 1000, SESSION_CACHE_MS = 60_000, CAS_TRIES = 3;
const COOKIE = 'fundsim_sid';

export interface AppOptions {
  env: Record<string, string | undefined>;
  store: Store | null;
  clock?: () => number;
  /** Only the local dev server, which has no TLS, sets this. */
  insecureCookie?: boolean;
}

const json = (status: number, body: unknown, headers: Record<string, string> = {}): Res => ({
  status, body: JSON.stringify(body),
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', ...headers },
});
const fail = (status: number, error: string, extra = {}) => json(status, { error, ...extra });
const digest = (s: string) => createHash('sha256').update(s).digest();

function sameOrigin(req: Req) {
  try { return new URL(req.headers.origin ?? '').host === req.headers.host; } catch { return false; }
}
function parseBody(req: Req): Record<string, unknown> | null {
  if (req.body.length > 4096) return null;
  try { const b = JSON.parse(req.body || '{}'); return b && typeof b === 'object' && !Array.isArray(b) ? b : null; } catch { return null; }
}

export function createApp({ env, store: maybeStore, clock = Date.now, insecureCookie = false }: AppOptions) {
  let stateCache: { at: number; rev: number; state: State } | null = null;
  const sessionCache = new Map<string, { at: number; me: Session }>();

  const cookie = (value: string, maxAge: number) =>
    ({ 'Set-Cookie': `${COOKIE}=${value}; HttpOnly; ${insecureCookie ? '' : 'Secure; '}SameSite=Lax; Path=/; Max-Age=${maxAge}` });

  async function readFresh(store: Store) {
    for (let i = 0; i < CAS_TRIES; i++) {
      const { rev, state } = await store.read();
      if (state) return (stateCache = { at: clock(), rev, state: JSON.parse(state) as State });
      await store.compareAndSet(rev, JSON.stringify(freshState())); // a lost race means another instance seeded it
    }
    throw new Error('state unreadable');
  }
  const readCached = async (store: Store) =>
    stateCache && clock() - stateCache.at < STATE_CACHE_MS ? stateCache : readFresh(store);

  async function readSession(store: Store, sid: string | undefined, cached: boolean): Promise<Session | null> {
    if (!sid || !/^[0-9a-f]{32}$/.test(sid)) return null;
    const hit = sessionCache.get(sid);
    if (cached && hit && clock() - hit.at < SESSION_CACHE_MS && hit.me.expiresAt > clock()) return hit.me;
    sessionCache.delete(sid);
    const raw = await store.get('session:' + sid);
    const me = raw ? JSON.parse(raw) as Session : null;
    if (!me || me.expiresAt <= clock()) return null;
    sessionCache.set(sid, { at: clock(), me });
    return me;
  }
  async function writeSession(store: Store, sid: string, me: Session) {
    await store.set('session:' + sid, JSON.stringify(me), Math.ceil((me.expiresAt - clock()) / 1000));
    sessionCache.set(sid, { at: clock(), me });
  }

  const answer = (rev: number, state: State, me: Session) =>
    ({ rev, me: { account: me.account, scope: me.scope }, view: project(state, me) });

  async function login(store: Store, req: Req, body: Record<string, unknown>) {
    const code = env.MEETING_CODE;
    if (!code || !/^\d{6,8}$/.test(code)) return fail(503, 'not_configured');
    if (!isAccount(body.account) || typeof body.code !== 'string') return fail(400, 'bad_request');
    const key = 'attempts:' + createHmac('sha256', code).update(req.ip).digest('hex').slice(0, 32);
    const tooMany = async () => fail(429, 'too_many', { retryAfterSec: await store.ttl(key) || WINDOW_SEC });
    // counted before the comparison, so parallel guesses cannot pass the limit; a right code is taken back, and so is
    // every refused attempt, right or wrong alike, so that the time of a 429 does not tell which it was
    if (await store.increment(key, WINDOW_SEC) > MAX_WRONG) { await store.decrement(key); return tooMany(); }
    if (!timingSafeEqual(digest(body.code), digest(code))) return fail(401, 'bad_code');
    await store.decrement(key);
    const sid = randomBytes(16).toString('hex');
    const me: Session = { account: body.account, scope: ACCOUNTS[body.account][0] ?? null, expiresAt: clock() + SESSION_SEC * 1000 };
    await writeSession(store, sid, me);
    return json(200, { account: me.account, scope: me.scope }, cookie(sid, SESSION_SEC));
  }

  async function act(store: Store, me: Session, body: Record<string, unknown>) {
    for (let i = 0; i < CAS_TRIES; i++) {
      const { rev, state } = await readFresh(store);
      const before = JSON.stringify(state), next = JSON.parse(before) as State;
      const out = apply(next, me, body.a, body.v);
      if (out && 'error' in out) return fail(out.error === 'forbidden' ? 403 : 400, out.error);
      const after = JSON.stringify(next);
      const done = (r: number, s: State) => {
        return json(200, out ? { ok: false, reason: out.reason, ...answer(r, s, me) } : { ok: true, ...answer(r, s, me) });
      };
      if (after === before) return done(rev, state);
      // a refusal can still change state (a wrong code is counted and logged), so it is written too
      if (await store.compareAndSet(rev, after)) {
        stateCache = { at: clock(), rev: rev + 1, state: next };
        return done(rev + 1, next);
      }
    }
    return fail(409, 'busy');
  }

  async function handle(req: Req): Promise<Res> {
    const store = maybeStore;
    if (!store) return fail(503, 'not_configured');
    const route = req.method + ' ' + req.path.replace(/\/+$/, '');

    if (route === 'GET /api/health') {
      const { rev } = await readCached(store);
      return json(200, { ok: true, store: store.kind, codeConfigured: /^\d{6,8}$/.test(env.MEETING_CODE ?? ''), rev });
    }

    let body: Record<string, unknown> = {};
    if (req.method === 'POST') {
      if (!(req.headers['content-type'] ?? '').toLowerCase().startsWith('application/json')) return fail(415, 'bad_request');
      if (!sameOrigin(req)) return fail(403, 'forbidden');
      const b = parseBody(req);
      if (!b) return fail(400, 'bad_request');
      body = b;
    }
    if (route === 'POST /api/login') return login(store, req, body);

    const sid = req.headers.cookie?.match(/(?:^|;\s*)fundsim_sid=([^;]*)/)?.[1];
    // Only a poll that names its scope may use the session cache; a scope that differs from the cached one is read again.
    const named = route === 'GET /api/state' ? req.query.get('scope') : null;
    let me = await readSession(store, sid, named !== null);
    if (me && named !== null && named !== (me.scope ?? '')) me = await readSession(store, sid, false);
    if (!me) return fail(401, 'no_session');

    if (route === 'GET /api/state') {
      const asked = Number(req.query.get('rev') ?? -1);
      let s = await readCached(store);
      if (asked > s.rev) s = await readFresh(store); // the device has seen a newer revision than this instance's cache
      return asked === s.rev && (named === null || named === (me.scope ?? '')) ? json(200, { rev: s.rev, unchanged: true }) : json(200, answer(s.rev, s.state, me));
    }
    if (route === 'POST /api/logout') {
      sessionCache.delete(sid!);
      await store.del('session:' + sid);
      return json(200, { ok: true }, cookie('', 0));
    }
    if (route === 'POST /api/scope') {
      if (typeof body.id !== 'string' || !ACCOUNTS[me.account].includes(body.id)) return fail(403, 'forbidden');
      me = { ...me, scope: body.id };
      await writeSession(store, sid!, me);
      const s = await readFresh(store);
      return json(200, answer(s.rev, s.state, me));
    }
    if (route === 'POST /api/act') return act(store, me, body);
    return fail(404, 'not_found');
  }

  return async (req: Req): Promise<Res> => {
    try { return await handle(req); } catch (e) {
      console.error('api error:', e instanceof Error ? e.name : 'unknown'); // name only: a store error may quote the state
      return fail(500, 'server');
    }
  };
}
