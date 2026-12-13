import { describe, expect, it } from 'vitest';
import type { ChatMessage } from './chat.model';
import { cleanDraft, dayKind, groupThread, initials, listStamp, mergeMessages, MAX_LENGTH } from './chat.logic';

const msg = (id: number, lato: ChatMessage['lato'], autore: number, inviato_il: string): ChatMessage =>
  ({ id, lato, autore, autore_nome: null, testo: `m${id}`, inviato_il, dati_oscurati: {} });

describe('chat logic', () => {
  it('merges polled messages without duplicates, oldest first', () => {
    const a = [msg(1, 'UTENTE', 5, '2026-12-11T09:00:00'), msg(2, 'UTENTE', 5, '2026-12-11T09:01:00')];
    expect(mergeMessages(a, [msg(3, 'COORDINAMENTO', 9, '2026-12-11T09:02:00'), a[1]]).map((m) => m.id)).toEqual([1, 2, 3]);
  });

  it('groups by day and marks runs of the same author', () => {
    const days = groupThread([
      msg(1, 'UTENTE', 5, '2026-12-10T18:00:00'),
      msg(2, 'UTENTE', 5, '2026-12-11T09:00:00'),
      msg(3, 'UTENTE', 5, '2026-12-11T09:01:00'),
      msg(4, 'COORDINAMENTO', 9, '2026-12-11T09:05:00'),
    ], 'UTENTE');
    expect(days.map((d) => d.day)).toEqual(['2026-12-10', '2026-12-11']);
    expect(days[1].items.map((i) => [i.mine, i.first, i.last])).toEqual([[true, true, false], [true, false, true], [false, true, true]]);
  });

  it('labels days and list stamps', () => {
    expect(dayKind('2026-12-11', '2026-12-11')).toBe('today');
    expect(dayKind('2026-12-10', '2026-12-11')).toBe('yesterday');
    expect(dayKind('2026-03-01', '2026-12-11')).toBe('date');
    expect(dayKind('2026-02-28', '2026-03-01')).toBe('yesterday');
    expect(listStamp('2026-12-11T14:05:00', '2026-12-11')).toBe('14:05');
    expect(listStamp('2026-12-09T14:05:00', '2026-12-11')).toBe('09/12');
  });

  it('builds initials and refuses empty or too long drafts', () => {
    expect(initials('Forno della Mole')).toBe('FM');
    expect(initials(null)).toBe('?');
    expect(cleanDraft('  ciao ')).toBe('ciao');
    expect(cleanDraft('   ')).toBeNull();
    expect(cleanDraft('x'.repeat(MAX_LENGTH + 1))).toBeNull();
  });
});
