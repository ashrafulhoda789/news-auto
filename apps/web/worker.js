import app from './dist/server/index.js';

const API_ORIGIN = 'https://news-ai-api.baleriontechnology.workers.dev';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      const target = new URL(url.pathname + url.search, API_ORIGIN);
      const headers = new Headers(request.headers);
      headers.delete('host');
      try {
        const res = await fetch(target.toString(), {
          method: request.method,
          headers,
          body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
          redirect: 'manual',
        });
        if (request.headers.get('x-proxy-debug')) {
          const body = await res.text();
          return new Response(JSON.stringify({
            target: target.toString(),
            status: res.status,
            contentType: res.headers.get('content-type'),
            body: body.slice(0, 200),
          }), { headers: { 'content-type': 'application/json' } });
        }
        return res;
      } catch (err) {
        return new Response(JSON.stringify({ proxyError: err?.message, target: target.toString() }), {
          status: 502,
          headers: { 'content-type': 'application/json' },
        });
      }
    }

    try {
      return await app(request);
    } catch (err) {
      console.error(err);
      return new Response('সার্ভারে একটি সমস্যা হয়েছে।', { status: 500 });
    }
  },
};
