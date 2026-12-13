import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { activeLang } from '../../../core/i18n';
import type { ImpactReport, ImpactTotals } from './reports.model';
import { delta, niceMax, range, redistribution, toCsv } from './reports.logic';

const totals = (kg: number): ImpactTotals => ({
  kg_recuperati_totali: kg, pasti_equivalenti_distribuiti: 30, famiglie_beneficiarie_attive: 1, ore_volontariato_completate: 2.5,
  kg_distribuiti: 15, co2_evitata_kg: 131, donatori_attivi: 1, donazioni_accettate: 2, distribuzioni: 1, volontari_attivi: 1,
});

describe('report logic', () => {
  it('computes periods ending today, across month and year ends', () => {
    expect(range('2026-12-09', 30)).toEqual({ from: '2026-11-10', to: '2026-12-09' });
    expect(range('2026-01-03', 7)).toEqual({ from: '2025-12-28', to: '2026-01-03' });
  });

  it('compares with the previous period only when it had data', () => {
    expect(delta(52.5, 7)).toEqual({ pct: 650, up: true });
    expect(delta(5, 10)).toEqual({ pct: 50, up: false });
    expect(delta(5, 0)).toBeNull();
  });

  it('rounds axes and redistribution shares', () => {
    expect([niceMax(0), niceMax(7), niceMax(52.5), niceMax(180), niceMax(1000)]).toEqual([10, 10, 100, 200, 1000]);
    expect([redistribution(52.5, 15), redistribution(0, 3), redistribution(10, 12)]).toEqual([29, 0, 100]);
  });

  it('exports a French CSV with escaped labels and decimal commas', () => {
    const csv = toCsv({
      periodo: { dal: '2026-11-10', al: '2026-12-09', giorni: 30 },
      kpi_impatto: totals(52.5), periodo_precedente: totals(7), alert_scorte: [],
      per_categoria: [{ categoria: 'Pasta e Cereali', kg_recuperati: 40, kg_distribuiti: 10 }],
      per_punto: [{ id_punto: 1, nome: 'Point "Nord"', kg_recuperati: 0, kg_distribuiti: 15, pasti: 30, famiglie: 1, ore: 2.5 }],
      andamento: [{ settimana: '2026-12-07', kg_recuperati: 52.5, kg_distribuiti: 15 }],
      fattori: { co2_per_kg: 2.5, pasti_per_kg: 2 },
    } as ImpactReport).split('\r\n');
    expect(csv).toContain('"Kg collectés";52,5');
    expect(csv).toContain('"Point ""Nord""";0;15;30;1;2,5');
    expect(csv).toContain('"Pâtes et céréales";40;10');
    expect(csv.at(-1)).toBe('"2026-12-07";52,5;15');
  });
});

// Assertions written in French; the platform's main language is Italian.
beforeEach(() => activeLang.set('fr'));
afterEach(() => activeLang.set('it'));
