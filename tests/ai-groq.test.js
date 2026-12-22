import { describe, it, expect, afterEach } from 'bun:test';
import { generateStructured, AiError, __aiInternals } from '../apps/api/src/services/ai.js';
import { getAiConfig, structuredModeFallback } from '../apps/api/src/services/ai-config.js';
import { zodToStrictJsonSchema } from '../apps/api/src/services/ai-json-schema.js';
import { aiAnalysisSchema, aiWriterSchema } from '@news-ai/validators';

const originalFetch = globalThis.fetch;

function stubDb() {
  return {
    select: () => ({ from: () => ({ where: async () => [{ value: 0 }], then: (res) => Promise.resolve([{ value: 0 }]).then(res) }) }),
    insert: () => ({ values: async () => [] }),
  };
}

const baseEnv = {
  AI_PROVIDER: 'groq',
  AI_MODEL: 'openai/gpt-oss-120b',
  GROQ_API_KEY: 'gsk_test_key_only_in_dev_vars',
  AI_GATEWAY_API_KEY: 'gateway_key_should_not_be_used',
  AI_MAX_RETRIES: '1',
  AI_RETRY_BASE_MS: '10',
  AI_REQUEST_TIMEOUT_MS: '2000',
};

const validAnalysis = {
  decision: 'accept',
  duplicate: false,
  relatedStoryIds: [],
  relevanceScore: 82,
  category: 'jatiyo',
  reliabilityStatus: 'unverified',
  reason: 'বাংলাদেশের অর্থনীতি ও উন্নয়ন সংক্রান্ত গুরুত্বপূর্ণ সংবাদ।',
  claimsToVerify: ['প্রকল্পের বাস্তবায়ন সময়সীমা যাচাই করুন'],
};

const validWriter = {
  title: 'রাজধানীতে নতুন উন্নয়ন প্রকল্পের উদ্বোধন',
  slug: 'rajdhani-te-natun-unnoyon-prokolpo',
  excerpt: 'রাজধানীতে নতুন উন্নয়ন প্রকল্পের উদ্বোধন করা হয়েছে, যা যোগাযোগ ব্যবস্থার উন্নতি ঘটাবে।',
  content: 'রাজধানীতে নতুন উন্নয়ন প্রকল্পের উদ্বোধন করা হয়েছে।\n\nএই প্রকল্পের মাধ্যমে যোগাযোগ ব্যবস্থার উন্নতি ঘটবে এবং নাগরিকদের দৈনন্দিন চলাচল সহজ হবে।\n\nসংশ্লিষ্ট কর্তৃপক্ষ জানিয়েছে, পর্যায়ক্রমে শহরের বিভিন্ন এলাকায় এই উদ্যোগ সম্প্রসারণ করা হবে।',
  seoTitle: 'রাজধানীতে নতুন উন্নয়ন প্রকল্প',
  metaDescription: 'রাজধানীতে নতুন উন্নয়ন প্রকল্পের উদ্বোধন ও তার প্রভাব সম্পর্কে বিস্তারিত সংবাদ।',
  keywords: ['উন্নয়ন প্রকল্প', 'রাজধানী', 'যোগাযোগ'],
  category: 'jatiyo',
  sourceAttribution: 'প্রথম আলো',
  sourceUrls: ['https://www.prothomalo.com/example-article'],
};

