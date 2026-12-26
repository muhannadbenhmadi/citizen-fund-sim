// FUNDSIM_01 - shared state behind one interface: a revisioned document with compare-and-set, plus keys with expiry.
import { Redis } from '@upstash/redis';

export interface Store {
  kind: 'redis' | 'memory';
  /** The stored document as JSON text, or rev 0 and null before the first write. */
  read(): Promise<{ rev: number; state: string | null }>;
  /** Writes only if the stored revision is still `rev`; the new revision is rev + 1. */
  compareAndSet(rev: number, state: string): Promise<boolean>;
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSec: number): Promise<void>;
  del(key: string): Promise<void>;
  /** Counts one attempt, or answers false and counts nothing when `max` is reached. Atomic. Expires ttlSec after the first. */
  take(key: string, ttlSec: number, max: number): Promise<boolean>;
  /** Takes one attempt back; never below zero. */
  decrement(key: string): Promise<void>;
  ttl(key: string): Promise<number>;
}

export class MemoryStore implements Store {
  kind = 'memory' as const;
  private doc: { rev: number; state: string | null } = { rev: 0, state: null };
  private keys = new Map<string, { value: string; until: number }>();
  constructor(private clock: () => number = Date.now) {}
  private live(key: string) {
    const k = this.keys.get(key);
    if (k && k.until <= this.clock()) { this.keys.delete(key); return undefined; }
    return k;
  }
  async read() { return { ...this.doc }; }
  async compareAndSet(rev: number, state: string) {
    if (this.doc.rev !== rev) return false;
    this.doc = { rev: rev + 1, state };
    return true;
  }
  async get(key: string) { return this.live(key)?.value ?? null; }
  async set(key: string, value: string, ttlSec: number) { this.keys.set(key, { value, until: this.clock() + ttlSec * 1000 }); }
  async del(key: string) { this.keys.delete(key); }
  async take(key: string, ttlSec: number, max: number) {
    const k = this.live(key) ?? { value: '0', until: this.clock() + ttlSec * 1000 };
    if (Number(k.value) >= max) return false;
    k.value = String(Number(k.value) + 1);
    this.keys.set(key, k);
    return true;
  }
  async decrement(key: string) { const k = this.live(key); if (k && Number(k.value) > 0) k.value = String(Number(k.value) - 1); }
  async ttl(key: string) { const k = this.live(key); return k ? Math.ceil((k.until - this.clock()) / 1000) : 0; }
}

const P = 'fundsim:';
const CAS = `local rev = redis.call('HGET', KEYS[1], 'rev') or '0'
if rev ~= ARGV[1] then return 0 end
redis.call('HSET', KEYS[1], 'rev', ARGV[2], 'state', ARGV[3])
return 1`;
const TAKE = `if tonumber(redis.call('GET', KEYS[1]) or '0') >= tonumber(ARGV[2]) then return 0 end
if redis.call('INCR', KEYS[1]) == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return 1`;
const DECR = `if tonumber(redis.call('GET', KEYS[1]) or '0') > 0 then redis.call('DECR', KEYS[1]) end
return 1`;

export class RedisStore implements Store {
  kind = 'redis' as const;
  /** The client must be created with automaticDeserialization off: values are JSON text here. */
  constructor(private redis: Redis) {}
  async read() {
    // With automaticDeserialization off the client returns the raw array, whatever its type says.
    const [rev, state] = await this.redis.hmget(P + 'state', 'rev', 'state') as unknown as [string | null, string | null];
    return rev && state ? { rev: Number(rev), state } : { rev: 0, state: null };
  }
  async compareAndSet(rev: number, state: string) {
    return Number(await this.redis.eval(CAS, [P + 'state'], [String(rev), String(rev + 1), state])) === 1;
  }
  async get(key: string) { return await this.redis.get<string>(P + key); }
  async set(key: string, value: string, ttlSec: number) { await this.redis.set(P + key, value, { ex: ttlSec }); }
  async del(key: string) { await this.redis.del(P + key); }
  async take(key: string, ttlSec: number, max: number) { return Number(await this.redis.eval(TAKE, [P + key], [String(ttlSec), String(max)])) === 1; }
  async decrement(key: string) { await this.redis.eval(DECR, [P + key], []); }
  async ttl(key: string) { return Math.max(0, await this.redis.ttl(P + key)); }
}

type Env = Record<string, string | undefined>;

/** null = not configured. The memory store is chosen only by STORE=memory and never on Vercel (guard 2). */
export function selectStore(env: Env): Store | null {
  if (env.STORE === 'memory' && !env.VERCEL) return new MemoryStore();
  const pair = [['KV_REST_API_URL', 'KV_REST_API_TOKEN'], ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']]
    .map(([u, t]) => ({ url: env[u!], token: env[t!] })).find(p => p.url && p.token);
  if (!pair) return null;
  try {
    return new RedisStore(new Redis({
      url: pair.url!, token: pair.token!, automaticDeserialization: false, enableTelemetry: false,
      retry: false, // a re-sent write whose first answer was lost would be applied twice
      signal: () => AbortSignal.timeout(5000),
    }));
  } catch { return null; } // a malformed address counts as not configured; the error text would quote it
}
