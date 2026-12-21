import { drizzle } from 'drizzle-orm/d1';
import * as schema from './schema/index.js';

export function getDb(env) {
  if (!env?.DB) throw new Error('D1 database binding (DB) is missing');
  return drizzle(env.DB, { schema });
}

export { schema };
