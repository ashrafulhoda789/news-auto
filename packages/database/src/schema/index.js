import { sqliteTable, text, integer, uniqueIndex, index } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

const now = () => sql`(CURRENT_TIMESTAMP)`;

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('admin'),
  createdAt: text('created_at').notNull().default(now()),
  updatedAt: text('updated_at').notNull().default(now())
});

export const sessions = sqliteTable('sessions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').notNull().references(() => users.id),
  token: text('token').notNull().unique(),
  expiresAt: text('expires_at').notNull(),
  createdAt: text('created_at').notNull().default(now())
}, (t) => ({
  sessionTokenIdx: uniqueIndex('sessions_token_uidx').on(t.token),
  sessionUserIdx: index('sessions_user_idx').on(t.userId)
}));

export const categories = sqliteTable('categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  key: text('key').notNull().unique(),
  slug: text('slug').notNull().unique(),
  labelBn: text('label_bn').notNull(),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  targetCount: integer('target_count').notNull().default(1),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: text('created_at').notNull().default(now()),
  updatedAt: text('updated_at').notNull().default(now())
});

export const newsSources = sqliteTable('news_sources', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  key: text('key').notNull().unique(),
  homepageUrl: text('homepage_url'),
  feedUrl: text('feed_url'),
  sourceType: text('source_type').notNull().default('rss'),
  language: text('language').notNull().default('bn'),
  permissionStatus: text('permission_status').notNull().default('pending_review'),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(false),
  pollingIntervalMinutes: integer('polling_interval_minutes').notNull().default(15),
  lastFetchedAt: text('last_fetched_at'),
  lastSuccessAt: text('last_success_at'),
  lastError: text('last_error'),
  permissionNotes: text('permission_notes'),
  categoryMapping: text('category_mapping_json').notNull().default('{}'),
  createdAt: text('created_at').notNull().default(now()),
  updatedAt: text('updated_at').notNull().default(now())
}, (t) => ({
  sourceEnabledIdx: index('news_sources_enabled_idx').on(t.enabled),
  sourcePermissionIdx: index('news_sources_permission_idx').on(t.permissionStatus)
}));

export const collectedNews = sqliteTable('collected_news', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sourceId: integer('source_id').notNull().references(() => newsSources.id),
  externalId: text('external_id'),
  title: text('title').notNull(),
  canonicalUrl: text('canonical_url').notNull(),
  normalizedTitleHash: text('normalized_title_hash').notNull(),
  description: text('description'),
  publishedAt: text('published_at'),
  collectedAt: text('collected_at').notNull().default(now()),
  status: text('status').notNull().default('collected'),
  eventGroupId: integer('event_group_id'),
  categoryHint: text('category_hint'),
  imageUrl: text('image_url'),
  rawMetadata: text('raw_metadata_json').notNull().default('{}')
}, (t) => ({
  collectedUrlUidx: uniqueIndex('collected_news_source_url_uidx').on(t.sourceId, t.canonicalUrl),
  collectedHashIdx: index('collected_news_hash_idx').on(t.normalizedTitleHash),
  collectedStatusIdx: index('collected_news_status_idx').on(t.status),
  collectedSourceIdx: index('collected_news_source_idx').on(t.sourceId)
}));

export const newsAnalysis = sqliteTable('news_analysis', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  collectedNewsId: integer('collected_news_id').notNull().references(() => collectedNews.id),
  decision: text('decision').notNull(),
  duplicate: integer('duplicate', { mode: 'boolean' }).notNull().default(false),
  relevanceScore: integer('relevance_score').notNull().default(0),
  category: text('category').notNull(),
  reliabilityStatus: text('reliability_status').notNull().default('unverified'),
  reason: text('reason').notNull(),
  claimsToVerify: text('claims_to_verify_json').notNull().default('[]'),
  relatedStoryIds: text('related_story_ids_json').notNull().default('[]'),
  modelId: text('model_id'),
  promptVersion: text('prompt_version'),
  createdAt: text('created_at').notNull().default(now())
}, (t) => ({
  analysisCollectedIdx: index('news_analysis_collected_idx').on(t.collectedNewsId)
}));

