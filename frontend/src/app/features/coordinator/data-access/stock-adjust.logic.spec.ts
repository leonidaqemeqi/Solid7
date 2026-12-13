import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { activeLang } from '../../../core/i18n';
import { adjustProblem, deltaLabel, reasonsFor, stockAfter } from './stock-adjust.logic';

describe('stock corrections', () => {
  it('offers causes for a write-off and inventory for a count', () => {
    expect(reasonsFor('sortie').map((r) => r.value)).toEqual(['avarie', 'perime', 'perte', 'autre']);
    expect(reasonsFor('inventaire').map((r) => r.value)).toEqual(['inventaire', 'autre']);
  });

  it('previews the new stock', () => {
    expect(stockAfter(20, 'sortie', 5)).toBe(15);
    expect(stockAfter(20, 'sortie', 25)).toBeNull();
    expect(stockAfter(20, 'sortie', 0)).toBeNull();
    expect(stockAfter(20, 'inventaire', 18.5)).toBe(18.5);
    expect(stockAfter(20, 'inventaire', null)).toBeNull();
  });

  it('explains what is missing before sending', () => {
    expect(adjustProblem(20, 'sortie', null, null, '')).toBe('Indiquez la quantité à retirer.');
    expect(adjustProblem(20, 'sortie', 25, 'perte', '')).toBe('Il n’y a que 20 kg en stock.');
    expect(adjustProblem(20, 'inventaire', 20, 'inventaire', '')).toBe('Le stock est déjà à cette quantité.');
    expect(adjustProblem(20, 'sortie', 5, null, '')).toBe('Choisissez une raison.');
    expect(adjustProblem(20, 'sortie', 5, 'autre', ' ')).toBe('Précisez la raison.');
    expect(adjustProblem(20, 'sortie', 5, 'avarie', '')).toBe('');
  });

  it('signs the change', () => {
    expect(deltaLabel(3)).toBe('+3 kg');
    expect(deltaLabel(-5.25)).toBe('−5,3 kg');
  });
});

// Assertions written in French; the platform's main language is Italian.
beforeEach(() => activeLang.set('fr'));
afterEach(() => activeLang.set('it'));