function jsonResponse(data, { status = 200, headers = {} } = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

function chatResponse(obj) {
  return jsonResponse({ choices: [{ message: { content: JSON.stringify(obj) } }], usage: { prompt_tokens: 100, completion_tokens: 80 } });
}

afterEach(() => { globalThis.fetch = originalFetch; });

describe('Groq configuration', () => {
  it('defaults to Groq official base URL and gpt-oss-120b', () => {
    const cfg = getAiConfig(baseEnv);
    expect(cfg.provider).toBe('groq');
    expect(cfg.modelId).toBe('openai/gpt-oss-120b');
    expect(cfg.baseUrl).toBe('https://api.groq.com/openai/v1');
    expect(cfg.apiKey).toBe(baseEnv.GROQ_API_KEY);
    expect(cfg.structuredMode).toBe('json_schema');
    expect(cfg.structuredStrict).toBe(true);
    expect(cfg.timeoutMs).toBe(2000);
    expect(cfg.maxRetries).toBe(1);
  });

  it('never mixes credentials between providers and preserves Vercel integration', () => {
    expect(getAiConfig({ AI_GATEWAY_API_KEY: 'gw_key' }).provider).toBe('vercel-ai-gateway');
    const vercel = getAiConfig({ ...baseEnv, AI_PROVIDER: 'vercel-ai-gateway' });
    expect(vercel.apiKey).toBe('gateway_key_should_not_be_used');
    expect(vercel.baseUrl).toBe('https://ai-gateway.vercel.sh/v1');
    expect(getAiConfig({ AI_PROVIDER: 'groq' }).apiKey).toBe('');
  });

  it('defines compatible structured output fallback chain', () => {
    expect(structuredModeFallback('json_schema')).toBe('json_object');
    expect(structuredModeFallback('json_object')).toBe('prompt_only');
    expect(structuredModeFallback('prompt_only')).toBeNull();
  });
});

describe('Strict JSON Schema generation from Zod', () => {
  it('produces strict closed-object schema for analysis and writer', () => {
    for (const [schema, name] of [[aiAnalysisSchema, 'news_analysis'], [aiWriterSchema, 'news_writer_draft']]) {
      const generated = zodToStrictJsonSchema(schema, name);
      expect(generated.name).toBe(name);
      expect(generated.strict).toBe(true);
      expect(generated.schema.type).toBe('object');
      expect(generated.schema.additionalProperties).toBe(false);
      expect(generated.schema.required.sort()).toEqual(Object.keys(generated.schema.properties).sort());
      expect(generated.schema.properties.category.enum).toContain('jatiyo');
      expect(JSON.stringify(generated)).not.toContain('$ref');
    }
  });
});

describe('Bangla news generation via Groq', () => {
  it('analyzes a Bangla news item using strict structured output', async () => {
    let captured;
    globalThis.fetch = async (url, init) => {
      captured = { url, body: JSON.parse(init.body), headers: init.headers };
      return chatResponse(validAnalysis);
    };
    const res = await generateStructured({
      db: stubDb(), env: baseEnv, taskType: 'analyze', promptVersion: 'bn-news-v1',
      schema: aiAnalysisSchema, system: 'বাংলা সংবাদ বিশ্লেষক', user: 'এই সংবাদ বিশ্লেষণ করুন',
    });
    expect(captured.url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(captured.body.model).toBe('openai/gpt-oss-120b');
    expect(captured.headers.Authorization).toBe('Bearer gsk_test_key_only_in_dev_vars');
    expect(captured.body.response_format.type).toBe('json_schema');
    expect(captured.body.response_format.json_schema.strict).toBe(true);
    expect(captured.body.response_format.json_schema.schema.required).toContain('decision');
    expect(captured.body.messages[1].content).toContain('natural, professional Bangla');
    expect(res.data.decision).toBe('accept');
    expect(res.provider).toBe('groq');
    expect(res.usage.inputTokens).toBe(100);
  });

  it('generates a Bangla news article and passes Zod validation', async () => {
    globalThis.fetch = async (_url, init) => {
      expect(JSON.parse(init.body).response_format.json_schema.name).toBe('news_writer_draft');
      return chatResponse(validWriter);
    };
    const res = await generateStructured({
      db: stubDb(), env: baseEnv, taskType: 'write', promptVersion: 'bn-news-v1',
      schema: aiWriterSchema, system: 'বাংলা সংবাদ লেখক', user: 'এই সংবাদে একটি নিবন্ধ লিখুন',
    });
    expect(res.data.title).toBe(validWriter.title);
    expect(res.data.content).toContain('রাজধানীতে');
  });
});

describe('Structured output validation', () => {
  it('retries on schema-invalid output and includes a repair hint', async () => {
    let calls = 0;
    globalThis.fetch = async () => {
      calls++;
      return calls === 1 ? chatResponse({ decision: 'accept' }) : chatResponse(validAnalysis);
    };
    const res = await generateStructured({
      db: stubDb(), env: { ...baseEnv, AI_MAX_RETRIES: '2' }, taskType: 'analyze',
      promptVersion: 'v1', schema: aiAnalysisSchema, system: 'sys', user: 'user',
    });
    expect(calls).toBe(2);
    expect(res.data.relevanceScore).toBe(82);
  });

  it('rejects English-only Bangla writer output via Zod superRefine', async () => {
    globalThis.fetch = async () => chatResponse({ ...validWriter, title: 'English only headline', content: 'This is a long English-only article content that must fail the Bangla validator checks.' });
    await expect(generateStructured({
      db: stubDb(), env: { ...baseEnv, AI_MAX_RETRIES: '0' }, taskType: 'write',
      promptVersion: 'v1', schema: aiWriterSchema, system: 'sys', user: 'user',
    })).rejects.toThrow(/schema validation/i);
  });

  it('extracts JSON from fenced markdown as a compatible alternative', () => {
    expect(__aiInternals.extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });
});

describe('API failure handling', () => {
  it('fails fast with non-retryable auth error on 401/403 without leaking the key', async () => {
    let calls = 0;
    globalThis.fetch = async () => { calls++; return jsonResponse({ error: 'invalid api key' }, { status: 401 }); };
    try {
      await generateStructured({
        db: stubDb(), env: baseEnv, taskType: 'analyze', promptVersion: 'v1',
        schema: aiAnalysisSchema, system: 'sys', user: 'user',
      });
      throw new Error('should have failed');
    } catch (e) {
      expect(e).toBeInstanceOf(AiError);
      expect(e.code).toBe('auth_error');
      expect(e.retryable).toBe(false);
      expect(e.message).not.toContain(baseEnv.GROQ_API_KEY);
    }
    expect(calls).toBe(1);
  });

  it('retries 429 and respects retry-after header', async () => {
    let calls = 0;
    globalThis.fetch = async () => {
      calls++;
      return calls === 1
        ? jsonResponse({ error: 'rate_limit_exceeded' }, { status: 429, headers: { 'retry-after': '0' } })
        : chatResponse(validAnalysis);
    };
    const res = await generateStructured({
      db: stubDb(), env: baseEnv, taskType: 'analyze', promptVersion: 'v1',
      schema: aiAnalysisSchema, system: 'sys', user: 'user',
    });
    expect(calls).toBe(2);
    expect(res.data.decision).toBe('accept');
  });

  it('retries 5xx provider errors and surfaces provider_error when exhausted', async () => {
    let calls = 0;
    globalThis.fetch = async () => { calls++; return jsonResponse({ error: 'upstream' }, { status: 503 }); };
    try {
      await generateStructured({
        db: stubDb(), env: baseEnv, taskType: 'analyze', promptVersion: 'v1',
        schema: aiAnalysisSchema, system: 'sys', user: 'user',
      });
      throw new Error('should have failed');
    } catch (e) {
      expect(e.code).toBe('provider_error');
      expect(e.status).toBe(503);
    }
    expect(calls).toBe(2);
  });

  it('falls back from json_schema to json_object on unsupported response_format', async () => {
    const modes = [];
    globalThis.fetch = async (_url, init) => {
      const body = JSON.parse(init.body);
      modes.push(body.response_format?.type || 'none');
      if (body.response_format?.type === 'json_schema') {
        return jsonResponse({ error: { message: 'response_format json_schema is not supported' } }, { status: 400 });
      }
      return chatResponse(validAnalysis);
    };
    const res = await generateStructured({
      db: stubDb(), env: baseEnv, taskType: 'analyze', promptVersion: 'v1',
      schema: aiAnalysisSchema, system: 'sys', user: 'user',
    });
    expect(modes).toEqual(['json_schema', 'json_object']);
    expect(res.data.decision).toBe('accept');
  });

  it('reports a clear missing API key error', async () => {
    await expect(generateStructured({
      db: stubDb(), env: { AI_PROVIDER: 'groq' }, taskType: 'analyze', promptVersion: 'v1',
      schema: aiAnalysisSchema, system: 'sys', user: 'user',
    })).rejects.toThrow(/GROQ_API_KEY/);
  });
});
