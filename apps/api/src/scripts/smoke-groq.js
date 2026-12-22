// Live smoke test for the Groq integration (server-side only).
// Usage: bun --env-file=apps/api/.dev.vars apps/api/src/scripts/smoke-groq.js
import { generateStructured, AiError } from '../services/ai.js';
import { getAiConfig } from '../services/ai-config.js';
import { aiAnalysisSchema, aiWriterSchema } from '@news-ai/validators';
import { analyzerSystem, analyzerUser, writerSystem, writerUser, PROMPT_VERSION } from '../agents/prompts.js';
import { OFFICIAL_CATEGORIES } from '@news-ai/shared';

const env = { ...process.env };
const config = getAiConfig(env);
// Local stub DB so the smoke test does not depend on D1 state.
const db = {
  select: () => ({ from: () => ({ where: async () => [{ value: 0 }] }) }),
  insert: () => ({ values: async () => [] }),
};

const item = {
  title: 'রাজধানীতে নতুন উন্নয়ন প্রকল্পের উদ্বোধন',
  description: 'যোগাযোগ ব্যবস্থার উন্নতির জন্য নতুন প্রকল্পের উদ্বোধন করা হয়েছে।',
  canonicalUrl: 'https://www.prothomalo.com/example-article',
  publishedAt: new Date().toISOString(),
};
const source = { name: 'প্রথম আলো', permissionStatus: 'approved' };
const categories = OFFICIAL_CATEGORIES.map((c) => ({ key: c.key, label: c.label }));

console.log(`Provider: ${config.provider} | Model: ${config.modelId} | Base: ${config.baseUrl} | Mode: ${config.structuredMode}`);
if (!config.apiKey) {
  console.error(`Missing ${config.envKey} in apps/api/.dev.vars (or env). Add your Groq key there and rerun.`);
  process.exit(1);
}

try {
  const analysis = await generateStructured({
    db, env, taskType: 'analyze', promptVersion: PROMPT_VERSION, schema: aiAnalysisSchema,
    system: analyzerSystem,
    user: analyzerUser({ item, source, related: [], categories }),
  });
  console.log('Analysis OK:', analysis.data.decision, analysis.data.category, analysis.provider);

  const writer = await generateStructured({
    db, env, taskType: 'write', promptVersion: PROMPT_VERSION, schema: aiWriterSchema,
    system: writerSystem,
    user: writerUser({
      item, source,
      analysis: { reason: analysis.data.reason, reliabilityStatus: analysis.data.reliabilityStatus, claimsToVerify: analysis.data.claimsToVerify },
      categories,
    }),
  });
  console.log('Writer OK:', writer.data.title, `(${writer.data.content.length} chars Bangla)`);
} catch (e) {
  console.error(`${e instanceof AiError ? `AI error [${e.code}]` : 'Unexpected error'}: ${e.message}`);
  process.exit(1);
}