export const newsDrafts = sqliteTable('news_drafts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eventGroupId: integer('event_group_id'),
  collectedNewsId: integer('collected_news_id').references(() => collectedNews.id),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  excerpt: text('excerpt').notNull(),
  content: text('content').notNull(),
  seoTitle: text('seo_title').notNull(),
  metaDescription: text('meta_description').notNull(),
  keywords: text('keywords_json').notNull().default('[]'),
  category: text('category').notNull(),
  sourceAttribution: text('source_attribution').notNull(),
  sourceUrls: text('source_urls_json').notNull().default('[]'),
  imageUrl: text('image_url'),
  status: text('status').notNull().default('pending_review'),
  rejectionReason: text('rejection_reason'),
  modelId: text('model_id'),
  promptVersion: text('prompt_version'),
  createdAt: text('created_at').notNull().default(now()),
  updatedAt: text('updated_at').notNull().default(now()),
  reviewedBy: integer('reviewed_by').references(() => users.id),
  reviewedAt: text('reviewed_at')
}, (t) => ({
  draftStatusIdx: index('news_drafts_status_idx').on(t.status),
  draftCategoryIdx: index('news_drafts_category_idx').on(t.category),
  draftSlugUidx: uniqueIndex('news_drafts_slug_uidx').on(t.slug)
}));

export const publishedNews = sqliteTable('published_news', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  draftId: integer('draft_id').notNull().unique().references(() => newsDrafts.id),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  excerpt: text('excerpt').notNull(),
  content: text('content').notNull(),
  seoTitle: text('seo_title').notNull(),
  metaDescription: text('meta_description').notNull(),
  keywords: text('keywords_json').notNull().default('[]'),
  category: text('category').notNull(),
  sourceAttribution: text('source_attribution').notNull(),
  sourceUrls: text('source_urls_json').notNull().default('[]'),
  imageUrl: text('image_url'),
  publishedAt: text('published_at').notNull().default(now()),
  publishedBy: integer('published_by').references(() => users.id)
}, (t) => ({
  publishedSlugUidx: uniqueIndex('published_news_slug_uidx').on(t.slug),
  publishedCategoryIdx: index('published_news_category_idx').on(t.category),
  publishedAtIdx: index('published_news_published_at_idx').on(t.publishedAt)
}));

export const jobLogs = sqliteTable('job_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  jobType: text('job_type').notNull(),
  sourceId: integer('source_id').references(() => newsSources.id),
  status: text('status').notNull(),
  startedAt: text('started_at').notNull().default(now()),
  finishedAt: text('finished_at'),
  itemsProcessed: integer('items_processed').notNull().default(0),
  errorMessage: text('error_message'),
  metadata: text('metadata_json').notNull().default('{}')
}, (t) => ({
  jobTypeIdx: index('job_logs_type_idx').on(t.jobType),
  jobStatusIdx: index('job_logs_status_idx').on(t.status),
  jobStartedIdx: index('job_logs_started_idx').on(t.startedAt)
}));

export const aiUsageLogs = sqliteTable('ai_usage_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  provider: text('provider').notNull(),
  modelId: text('model_id').notNull(),
  taskType: text('task_type').notNull(),
  inputTokens: integer('input_tokens'),
  outputTokens: integer('output_tokens'),
  estimatedCost: text('estimated_cost'),
  status: text('status').notNull().default('success'),
  createdAt: text('created_at').notNull().default(now())
}, (t) => ({
  aiUsageCreatedIdx: index('ai_usage_logs_created_idx').on(t.createdAt),
  aiUsageTaskIdx: index('ai_usage_logs_task_idx').on(t.taskType)
}));

export const sourceCategoryMappings = sqliteTable('source_category_mappings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sourceId: integer('source_id').notNull().references(() => newsSources.id),
  sourceCategory: text('source_category').notNull(),
  categoryKey: text('category_key').notNull().references(() => categories.key),
  createdAt: text('created_at').notNull().default(now())
}, (t) => ({
  sourceCategoryUidx: uniqueIndex('source_category_map_uidx').on(t.sourceId, t.sourceCategory)
}));
