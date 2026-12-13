import type { ChatMessage, ChatSide } from './chat.model';

export const MAX_LENGTH = 2000;
/** How often an open chat asks for new messages (ms). */
export const POLL_MS = 5000;

/** Adds new messages to a thread: no duplicates, oldest first. */
export function mergeMessages(current: readonly ChatMessage[], incoming: readonly ChatMessage[]): ChatMessage[] {
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

export const lastId = (messages: readonly ChatMessage[]) => messages.at(-1)?.id ?? 0;

export interface DayGroup {
  readonly day: string;
  readonly items: readonly ThreadItem[];
}

export interface ThreadItem {
  readonly message: ChatMessage;
  readonly mine: boolean;
  /** First of a run of messages from the same author: shows the name. */
  readonly first: boolean;
  /** Last of the run: shows the avatar and the time. */
  readonly last: boolean;
}

/** Messages grouped by day, with runs of consecutive messages from the same author. */
export function groupThread(messages: readonly ChatMessage[], me: ChatSide): DayGroup[] {
  const days: { day: string; items: ThreadItem[] }[] = [];
  messages.forEach((message, i) => {
    const day = message.inviato_il.slice(0, 10);
    if (days.at(-1)?.day !== day) days.push({ day, items: [] });
    const prev = messages[i - 1];
    const next = messages[i + 1];
    const same = (other?: ChatMessage) => !!other && other.autore === message.autore && other.inviato_il.slice(0, 10) === day;
    days.at(-1)!.items.push({ message, mine: message.lato === me, first: !same(prev), last: !same(next) });
  });
  return days;
}

/** "today" / "yesterday" or the date, for the separators of a thread. */
export function dayKind(day: string, today: string): 'today' | 'yesterday' | 'date' {
  if (day === today) return 'today';
  const d = new Date(`${today}T12:00:00`);
  d.setDate(d.getDate() - 1);
  return day === isoDay(d) ? 'yesterday' : 'date';
}

export function isoDay(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const timeOf = (iso: string) => iso.slice(11, 16);

/** Time for today's messages, otherwise day and month: the list column of the inbox. */
export function listStamp(iso: string, today: string): string {
  return iso.slice(0, 10) === today ? timeOf(iso) : `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

export function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '?') + (parts.length > 1 ? parts.at(-1)![0] : '')).toUpperCase();
}

/** Text to send, or null when there is nothing to send. */
export function cleanDraft(text: string): string | null {
  const value = text.trim();
  return value && value.length <= MAX_LENGTH ? value : null;
}
