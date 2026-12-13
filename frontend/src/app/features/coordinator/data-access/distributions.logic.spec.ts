import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { activeLang } from '../../../core/i18n';
import type { CoordinatorOffer, PickupPoint } from '../../donations/data-access/coordinator-donations.model';
import type { DistributionRow } from './distributions.model';
import { arrivals, householdLabel, lineProblems, meals, totals, visits } from './distributions.logic';
import { emptyActivity } from './points.logic';

const row = (id: number, household: number, date: string, kg: number, categoria = 'Pasta e Cereali'): DistributionRow => ({
  id_distribuzione: id, id_punto: 1, nome_punto: 'Torino Centro', id_beneficiario_anonimo: household, fascia_eta: '31-45',
  componenti_nucleo: 4, quartiere_residenza: null, categoria, data_distribuzione: date, kg_distribuiti: kg, pasti_equivalenti: meals(kg),
});
const offer = (id: number, stato: CoordinatorOffer['stato'], destination: number | null): CoordinatorOffer => ({
  id_donazione: id, id_donatore: 1, nome_donatore: null, id_punto: destination, id_punto_destinazione: destination,
  categoria: 'Pasta e Cereali', deperibilita: 'Lunga Conservazione', descrizione_prodotto: null, quantita_kg: 10,
  data_ricezione: '2026-12-01', data_scadenza: null, stato,
});
const point = {
  id_punto: 1, nome: 'Torino Centro', quartiere: 'Centro', capacita_max_kg: 500, famiglie_assistite: 0, stock_kg: 30,
  in_arrivo_kg: 0, capacita_libera_kg: 470, ...emptyActivity,
  giacenze: [{ categoria: 'Pasta e Cereali', disponibile_kg: 30, soglia_minima_kg: 50, mancante_kg: 20, in_scadenza_48h_kg: 0, stato_scorte: 'CARENZA' }],
} as PickupPoint;

describe('distributions logic', () => {
  it('groups lines into household visits, newest first', () => {
    const v = visits([row(1, 7, '2026-12-01', 5), row(2, 7, '2026-12-01', 2.5, 'Frutta e Verdura'), row(3, 8, '2026-12-03', 4)]);
    expect(v.map((x) => [x.household, x.kg, x.meals, x.lines.length])).toEqual([[8, 4, 8, 1], [7, 7.5, 15, 2]]);
  });

  it('counts kg, meals, households and donations waiting to be received', () => {
    const t = totals([row(1, 7, '2026-12-01', 5), row(2, 7, '2026-12-02', 3)],
      [offer(1, 'ACCETTATA', 1), offer(2, 'ACCETTATA', null), offer(3, 'IN_ATTESA', null), offer(4, 'RITIRATA_STOCCATA', 1)]);
    expect(t).toEqual({ kg: 8, meals: 16, households: 1, arrivals: 1, arrivalsKg: 10 });
    expect(arrivals([offer(1, 'ACCETTATA', 1)]).length).toBe(1);
  });

  it('flags missing, duplicate and over-stock lines', () => {
    expect(lineProblems([
      { categoria: null, kg: 1 },
      { categoria: 'Pasta e Cereali', kg: 31 },
      { categoria: 'Pasta e Cereali', kg: 1 },
      { categoria: 'Frutta e Verdura', kg: 0 },
    ], point)).toEqual(['Choisissez une catégorie.', 'Seulement 30 kg en stock.', 'Catégorie déjà ajoutée.', 'Indiquez une quantité.']);
    expect(lineProblems([{ categoria: 'Pasta e Cereali', kg: 30 }], point)).toEqual(['']);
  });

  it('labels anonymous households without personal data', () => {
    expect(householdLabel({ id_beneficiario_anonimo: 12, componenti_nucleo: 3, fascia_eta: null })).toBe('Foyer nº 12 · 3 pers.');
  });
});

// Assertions written in French; the platform's main language is Italian.
beforeEach(() => activeLang.set('fr'));
afterEach(() => activeLang.set('it'));
