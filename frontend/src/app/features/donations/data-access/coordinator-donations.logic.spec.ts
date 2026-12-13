import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { activeLang } from '../../../core/i18n';
import { emptyActivity } from '../../coordinator/data-access/points.logic';
import type { CoordinatorOffer, PickupPoint } from './coordinator-donations.model';
import { categoryLabel, daysLeft, rankPoints, refusalText, stageOf, storageLabel, summary } from './coordinator-donations.logic';

const offer = (over: Partial<CoordinatorOffer>): CoordinatorOffer => ({
  id_donazione: 1,
  id_donatore: 1,
  nome_donatore: 'Test',
  id_punto: null,
  id_punto_destinazione: null,
  categoria: 'Pasta e Cereali',
  deperibilita: 'Lunga Conservazione',
  descrizione_prodotto: 'Pasta',
  quantita_kg: 40,
  data_ricezione: '2026-12-01',
  data_scadenza: '2027-01-01',
  stato: 'IN_ATTESA',
  ...over,
});
const point = (id: number, free: number, missing = 0): PickupPoint => ({
  id_punto: id,
  nome: 'P' + id,
  quartiere: '',
  capacita_max_kg: 1000,
  famiglie_assistite: 0,
  stock_kg: 0,
  in_arrivo_kg: 0,
  capacita_libera_kg: free,
  giacenze: missing
    ? [{ categoria: 'Pasta e Cereali', disponibile_kg: 0, soglia_minima_kg: missing, mancante_kg: missing, in_scadenza_48h_kg: 0, stato_scorte: 'CARENZA' }]
    : [],
  ...emptyActivity,
});

describe('coordinator donations logic', () => {
  it('derives the workflow stage', () => {
    expect(stageOf(offer({}))).toBe('review');
    expect(stageOf(offer({ stato: 'ACCETTATA' }))).toBe('assign');
    expect(stageOf(offer({ stato: 'ACCETTATA', id_punto_destinazione: 2 }))).toBe('planned');
    expect(stageOf(offer({ stato: 'DISTRIBUITA', id_punto_destinazione: 2 }))).toBe('stored');
    expect(stageOf(offer({ stato: 'SCADUTA' }))).toBe('expired');
    expect(stageOf(offer({ stato: 'RIFIUTATA' }))).toBe('refused');
  });

  it('explains a refusal with its optional note', () => {
    expect(refusalText({ motivo_rifiuto: 'capacite', nota_rifiuto: '' })).toBe('Pas de place dans nos points');
    expect(refusalText({ motivo_rifiuto: 'autre', nota_rifiuto: 'Doublon' })).toBe('Autre raison — Doublon');
  });

  it('summarises work to do and urgent expiries', () => {
    const s = summary(
      [
        offer({ data_scadenza: '2026-12-09' }),
        offer({ stato: 'ACCETTATA', quantita_kg: 12.5 }),
        offer({ stato: 'ACCETTATA', id_punto_destinazione: 1, quantita_kg: 10 }),
        offer({ stato: 'SCADUTA', data_scadenza: '2026-12-01' }),
      ],
      '2026-12-08',
    );
    expect(s).toEqual({ review: 1, assign: 1, awaitingKg: 22.5, expiring: 1 });
    expect(daysLeft(offer({ data_scadenza: null }), '2026-12-08')).toBeNull();
  });

  it('recommends the point with room and the largest shortfall', () => {
    const ranked = rankPoints(offer({ stato: 'ACCETTATA' }), [point(1, 30, 90), point(2, 200, 20), point(3, 500)]);
    expect(ranked.map((r) => [r.point.id_punto, r.fits, r.recommended])).toEqual([
      [2, true, true],
      [3, true, false],
      [1, false, false],
    ]);
  });

  it('keeps the current point unless another one needs the category more', () => {
    const assigned = offer({ stato: 'ACCETTATA', id_punto_destinazione: 3 });
    expect(rankPoints(assigned, [point(2, 900), point(3, 100)]).some((r) => r.recommended)).toBe(false);
    expect(rankPoints(assigned, [point(2, 900, 60), point(3, 100)]).find((r) => r.recommended)?.point.id_punto).toBe(2);
  });
});

describe('labels', () => {
  it('translates stored Italian values and keeps unknown ones', () => {
    expect(categoryLabel('Frutta e Verdura')).toBe('Fruits et légumes');
    expect(storageLabel('Alta (Fresco)')).toBe('Produit frais');
    expect(storageLabel('Autre')).toBe('Autre');
  });
});

// Assertions written in French; the platform's main language is Italian.
beforeEach(() => activeLang.set('fr'));
afterEach(() => activeLang.set('it'));
