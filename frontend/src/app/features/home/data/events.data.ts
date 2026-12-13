import { locale } from '../../../core/i18n';
import { tHome } from '../home.i18n';
export interface CommunityEvent {
  title: string;
  date: string;
  dateLabel: string;
  hours: string;
  venue: string;
  summary: string;
  image: string;
}

/** Short date in the active language. */
const day = (iso: string) =>
  new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso + 'T12:00:00'));

export const communityEvents: readonly CommunityEvent[] = [
  {
    get title() { return tHome('ev.e1.title'); },
    date: '2025-01-18',
    get dateLabel() { return day('2025-01-18'); },
    hours: '09:00 – 17:00',
    get venue() { return tHome('ev.e1.venue'); },
    get summary() { return tHome('ev.e1.summary'); },
    image: 'packing-hero.webp',
  },
  {
    get title() { return tHome('ev.e2.title'); },
    date: '2025-01-25',
    get dateLabel() { return day('2025-01-25'); },
    hours: '10:00 – 16:00',
    get venue() { return tHome('ev.e2.venue'); },
    get summary() { return tHome('ev.e2.summary'); },
    image: 'distribution.webp',
  },
  {
    get title() { return tHome('ev.e3.title'); },
    date: '2025-02-01',
    get dateLabel() { return day('2025-02-01'); },
    hours: '14:00 – 16:00',
    get venue() { return tHome('ev.e3.venue'); },
    get summary() { return tHome('ev.e3.summary'); },
    image: 'workshop.jpg',
  },
];
