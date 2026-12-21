import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  out: './migrations',
  schema: './src/schema/index.js',
  dialect: 'sqlite',
  driver: 'd1-http'
});
