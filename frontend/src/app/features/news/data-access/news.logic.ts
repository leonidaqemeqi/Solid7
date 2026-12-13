import { tNews } from '../news.i18n';
import { locale } from '../../../core/i18n';
export type NewsCategory = 'actions' | 'evenements' | 'temoignages' | 'conseils';

export interface NewsItem {
  readonly slug: string;
  readonly category: NewsCategory;
  /** ISO day. */
  readonly date: string;
  readonly title: string;
  readonly summary: string;
  readonly image: string;
  readonly body: readonly string[];
  readonly venue?: string;
  readonly hours?: string;
}

export const CATEGORIES: readonly { id: NewsCategory | 'tous'; label: string; icon: string }[] = [
  { id: 'tous', get label() { return tNews('nw.all'); }, icon: 'menu' },
  { id: 'actions', get label() { return tNews('nw.actions'); }, icon: 'sustainability' },
  { id: 'evenements', get label() { return tNews('nw.events'); }, icon: 'calendar' },
  { id: 'temoignages', get label() { return tNews('nw.stories'); }, icon: 'volunteers' },
  { id: 'conseils', get label() { return tNews('nw.tips'); }, icon: 'heart' },
];

export const PAGE_SIZE = 6;

export function categoryLabel(c: NewsCategory) {
  return CATEGORIES.find((x) => x.id === c)!.label;
}

export function frenchDate(iso: string) {
  return new Date(iso + 'T12:00:00').toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Events are labelled by when they happen relative to today, so demo dates are never presented as upcoming by mistake. */
export function eventTiming(item: NewsItem, today: string): 'passé' | 'à venir' | null {
  if (item.category !== 'evenements') return null;
  return item.date < today ? 'passé' : 'à venir';
}

/** Newest first, filtered by category, cut into pages; the newest item of the selection is featured on page 1. */
export function newsPage(items: readonly NewsItem[], category: string, page: number) {
  const filtered = [...items]
    .filter((i) => category === 'tous' || i.category === category)
    .sort((a, b) => b.date.localeCompare(a.date));
  const [featured, ...rest] = filtered;
  const pages = Math.max(1, Math.ceil(rest.length / PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pages);
  return {
    featured: featured ?? null,
    items: rest.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
    page: current,
    pages,
    total: filtered.length,
  };
}

/** Up to three other items, same category first. */
export function related(items: readonly NewsItem[], item: NewsItem) {
  return [...items]
    .filter((i) => i.slug !== item.slug)
    .sort((a, b) => Number(b.category === item.category) - Number(a.category === item.category) || b.date.localeCompare(a.date))
    .slice(0, 3);
}
