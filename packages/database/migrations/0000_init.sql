-- 0000_init.sql
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  token TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  label_bn TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  target_count INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS news_sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  key TEXT NOT NULL UNIQUE,
  homepage_url TEXT,
  feed_url TEXT,
  source_type TEXT NOT NULL DEFAULT 'rss',
  language TEXT NOT NULL DEFAULT 'bn',
  permission_status TEXT NOT NULL DEFAULT 'pending_review',
  enabled INTEGER NOT NULL DEFAULT 0,
  polling_interval_minutes INTEGER NOT NULL DEFAULT 15,
  last_fetched_at TEXT,
  last_success_at TEXT,
  last_error TEXT,
  permission_notes TEXT,
  category_mapping_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS news_sources_enabled_idx ON news_sources(enabled);
CREATE INDEX IF NOT EXISTS news_sources_permission_idx ON news_sources(permission_status);

CREATE TABLE IF NOT EXISTS collected_news (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id INTEGER NOT NULL REFERENCES news_sources(id),
  external_id TEXT,
  title TEXT NOT NULL,
  canonical_url TEXT NOT NULL,
  normalized_title_hash TEXT NOT NULL,
  description TEXT,
  published_at TEXT,
  collected_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status TEXT NOT NULL DEFAULT 'collected',
  event_group_id INTEGER,
  category_hint TEXT,
  raw_metadata_json TEXT NOT NULL DEFAULT '{}'
);
CREATE UNIQUE INDEX IF NOT EXISTS collected_news_source_url_uidx ON collected_news(source_id, canonical_url);
CREATE INDEX IF NOT EXISTS collected_news_hash_idx ON collected_news(normalized_title_hash);
CREATE INDEX IF NOT EXISTS collected_news_status_idx ON collected_news(status);
CREATE INDEX IF NOT EXISTS collected_news_source_idx ON collected_news(source_id);

CREATE TABLE IF NOT EXISTS news_analysis (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  collected_news_id INTEGER NOT NULL REFERENCES collected_news(id),
  decision TEXT NOT NULL,
  duplicate INTEGER NOT NULL DEFAULT 0,
  relevance_score INTEGER NOT NULL DEFAULT 0,
  category TEXT NOT NULL,
  reliability_status TEXT NOT NULL DEFAULT 'unverified',
  reason TEXT NOT NULL,
  claims_to_verify_json TEXT NOT NULL DEFAULT '[]',
  related_story_ids_json TEXT NOT NULL DEFAULT '[]',
  model_id TEXT,
  prompt_version TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS news_analysis_collected_idx ON news_analysis(collected_news_id);

CREATE TABLE IF NOT EXISTS news_drafts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_group_id INTEGER,
  collected_news_id INTEGER REFERENCES collected_news(id),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  excerpt TEXT NOT NULL,
  content TEXT NOT NULL,
  seo_title TEXT NOT NULL,
  meta_description TEXT NOT NULL,
  keywords_json TEXT NOT NULL DEFAULT '[]',
  category TEXT NOT NULL,
  source_attribution TEXT NOT NULL,
  source_urls_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending_review',
  rejection_reason TEXT,
  model_id TEXT,
  prompt_version TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_by INTEGER REFERENCES users(id),
  reviewed_at TEXT
);
CREATE INDEX IF NOT EXISTS news_drafts_status_idx ON news_drafts(status);
CREATE INDEX IF NOT EXISTS news_drafts_category_idx ON news_drafts(category);

CREATE TABLE IF NOT EXISTS published_news (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  draft_id INTEGER NOT NULL UNIQUE REFERENCES news_drafts(id),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  excerpt TEXT NOT NULL,
  content TEXT NOT NULL,
  seo_title TEXT NOT NULL,
  meta_description TEXT NOT NULL,
  keywords_json TEXT NOT NULL DEFAULT '[]',
  category TEXT NOT NULL,
  source_attribution TEXT NOT NULL,
  source_urls_json TEXT NOT NULL DEFAULT '[]',
  published_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  published_by INTEGER REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS published_news_category_idx ON published_news(category);
CREATE INDEX IF NOT EXISTS published_news_published_at_idx ON published_news(published_at);

CREATE TABLE IF NOT EXISTS job_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_type TEXT NOT NULL,
  source_id INTEGER REFERENCES news_sources(id),
  status TEXT NOT NULL,
  started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at TEXT,
  items_processed INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS job_logs_type_idx ON job_logs(job_type);
CREATE INDEX IF NOT EXISTS job_logs_status_idx ON job_logs(status);
CREATE INDEX IF NOT EXISTS job_logs_started_idx ON job_logs(started_at);

CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider TEXT NOT NULL,
  model_id TEXT NOT NULL,
  task_type TEXT NOT NULL,
  input_tokens INTEGER,
  output_tokens INTEGER,
  estimated_cost TEXT,
  status TEXT NOT NULL DEFAULT 'success',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ai_usage_logs_created_idx ON ai_usage_logs(created_at);
CREATE INDEX IF NOT EXISTS ai_usage_logs_task_idx ON ai_usage_logs(task_type);

CREATE TABLE IF NOT EXISTS source_category_mappings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id INTEGER NOT NULL REFERENCES news_sources(id),
  source_category TEXT NOT NULL,
  category_key TEXT NOT NULL REFERENCES categories(key),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS source_category_map_uidx ON source_category_mappings(source_id, source_category);
