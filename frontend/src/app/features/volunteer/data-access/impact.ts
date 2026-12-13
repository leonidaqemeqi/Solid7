import { tVolunteer } from '../volunteer.i18n';
import { locale } from '../../../core/i18n';
import type { Booking } from './bookings.service';
import { category } from './missions.service';

const types = ['Collecte', 'Tri', 'Distribution', 'Autres'] as const;
const colors = ['#006047', '#ffc400', '#86bd60', '#c7dfa9'];
const round = (v: number) => Math.round(v * 100) / 100;
export function impact(rows: readonly Booking[], months: number, now = new Date()) {
  const today = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const end = new Date(today.slice(0, 7) + '-01T12:00:00Z');
  const key = (offset: number) =>
    new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + offset, 1))
      .toISOString()
      .slice(0, 7);
  const done = rows.filter((b) => b.status === 'completed' && b.day <= today);
  const period = (from: string, to: string) =>
    done.filter((b) => b.day.slice(0, 7) >= from && b.day.slice(0, 7) < to);
  const history = period(key(1 - months), key(1)).sort(
    (a, b) => b.day.localeCompare(a.day) || b.id - a.id,
  );
  const previous = period(key(1 - months * 2), key(1 - months));
  const totals = (a: Booking[]) => [
    a.length,
    round(a.reduce((sum, b) => sum + b.verified_hours, 0)),
    new Set(a.map((b) => b.point)).size,
    new Set(a.map((b) => b.day)).size,
  ];
  const values = totals(history),
    prior = totals(previous);
  const bars = Array.from({ length: months }, (_, i) => {
    const month = key(i + 1 - months);
    return {
      month,
      label: new Intl.DateTimeFormat(locale(), { month: 'short', timeZone: 'UTC' }).format(
        new Date(month + '-01T12:00:00Z'),
      ),
      hours: round(
        history
          .filter((b) => b.day.startsWith(month))
          .reduce((sum, b) => sum + b.verified_hours, 0),
      ),
    };
  });
  let start = 0;
  const slices = types.map((label, i) => {
    const count = history.filter((b) => category(b.title) === label).length;
    const share = history.length ? (count / history.length) * 100 : 0;
    const segment = colors[i] + ' ' + start + '% ' + (start + share) + '%';
    start += share;
    return { label, count, percent: Math.round(share), color: colors[i], segment };
  });
  return {
    history,
    bars,
    max: Math.max(1, ...bars.map((x) => x.hours)),
    slices,
    fill: history.length
      ? 'conic-gradient(' + slices.map((s) => s.segment).join(',') + ')'
      : '#e6ecdf',
    metrics: values.map((value, i) => ({
      value,
      change: prior[i] ? Math.round((100 * (value - prior[i])) / prior[i]) : null,
    })),
    milestones: [
      { get title() { return tVolunteer('ms.t1'); }, get text() { return tVolunteer('ms.x1'); }, earned: done.length >= 1 },
      { get title() { return tVolunteer('ms.t2'); }, get text() { return tVolunteer('ms.x2'); }, earned: done.length >= 10 },
      { get title() { return tVolunteer('ms.t3'); }, get text() { return tVolunteer('ms.x3'); }, earned: totals(done)[1] >= 40 },
    ],
  };
}
