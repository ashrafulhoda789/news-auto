import { getDb, schema, ensureSeedData } from '@news-ai/database';
import { eq } from 'drizzle-orm';
import { hashPassword } from '../utils/crypto.js';

const email = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
const password = process.env.ADMIN_PASSWORD || '';
const name = process.env.ADMIN_NAME || 'প্রশাসক';

if (!email || !password) {
  console.error('ADMIN_EMAIL ও ADMIN_PASSWORD সেট করুন।');
  process.exit(1);
}

const fakeEnv = {
  DB: {
    prepare() { throw new Error('seed script requires a D1 binding; use the Worker login flow instead'); },
    batch() { throw new Error('seed script requires a D1 binding'); },
    exec() { throw new Error('seed script requires a D1 binding'); }
  }
};

const db = getDb(fakeEnv);
await ensureSeedData(db);
const existing = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
if (existing[0]) {
  await db.update(schema.users).set({ passwordHash: await hashPassword(password), name, role: 'admin', updatedAt: new Date().toISOString() }).where(eq(schema.users.id, existing[0].id));
  console.log('অ্যাডমিন পাসওয়ার্ড হালনাগাদ হয়েছে।');
} else {
  await db.insert(schema.users).values({ name, email, passwordHash: await hashPassword(password), role: 'admin' });
  console.log('অ্যাডমিন তৈরি হয়েছে।');
}
