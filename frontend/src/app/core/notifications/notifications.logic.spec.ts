import { describe, expect, it } from 'vitest';
import { afterEach, beforeEach } from 'vitest';
import { activeLang } from '../i18n';
import { badge, timeAgo, tone } from './notifications.logic';

describe('badge', () => {
  it('hides zero and caps large counts', () => {
    expect([badge(0), badge(-1), badge(7), badge(99), badge(100)]).toEqual(['', '', '7', '99', '99+']);
  });
});

describe('timeAgo', () => {
  beforeEach(() => activeLang.set('fr'));
  afterEach(() => activeLang.set('it'));

  it('speaks Italian by default', () => {
    activeLang.set('it');
    const now = new Date('2026-12-09T12:00:00Z');
    expect(timeAgo('2026-12-09 11:35:00', now)).toBe('25 min fa');
    expect(timeAgo('2026-12-08 08:00:00', now)).toBe('ieri');
  });

  const now = new Date('2026-12-09T12:00:00Z');
  it('reads SQLite UTC timestamps', () => {
    expect(timeAgo('2026-12-09 11:59:40', now)).toBe('à l’instant');
    expect(timeAgo('2026-12-09 11:35:00', now)).toBe('il y a 25 min');
    expect(timeAgo('2026-12-09 09:00:00', now)).toBe('il y a 3 h');
    expect(timeAgo('2026-12-08 08:00:00', now)).toBe('hier');
    expect(timeAgo('2026-12-05 12:00:00', now)).toBe('il y a 4 j');
    expect(timeAgo('2026-11-20 12:00:00', now)).toMatch(/20 nov/);
  });
});

describe('tone', () => {
  it('groups kinds by meaning', () => {
    expect(tone('stock.carenza')).toBe('alert');
    expect(tone('donation.collected')).toBe('good');
    expect(tone('shift.dropped')).toBe('warn');
    expect(tone('donation.offered')).toBe('info');
  });
});
