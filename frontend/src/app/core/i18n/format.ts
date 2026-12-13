import { locale } from './i18n.state';

/** Locale-aware formatting for the whole app; reactive like the translator. */
export const fmt = {
  number: (value: number, digits = 1) => new Intl.NumberFormat(locale(), { maximumFractionDigits: digits }).format(value),
  kg: (value: number, digits = 1) => fmt.number(value, digits) + ' kg',
  compact: (value: number) => new Intl.NumberFormat(locale(), { notation: 'compact', maximumFractionDigits: 1 }).format(value),
  /** ISO date (yyyy-mm-dd) or Date → « 12 novembre 2026 » / « 12 November 2026 ». */
  date: (value: string | Date, options: Intl.DateTimeFormatOptions = { dateStyle: 'long' }) =>
    new Intl.DateTimeFormat(locale(), options).format(typeof value === 'string' ? isoDay(value) : value),
  dayMonth: (value: string | Date) => fmt.date(value, { day: 'numeric', month: 'short' }),
};

function isoDay(value: string) {
  return new Date(value.length === 10 ? value + 'T12:00:00' : value);
}
