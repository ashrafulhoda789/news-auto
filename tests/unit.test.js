import { describe, it, expect } from 'bun:test';
import { slugify, formatDateBn, toBanglaDigits, OFFICIAL_CATEGORIES } from '@news-ai/shared';
import { remainingAiDailyCap } from '../apps/api/src/services/daily-cap.js';

describe('shared utilities', () => {
  it('slugify converts Bangla to a URL slug', () => {
    expect(slugify('বাংলা সংবাদ')).toBe('বাংলা-সংবাদ');
    expect(slugify('Hello World!!!')).toBe('hello-world');
    expect(slugify('')).not.toBe('');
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
