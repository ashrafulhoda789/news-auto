import { describe, it, expect } from 'bun:test';
import { normalizeUrl, normalizeTitle, stripHtml, similarity } from '../apps/api/src/utils/text.js';
import { parseFeed } from '../apps/api/src/services/parser.js';

describe('collector helpers', () => {
  it('normalizes URLs and drops tracking params', () => {
    const a = normalizeUrl('https://example.com/story/?utm_source=x&b=2#top');
    const b = normalizeUrl('https://example.com/story/?b=2');
    expect(a).toBe(b);
  });
  it('normalizes Bangla titles', () => {
    expect(normalizeTitle('  sansad   ভাষণ!  ')).toBe('sansad ভাষণ');
  });
  it('strips HTML safely', () => {
    expect(stripHtml('<p>নমুনা <b>টেস্ট</b></p>')).toBe('নমুনা টেস্ট');
  });
  it('groups obvious title duplicates', () => {
    expect(similarity('সংসদে নতুন আইন পাস', 'সংসদে নতুন আইন পাস')).toBe(1);
    expect(similarity('সংসদে নতুন আইন পাস', 'বাজারে নতুন দাম')).toBeLessThan(0.5);
  });
  it('parses RSS items', () => {
    const xml = `<?xml version="1.0"?><rss><channel><item><title>খবর</title><link>https://example.com/a</link><description>বিবরণ</description><pubDate>Mon, 21 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>`;
    const items = parseFeed(xml, 'https://example.com/feed');
    expect(items.length).toBe(1);
    expect(items[0].title).toBe('খবর');
    expect(items[0].url).toBe('https://example.com/a');
  });
  it('handles malformed feed', () => {
    expect(parseFeed('<html></html>', '')).toEqual([]);
  });
});
