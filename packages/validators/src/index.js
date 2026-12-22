import { z } from 'zod';
import { CATEGORY_KEYS, SOURCE_PERMISSION_STATUSES, SOURCE_TYPES, ANALYSIS_DECISIONS, RELIABILITY_STATUSES } from '@news-ai/shared';

export const categoryKeySchema = z.enum(CATEGORY_KEYS);
export const sourcePermissionSchema = z.enum(SOURCE_PERMISSION_STATUSES);
export const sourceTypeSchema = z.enum(SOURCE_TYPES);

export const sourceCreateSchema = z.object({
  name: z.string().min(2).max(120),
  feedUrl: z.string().url().optional().or(z.literal('')),
  homepageUrl: z.string().url().optional().or(z.literal('')),
  sourceType: sourceTypeSchema.default('rss'),
  language: z.string().min(2).max(10).default('bn'),
  permissionStatus: sourcePermissionSchema.default('pending_review'),
  enabled: z.boolean().default(false),
  pollingIntervalMinutes: z.number().int().min(5).max(1440).default(15),
  permissionNotes: z.string().max(1000).optional().default(''),
  categoryMapping: z.record(z.string(), z.string()).optional().default({})
});

export const sourceUpdateSchema = sourceCreateSchema.partial();

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(200)
});

export const draftUpdateSchema = z.object({
  title: z.string().min(5).max(300).optional(),
  excerpt: z.string().min(10).max(1000).optional(),
  content: z.string().min(30).max(20000).optional(),
  seoTitle: z.string().min(5).max(120).optional(),
  metaDescription: z.string().min(20).max(300).optional(),
  keywords: z.array(z.string().min(1).max(50)).max(12).optional(),
  category: categoryKeySchema.optional(),
  sourceAttribution: z.string().min(2).max(500).optional(),
  status: z.enum(['pending_review','in_review','rejected','published']).optional(),
  rejectionReason: z.string().max(1000).optional().nullable()
});

export const analyzeRequestSchema = z.object({
  force: z.boolean().optional().default(false)
});

const containsBangla = (text) => /[\u0980-\u09FF]/.test(String(text || ''));
const isMostlyEnglishParagraph = (text) => {
  const t = String(text || '').trim();
  if (!t) return false;
  const letters = t.match(/[A-Za-z\u0980-\u09FF]/g) || [];
  if (letters.length === 0) return false;
  const english = letters.filter((c) => /[A-Za-z]/.test(c)).length;
  const bangla = letters.filter((c) => /[\u0980-\u09FF]/.test(c)).length;
  return english > 20 && bangla === 0;
};

export const aiAnalysisSchema = z.object({
  decision: z.enum(ANALYSIS_DECISIONS),
  duplicate: z.boolean(),
  relatedStoryIds: z.array(z.union([z.number().int(), z.string()])).default([]),
  relevanceScore: z.number().min(0).max(100),
  category: categoryKeySchema,
  reliabilityStatus: z.enum(RELIABILITY_STATUSES),
  reason: z.string().min(5).max(1000),
  claimsToVerify: z.array(z.string().min(2).max(500)).default([])
});

export const aiWriterSchema = z.object({
  title: z.string().min(5).max(300),
  slug: z.string().min(3).max(200),
  excerpt: z.string().min(10).max(1000),
  content: z.string().min(80).max(20000),
  seoTitle: z.string().min(5).max(120),
  metaDescription: z.string().min(20).max(300),
  keywords: z.array(z.string().min(1).max(50)).min(1).max(12),
  category: categoryKeySchema,
  sourceAttribution: z.string().min(2).max(500),
  sourceUrls: z.array(z.string().url()).min(1).max(10)
}).superRefine((val, ctx) => {
  const fields = ['title','excerpt','content','seoTitle','metaDescription','sourceAttribution'];
  for (const f of fields) {
    const v = val[f];
    if (!containsBangla(v)) ctx.addIssue({ code: 'custom', path: [f], message: `${f}-এ বাংলা লেখা থাকতে হবে` });
    if (isMostlyEnglishParagraph(v)) ctx.addIssue({ code: 'custom', path: [f], message: `${f} শুধু ইংরেজি মনে হচ্ছে` });
  }
  for (const [i, k] of val.keywords.entries()) {
    if (!containsBangla(k) && !/^[A-Za-z0-9\s-]+$/.test(k)) {
      // allow acronyms/names but prefer Bangla
    }
  }
});

export function validateBanglaDraftFields(draft) {
  const required = ['title','excerpt','content','seoTitle','metaDescription'];
  const issues = [];
  for (const field of required) {
    const v = draft[field];
    if (!v || !String(v).trim()) issues.push(`${field} missing`);
    else if (!containsBangla(v)) issues.push(`${field} missing Bangla`);
    else if (isMostlyEnglishParagraph(v)) issues.push(`${field} appears English-only`);
  }
  return { ok: issues.length === 0, issues };
}
