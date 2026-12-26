// FUNDSIM_01 - the one Vercel Function: a thin adapter over lib/router (vercel.json rewrites /api/* here).
import { createApp } from '../lib/router.js';
import { selectStore } from '../lib/store.js';

const app = createApp({ env: process.env, store: selectStore(process.env) });

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url), headers = Object.fromEntries(request.headers);
    const res = await app({
      method: request.method, path: url.pathname, query: url.searchParams, headers,
      body: request.method === 'POST' ? await request.text() : '',
      ip: (headers['x-forwarded-for'] ?? '').split(',')[0]!.trim(), // set by the platform, not by the caller
    });
    return new Response(res.body, { status: res.status, headers: res.headers });
  },
};
