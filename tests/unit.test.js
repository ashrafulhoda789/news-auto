import { describe, it, expect } from 'bun:test';
import { slugify, formatDateBn, toBanglaDigits, OFFICIAL_CATEGORIES } from '@news-ai/shared';
import { remainingAiDailyCap } from '../apps/api/src/services/daily-cap.js';
import { parseFeed, extractImageFromHtmlMeta } from '../apps/api/src/services/parser.js';

describe('shared utilities', () => {
      it('slugify returns an English-only URL slug', () => {
    const banglaSlug = slugify('????? ?????');
    expect(banglaSlug).toMatch(/^news-\d+$/); // no latin chars in input => safe fallback
    expect(slugify('Hello World!!!')).toBe('hello-world');
    const empty = slugify('');
    expect(empty).toMatch(/^news-\d+$/);
  });

  it('formatDateBn returns empty for invalid dates', () => {
    expect(formatDateBn('')).toBe('');
    expect(formatDateBn('not-a-date')).toBe('');
  });

  it('toBanglaDigits converts Arabic to Bangla digits', () => {
    expect(toBanglaDigits('2026')).toBe('২০২৬');
    expect(toBanglaDigits('abc')).toBe('abc');
  });

  it('exposes exactly 15 official categories with unique keys', () => {
    expect(OFFICIAL_CATEGORIES.length).toBe(15);
    expect(new Set(OFFICIAL_CATEGORIES.map((c) => c.key)).size).toBe(15);
  });
});

describe('daily cap helper', () => {
  it('returns zero when under cap', () => {
    expect(remainingAiDailyCap(10, { AI_DAILY_REQUEST_CAP: 50 })).toBe(40);
  });
  it('never returns negative', () => {
    expect(remainingAiDailyCap(999, { AI_DAILY_REQUEST_CAP: 50 })).toBe(0);
  });
  it('uses default cap 200 when unset and allows 0 to disable the cap', () => {
    expect(remainingAiDailyCap(0, {})).toBe(200);
    expect(remainingAiDailyCap(0, { AI_DAILY_REQUEST_CAP: 0 })).toBe(0);
  });
});

describe('feed parser image extraction', () => {
  const baseUrl = 'https://example.com/feed.xml';

  it('extracts media:content image', () => {
    const xml = `<rss><item><title>Test</title><link>https://example.com/a</link><media:content url="https://example.com/img.jpg" /></item></rss>`;
    const items = parseFeed(xml, baseUrl);
    expect(items[0].imageUrl).toBe('https://example.com/img.jpg');
  });

  it('extracts media:thumbnail image', () => {
    const xml = `<rss><item><title>Test</title><link>https://example.com/a</link><media:thumbnail url="https://example.com/thumb.jpg" /></item></rss>`;
    const items = parseFeed(xml, baseUrl);
    expect(items[0].imageUrl).toBe('https://example.com/thumb.jpg');
  });

  it('extracts enclosure image by MIME type', () => {
    const xml = `<rss><item><title>Test</title><link>https://example.com/a</link><enclosure url="https://example.com/photo.png" type="image/png" /></item></rss>`;
    const items = parseFeed(xml, baseUrl);
    expect(items[0].imageUrl).toBe('https://example.com/photo.png');
  });

  it('extracts enclosure image by extension', () => {
    const xml = `<rss><item><title>Test</title><link>https://example.com/a</link><enclosure url="https://example.com/photo.webp" /></item></rss>`;
    const items = parseFeed(xml, baseUrl);
    expect(items[0].imageUrl).toBe('https://example.com/photo.webp');
  });

  it('extracts image from content:encoded', () => {
    const xml = `<rss><item><title>Test</title><link>https://example.com/a</link><content:encoded><img src="https://example.com/content-img.jpg" /></content:encoded></item></rss>`;
    const items = parseFeed(xml, baseUrl);
    expect(items[0].imageUrl).toBe('https://example.com/content-img.jpg');
  });

  it('normalizes relative image URLs against source URL', () => {
    const xml = `<rss><item><title>Test</title><link>https://example.com/a</link><media:content url="/img/relative.jpg" /></item></rss>`;
    const items = parseFeed(xml, baseUrl);
    expect(items[0].imageUrl).toBe('https://example.com/img/relative.jpg');
  });

  it('rejects data URI images', () => {
    const xml = `<rss><item><title>Test</title><link>https://example.com/a</link><media:content url="data:image/png;base64,abc" /></item></rss>`;
    const items = parseFeed(xml, baseUrl);
    expect(items[0].imageUrl).toBeNull();
  });

  it('rejects tracking pixels', () => {
    const xml = `<rss><item><title>Test</title><link>https://example.com/a</link><media:content url="https://tracker.com/pixel/1x1.gif" /></item></rss>`;
    const items = parseFeed(xml, baseUrl);
    expect(items[0].imageUrl).toBeNull();
  });

  it('returns null when no valid image present', () => {
    const xml = `<rss><item><title>Test</title><link>https://example.com/a</link></item></rss>`;
    const items = parseFeed(xml, baseUrl);
    expect(items[0].imageUrl).toBeNull();
  });
});

describe('article page meta image extraction', () => {
  const baseUrl = 'https://example.com/article';

  it('extracts og:image with property before content', () => {
    const html = '<html><head><meta property="og:image" content="https://example.com/og.jpg"></head></html>';
    expect(extractImageFromHtmlMeta(html, baseUrl)).toBe('https://example.com/og.jpg');
  });

  it('extracts og:image with content before property', () => {
    const html = '<html><head><meta content="https://example.com/og2.jpg" property="og:image"></head></html>';
    expect(extractImageFromHtmlMeta(html, baseUrl)).toBe('https://example.com/og2.jpg');
  });

  it('extracts twitter:image', () => {
    const html = '<html><head><meta name="twitter:image" content="https://example.com/tw.jpg"></head></html>';
    expect(extractImageFromHtmlMeta(html, baseUrl)).toBe('https://example.com/tw.jpg');
  });

  it('extracts itemprop image', () => {
    const html = '<html><head><meta itemprop="image" content="https://example.com/item.jpg"></head></html>';
    expect(extractImageFromHtmlMeta(html, baseUrl)).toBe('https://example.com/item.jpg');
  });

  it('resolves relative og:image against base URL', () => {
    const html = '<html><head><meta property="og:image" content="/images/lead.jpg"></head></html>';
    expect(extractImageFromHtmlMeta(html, baseUrl)).toBe('https://example.com/images/lead.jpg');
  });

  it('prioritizes og:image over twitter:image', () => {
    const html = '<html><head><meta property="og:image" content="https://example.com/og.jpg"><meta name="twitter:image" content="https://example.com/tw.jpg"></head></html>';
    expect(extractImageFromHtmlMeta(html, baseUrl)).toBe('https://example.com/og.jpg');
  });

  it('rejects data URI og:image', () => {
    const html = '<html><head><meta property="og:image" content="data:image/png;base64,abc"></head></html>';
    expect(extractImageFromHtmlMeta(html, baseUrl)).toBeNull();
  });

  it('rejects tracking pixel og:image', () => {
    const html = '<html><head><meta property="og:image" content="https://tracker.com/pixel/1x1.gif"></head></html>';
    expect(extractImageFromHtmlMeta(html, baseUrl)).toBeNull();
  });

  it('returns null when no meta image tags present', () => {
    const html = '<html><head><title>No image</title></head></html>';
    expect(extractImageFromHtmlMeta(html, baseUrl)).toBeNull();
  });

  it('returns null for empty HTML', () => {
    expect(extractImageFromHtmlMeta('', baseUrl)).toBeNull();
  });
});
