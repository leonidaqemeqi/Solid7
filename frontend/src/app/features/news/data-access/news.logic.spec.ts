import { describe, expect, it } from 'vitest';
import { newsItems } from '../data/news.data';
import { eventTiming, newsPage, related, type NewsItem } from './news.logic';

const item = (slug: string, category: NewsItem['category'], date: string): NewsItem =>
  ({ slug, category, date, title: slug, summary: '', image: '', body: [] });
const items = Array.from({ length: 9 }, (_, i) => item('a' + i, i % 2 ? 'actions' : 'conseils', `2024-11-${String(10 + i).padStart(2, '0')}`));

describe('news', () => {
  it('features the newest item and pages the rest', () => {
    const p = newsPage(items, 'tous', 1);
    expect(p.featured?.slug).toBe('a8');
    expect(p.items.length).toBe(6);
    expect(p.pages).toBe(2);
    expect(newsPage(items, 'tous', 9).page).toBe(2);
    expect(newsPage(items, 'actions', 1)).toMatchObject({ total: 4, pages: 1 });
    expect(newsPage([], 'tous', 1)).toMatchObject({ featured: null, items: [], pages: 1 });
  });
  it('labels events as past or upcoming against today', () => {
    expect(eventTiming(item('e', 'evenements', '2025-01-18'), '2026-12-09')).toBe('passé');
    expect(eventTiming(item('e', 'evenements', '2027-01-18'), '2026-12-09')).toBe('à venir');
    expect(eventTiming(item('x', 'actions', '2027-01-18'), '2026-12-09')).toBeNull();
  });
  it('suggests related items of the same category first', () => {
    expect(related(items, items[1]).map((i) => i.category)).toEqual(['actions', 'actions', 'actions']);
  });
  it('reuses the homepage events with unique slugs', () => {
    expect(newsItems.filter((i) => i.category === 'evenements').length).toBe(3);
    expect(new Set(newsItems.map((i) => i.slug)).size).toBe(newsItems.length);
  });
});
