/** Badge text: nothing when there is nothing new, capped at 99+. */
export function badge(unread: number): string {
  return unread <= 0 ? '' : unread > 99 ? '99+' : String(unread);
}

/** How long ago, in French; `createdAt` is a UTC SQLite timestamp. */
export function timeAgo(createdAt: string, now = new Date()): string {
  const then = new Date(createdAt.replace(' ', 'T') + 'Z');
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return 'à l’instant';
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'hier';
  if (days < 7) return `il y a ${days} j`;
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(then);
}

export type Tone = 'good' | 'alert' | 'warn' | 'info';

/** Colour family of a notification kind. */
export function tone(kind: string): Tone {
  if (kind.startsWith('stock.')) return 'alert';
  if (['donation.accepted', 'donation.collected', 'shift.completed'].includes(kind)) return 'good';
  if (['shift.cancelled', 'shift.dropped'].includes(kind)) return 'warn';
  return 'info';
}
