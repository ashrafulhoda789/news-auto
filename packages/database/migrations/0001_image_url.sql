-- 0001_image_url.sql
-- Add image_url column to collected_news, news_drafts, and published_news
-- Backwards compatible: NULL when absent on existing rows

ALTER TABLE collected_news ADD COLUMN image_url TEXT;
ALTER TABLE news_drafts ADD COLUMN image_url TEXT;
ALTER TABLE published_news ADD COLUMN image_url TEXT;
