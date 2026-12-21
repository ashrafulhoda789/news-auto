import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { authRoutes } from './routes/auth.js';
import { sourceRoutes } from './routes/sources.js';
import { collectionRoutes } from './routes/collection.js';
import { draftRoutes } from './routes/drafts.js';
import { publicRoutes } from './routes/public.js';
import { adminRoutes } from './routes/admin.js';
import { adminCategoryRoutes } from './routes/categories.js';
import { runCollector } from './jobs/collector.js';
import { getDb } from '@news-ai/database';
import { jsonError } from './utils/http.js';

const app = new Hono();

app.use('*', secureHeaders());
app.use('/api/*', async (c, next) => {
  const origin = c.env.WEB_ORIGIN || 'http://127.0.0.1:5173';
  return cors({
    origin,
    credentials: true,
    allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type'],
  })(c, next);
});

app.get('/api/health', (c) => c.json({ ok: true, service: 'news-ai-api' }));

app.route('/api/auth', authRoutes);
app.route('/api/sources', sourceRoutes);
app.route('/api', collectionRoutes);
app.route('/api', draftRoutes);
app.route('/api/public', publicRoutes);
app.route('/api/admin', adminRoutes);
app.route('/api/admin', adminCategoryRoutes);

app.notFound((c) => jsonError(c, 404, 'অনুরোধকৃত ঠিকানা পাওয়া যায়নি।'));
app.onError((err, c) => {
  console.error(err);
  const status = err.status || 500;
  const message = status >= 500 ? 'সার্ভারে একটি সমস্যা হয়েছে।' : (err.message || 'অনুরোধ সম্পন্ন করা যায়নি।');
  return jsonError(c, status, message);
});

export default {
  fetch: app.fetch,
  async scheduled(_event, env, ctx) {
    const db = getDb(env);
    ctx.waitUntil(runCollector(db, env, { trigger: 'cron' }));
  }
};
