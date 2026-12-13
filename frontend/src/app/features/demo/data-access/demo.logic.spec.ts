import { describe, expect, it } from 'vitest';
import { demoCards, demoCardsText } from './demo.logic';

describe('demoCards', () => {
  it('keeps the three roles in order and attaches the available accounts', () => {
    const cards = demoCards([{ role: 'volunteer', label: 'Bénévole', name: 'Noé', photo: null }]);
    expect(cards.map((c) => c.role)).toEqual(['donor', 'volunteer', 'coordinator']);
    expect(cards[1].account?.name).toBe('Noé');
    expect(cards[0].account).toBeNull();
    expect(demoCardsText().every((c) => c.points.length === 3)).toBe(true);
  });
});
