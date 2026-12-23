export const OFFICIAL_CATEGORIES = [
  { key: 'jatiyo', slug: 'jatiyo', label: 'জাতীয়', defaultTarget: 1 },
  { key: 'politics', slug: 'politics', label: 'রাজনীতি', defaultTarget: 1 },
  { key: 'human-rights', slug: 'human-rights', label: 'মানবাধিকার', defaultTarget: 1 },
  { key: 'desh-bidesh', slug: 'desh-bidesh', label: 'দেশবিদেশের খবর', defaultTarget: 1 },
  { key: 'opinion', slug: 'opinion', label: 'মতামত', defaultTarget: 1 },
  { key: 'culture', slug: 'culture', label: 'সংস্কৃতি', defaultTarget: 1 },
  { key: 'sports', slug: 'sports', label: 'খেলা', defaultTarget: 1 },
  { key: 'business', slug: 'business', label: 'ব্যবসা', defaultTarget: 1 },
  { key: 'technology', slug: 'technology', label: 'প্রযুক্তি', defaultTarget: 1 },
  { key: 'entertainment', slug: 'entertainment', label: 'বিনোদন', defaultTarget: 1 },
  { key: 'liberation-war', slug: 'liberation-war', label: 'মুক্তিযুদ্ধ', defaultTarget: 1 },
  { key: 'obituary', slug: 'obituary', label: 'শোকবার্তা', defaultTarget: 1 },
  { key: 'article', slug: 'article', label: 'প্রবন্ধ', defaultTarget: 1 },
  { key: 'science', slug: 'science', label: 'বিজ্ঞান', defaultTarget: 1 },
  { key: 'organizational', slug: 'organizational', label: 'সাংগঠনিক', defaultTarget: 1 }
];

export const CATEGORY_KEYS = OFFICIAL_CATEGORIES.map((c) => c.key);
export const CATEGORY_LABEL_BY_KEY = Object.fromEntries(OFFICIAL_CATEGORIES.map((c) => [c.key, c.label]));
export const CATEGORY_BY_KEY = Object.fromEntries(OFFICIAL_CATEGORIES.map((c) => [c.key, c]));

export const SOURCE_PERMISSION_STATUSES = ['approved', 'metadata_only', 'pending_review', 'disabled'];
export const SOURCE_TYPES = ['rss', 'api', 'manual'];
export const DRAFT_STATUSES = ['pending_review', 'in_review', 'rejected', 'published'];
export const COLLECTED_STATUSES = ['collected', 'analyzed', 'accepted', 'rejected', 'needs_review', 'duplicate', 'drafted'];
export const ANALYSIS_DECISIONS = ['accept', 'reject', 'needs_review'];
export const RELIABILITY_STATUSES = ['corroborated', 'partially_corroborated', 'unverified', 'conflicting'];
export const JOB_STATUSES = ['queued', 'running', 'completed', 'partial', 'failed'];

export const STATUS_LABELS_BN = {
  pending_review: 'পর্যালোচনার অপেক্ষায়',
  in_review: 'পর্যালোচনায়',
  rejected: 'বাতিল',
  published: 'প্রকাশিত',
  approved: 'অনুমোদিত',
  metadata_only: 'শুধু মেটাডেটা',
  pending: 'অপেক্ষমাণ',
  disabled: 'নিষ্ক্রিয়',
  collected: 'সংগৃহীত',
  analyzed: 'বিশ্লেষিত',
  accepted: 'গৃহীত',
  needs_review: 'পর্যালোচনা দরকার',
  duplicate: 'ডুপ্লিকেট',
  drafted: 'খসড়া তৈরি',
  queued: 'সারিবদ্ধ',
  running: 'চলমান',
  completed: 'সম্পন্ন',
  partial: 'আংশিক',
  failed: 'ব্যর্থ',
  corroborated: 'একাধিক সূত্রে সমর্থিত',
  partially_corroborated: 'আংশিক সমর্থিত',
  unverified: 'যাচাই হয়নি',
  conflicting: 'পরস্পরবিরোধী'
};

export const SOURCE_SEEDS = [
  { name: 'প্রথম আলো', key: 'prothom-alo', homepageUrl: 'https://www.prothomalo.com', defaultLanguage: 'bn' },
  { name: 'বিডিনিউজ২৪', key: 'bdnews24', homepageUrl: 'https://bangla.bdnews24.com', defaultLanguage: 'bn' },
  { name: 'বাংলানিউজটোয়েন্টিফোর', key: 'banglanews24', homepageUrl: 'https://www.banglanews24.com', defaultLanguage: 'bn' },
  { name: 'মানবজমিন', key: 'manabzamin', homepageUrl: 'https://mzamin.com', defaultLanguage: 'bn' },
  { name: 'দেশ রূপান্তর', key: 'desh-rupantor', homepageUrl: 'https://www.deshrupantor.com', defaultLanguage: 'bn' },
  { name: 'বাংলা ট্রিবিউন', key: 'bangla-tribune', homepageUrl: 'https://www.banglatribune.com', defaultLanguage: 'bn' },
  { name: 'ইত্তেফাক', key: 'ittefaq', homepageUrl: 'https://www.ittefaq.com.bd', defaultLanguage: 'bn' },
  { name: 'কালবেলা', key: 'kalbela', homepageUrl: 'https://www.kalbela.com', defaultLanguage: 'bn' },
  { name: 'বাংলাদেশ প্রতিদিন', key: 'bd-pratidin', homepageUrl: 'https://www.bd-pratidin.com', defaultLanguage: 'bn' },
  { name: 'যুগান্তর', key: 'jugantor', homepageUrl: 'https://www.jugantor.com', defaultLanguage: 'bn' },
  { name: 'সময় নিউজ', key: 'somoy-news', homepageUrl: 'https://www.somoynews.tv', defaultLanguage: 'bn' }
];

export function slugify(input) {
  const ascii = String(input || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  return ascii || `news-${Date.now()}`;
}

export function formatDateBn(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('bn-BD', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Dhaka'
  }).format(d);
}

export function toBanglaDigits(value) {
  const map = ['০','১','২','৩','৪','৫','৬','৭','৮','৯'];
  return String(value).replace(/[0-9]/g, (d) => map[Number(d)]);
}
