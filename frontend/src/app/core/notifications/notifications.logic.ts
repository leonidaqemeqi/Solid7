import { locale, tCore } from '../i18n';

/** Badge text: nothing when there is nothing new, capped at 99+. */
export function badge(unread: number): string {
  return unread <= 0 ? '' : unread > 99 ? '99+' : String(unread);
}

/** How long ago, in the active language; `createdAt` is a UTC SQLite timestamp. */
export function timeAgo(createdAt: string, now = new Date()): string {
  const then = new Date(createdAt.replace(' ', 'T') + 'Z');
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return tCore('notifications.now');
  if (minutes < 60) return tCore('notifications.minutes', { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return tCore('notifications.hours', { n: hours });
  const days = Math.floor(hours / 24);
  if (days === 1) return tCore('notifications.yesterday');
  if (days < 7) return tCore('notifications.days', { n: days });
  return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' }).format(then);
}

export type Tone = 'good' | 'alert' | 'warn' | 'info';

/** Colour family of a notification kind. */
export function tone(kind: string): Tone {
  if (kind.startsWith('stock.')) return 'alert';
  if (['donation.accepted', 'donation.collected', 'shift.completed'].includes(kind)) return 'good';
  if (['shift.cancelled', 'shift.dropped'].includes(kind)) return 'warn';
  return 'info';
}
