import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { activeLang } from '../../../core/i18n';
import type { ThresholdSetting } from './settings.model';
import { capacityFloor, changedThresholds, passwordProblems, passwordScore, pointProblems, thresholdState } from './settings.logic';

const row = (categoria: string, soglia: number): ThresholdSetting => ({ categoria, soglia_minima_kg: soglia, disponibile_kg: 30, configurata: true });

describe('settings logic', () => {
  it('keeps capacity above stock and kg on the way, and names unique', () => {
    expect(capacityFloor({ stock_kg: 75, in_arrivo_kg: 10.04 })).toBe(85);
    expect(pointProblems({ nome: ' torino  nord ', quartiere: 'B', capacita_max_kg: 80 }, 85, ['Torino Nord'])).toEqual({
      nome: 'Un point porte déjà ce nom.', quartiere: 'Deux caractères au moins.', capacita_max_kg: 'Au moins 85 kg : stock et dons en route.' });
    expect(Object.values(pointProblems({ nome: 'Aurora', quartiere: 'Aurora', capacita_max_kg: 300 }, 0, ['Torino Nord'])).join('')).toBe('');
  });

  it('previews threshold states and sends only changed rows', () => {
    expect([thresholdState(30, 50), thresholdState(30, 30), thresholdState(30, null)]).toEqual(['short', 'ok', 'unset']);
    expect(changedThresholds([row('Pasta e Cereali', 80), row('Frutta e Verdura', 20), row('Prodotti da Forno', 50)],
      { 'Pasta e Cereali': 25, 'Frutta e Verdura': 20, 'Prodotti da Forno': null }))
      .toEqual([{ categoria: 'Pasta e Cereali', soglia_minima_kg: 25 }]);
  });

  it('checks the password change form', () => {
    expect(passwordProblems('', 'short', 'other')).toEqual({
      current: 'Saisissez votre mot de passe actuel.', next: '12 caractères au moins.', confirm: 'Les deux mots de passe ne correspondent pas.' });
    expect(Object.values(passwordProblems('old one', 'A much longer phrase', 'A much longer phrase')).join('')).toBe('');
    expect([passwordScore(''), passwordScore('abcdefgh'), passwordScore('abcdefghijkl'), passwordScore('Abcdefghijkl-2026!')]).toEqual([0, 1, 2, 4]);
  });
});

// Assertions written in French; the platform's main language is Italian.
beforeEach(() => activeLang.set('fr'));
afterEach(() => activeLang.set('it'));
