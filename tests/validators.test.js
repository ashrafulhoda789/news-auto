import { describe, it, expect } from 'bun:test';
import { aiWriterSchema, aiAnalysisSchema, validateBanglaDraftFields, sourceCreateSchema } from '@news-ai/validators';
import { OFFICIAL_CATEGORIES } from '@news-ai/shared';

const validWriter = {
  title: 'রাজধানীতে নতুন উন্নয়ন প্রকল্প',
  slug: 'rajdhani-te-natun-unnoyon-prokolpo',
  excerpt: 'রাজধানীতে নতুন উন্নয়ন প্রকল্প শুরু হয়েছে।',
  content: 'রাজধানীতে নতুন উন্নয়ন প্রকল্পের কাজ শুরু হয়েছে এবং সংশ্লিষ্ট দপ্তর এই তথ্য জানিয়েছে।\n\nপ্রকল্পটি শহরের যানজট কমাতে ও দূষণ কমাতে সাহায্য করবে বলে সংশ্লিষ্টরা বলেছেন।\n\nনাগরিকরা নতুন এই ব্যবস্থার ফলে দৈনন্দিন যাতায়াতে সুবিধা পাবেন বলে আশা করা হচ্ছে।',
  seoTitle: 'রাজধানীতে নতুন উন্নয়ন প্রকল্প - বাংলা সংবাদ',
  metaDescription: 'রাজধানীতে নতুন উন্নয়ন প্রকল্পের তথ্য ও সূত্র।',
  keywords: ['উন্নয়ন', 'রাজধানী'],
  category: 'jatiyo',
  sourceAttribution: 'সূত্র: অনুমোদিত সংবাদ সূত্র',
  sourceUrls: ['https://example.com/story']
};

describe('validators', () => {
  it('accepts valid Bangla writer output', () => {
    expect(aiWriterSchema.safeParse(validWriter).success).toBe(true);
  });
  it('rejects English-only writer output', () => {
    const bad = { ...validWriter, title: 'English headline', content: 'This is a fully English article paragraph with many words.' };
    expect(aiWriterSchema.safeParse(bad).success).toBe(false);
  });
  it('allows proper nouns in Bangla content', () => {
    const ok = { ...validWriter, content: 'ডোনাল্ড ট্রাম্প নতুন নীতি ঘোষণা করেছেন।\n\nএই নীতি আন্তর্জাতিক বাজারে প্রভাব ফেলবে।' };
    expect(aiWriterSchema.safeParse(ok).success).toBe(true);
  });
  it('flags English-only paragraph in deterministic validator', () => {
    const r = validateBanglaDraftFields({ ...validWriter, content: 'This paragraph is entirely written in the English language.' });
    expect(r.ok).toBe(false);
    expect(r.issues.join()).toContain('content');
  });
  it('rejects invalid category in analysis', () => {
    const bad = { decision:'accept', duplicate:false, relatedStoryIds:[], relevanceScore:50, category:'unknown', reliabilityStatus:'unverified', reason:'প্রাসঙ্গিক কারণ', claimsToVerify:[] };
    expect(aiAnalysisSchema.safeParse(bad).success).toBe(false);
  });
  it('validates source permission', () => {
    expect(sourceCreateSchema.safeParse({ name:'টেস্ট সূত্র', permissionStatus:'approved' }).success).toBe(true);
    expect(sourceCreateSchema.safeParse({ name:'টেস্ট সূত্র', permissionStatus:'unknown' }).success).toBe(false);
  });
  it('has exactly 15 official categories', () => {
    expect(OFFICIAL_CATEGORIES.length).toBe(15);
    expect(new Set(OFFICIAL_CATEGORIES.map(c=>c.key)).size).toBe(15);
  });
});
