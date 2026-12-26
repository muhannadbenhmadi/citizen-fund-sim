// FUNDSIM_01 - local server: the same router with the memory store, plus public/. Loopback only.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { createApp } from '../lib/router.js';
import { selectStore } from '../lib/store.js';

const env: Record<string, string | undefined> = { ...process.env, STORE: 'memory', VERCEL: undefined };
if (!env.MEETING_CODE) console.warn('MEETING_CODE is not set: every sign-in will answer 503.');
const app = createApp({ env, store: selectStore(env), insecureCookie: true });
const port = Number(process.env.PORT ?? 3000), root = join(process.cwd(), 'public');
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
};

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    let body = '';
    for await (const chunk of req) { body += chunk; if (body.length > 10_000) break; }
    const out = await app({ method: req.method ?? 'GET', path: url.pathname, query: url.searchParams, headers: req.headers as Record<string, string>, body, ip: req.socket.remoteAddress ?? '' });
    res.writeHead(out.status, out.headers).end(out.body);
    return;
  }
  const file = normalize(join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
  try {
    if (!file.startsWith(root + sep)) throw new Error('outside public');
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'X-Robots-Tag': 'noindex, nofollow' }).end(data);
  } catch { res.writeHead(404).end('not found'); }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port} (memory store)`));
