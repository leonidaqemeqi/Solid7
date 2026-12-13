import { tNews } from '../news.i18n';
import { communityEvents } from '../../home/data/events.data';
import type { NewsItem } from '../data-access/news.logic';

/**
 * Demonstration articles (no editorial API yet, see task 17). Events are the homepage events,
 * so both pages always show the same dates.
 */
const articles: readonly NewsItem[] = [
  {
    slug: 'bilan-grande-collecte-torino',
    category: 'actions',
    date: '2024-12-16',
    get title() { return tNews('a1.title'); },
    get summary() { return tNews('a1.summary'); },
    image: 'images/produce.webp',
    get body() { return [tNews('a1.b1'), tNews('a1.b2'), tNews('a1.b3')]; },
  },
  {
    slug: 'ils-s-engagent-avec-nous',
    category: 'temoignages',
    date: '2024-12-09',
    get title() { return tNews('a2.title'); },
    get summary() { return tNews('a2.summary'); },
    image: 'images/team.webp',
    get body() { return [tNews('a2.b1'), tNews('a2.b2')]; },
  },
  {
    slug: 'lutte-contre-le-gaspillage-nos-resultats',
    category: 'actions',
    date: '2024-12-02',
    get title() { return tNews('a3.title'); },
    get summary() { return tNews('a3.summary'); },
    image: 'images/pantry.webp',
    get body() { return [tNews('a3.b1'), tNews('a3.b2')]; },
  },
  {
    slug: 'cinq-gestes-anti-gaspillage',
    category: 'conseils',
    date: '2024-11-25',
    get title() { return tNews('a4.title'); },
    get summary() { return tNews('a4.summary'); },
    image: 'images/harvest.jpg',
    get body() { return [tNews('a4.b1'), tNews('a4.b2')]; },
  },
  {
    slug: 'alimentation-durable',
    category: 'conseils',
    date: '2024-11-18',
    get title() { return tNews('a5.title'); },
    get summary() { return tNews('a5.summary'); },
    image: 'images/seedling.jpg',
    get body() { return [tNews('a5.b1'), tNews('a5.b2')]; },
  },
];

export const newsItems: readonly NewsItem[] = [
  ...articles,
  ...communityEvents.map((e) => ({
    slug: 'evenement-' + e.date,
    category: 'evenements' as const,
    date: e.date,
    get title() { return e.title; },
    get summary() { return e.summary; },
    image: 'images/' + e.image,
    get body() { return [e.summary, `${e.venue} · ${e.hours}.`]; },
    get venue() { return e.venue; },
    hours: e.hours,
  })),
];
