import { describe, expect, it } from 'vitest';
import { dashboardCards, splitAlerts } from './dashboard.logic';
import type { ImpactReport, ImpactTotals, StockAlert } from './reports.model';

const totals = (kg: number, meals: number, families: number, hours: number): ImpactTotals => ({
  kg_recuperati_totali: kg, pasti_equivalenti_distribuiti: meals, famiglie_beneficiarie_attive: families,
  ore_volontariato_completate: hours, kg_distribuiti: 0, co2_evitata_kg: 0, donatori_attivi: 0,
  donazioni_accettate: 0, distribuzioni: 0, volontari_attivi: 0,
});
const report = {
  kpi_impatto: totals(120, 40, 6, 9),
  periodo_precedente: totals(100, 0, 6, 12),
  per_punto: [{ id_punto: 2, nome: 'Nord', kg_recuperati: 30, kg_distribuiti: 5, pasti: 10, famiglie: 2, ore: 3 }],
} as unknown as ImpactReport;

describe('dashboardCards', () => {
  it('shows network totals with the change against the previous period', () => {
    const c = dashboardCards(report, null);
    expect(c.map((x) => x.value)).toEqual([120, 40, 6, 9]);
    expect(c[0].trend).toEqual({ pct: 20, up: true });
    expect(c[1].trend).toBeNull(); // nothing before
    expect(c[2].trend).toEqual({ pct: 0, up: true });
    expect(c[3].trend).toEqual({ pct: 25, up: false });
  });

  it('shows one point without a trend, and zeros for an unknown point', () => {
    expect(dashboardCards(report, 2).map((x) => [x.value, x.trend])).toEqual([[30, null], [10, null], [2, null], [3, null]]);
    expect(dashboardCards(report, 9).map((x) => x.value)).toEqual([0, 0, 0, 0]);
  });
});

describe('splitAlerts', () => {
  const a = (id_punto: number, stato_scorte: StockAlert['stato_scorte']) => ({ id_punto, stato_scorte }) as StockAlert;
  it('splits shortages from expiring stock and filters by point', () => {
    const all = [a(1, 'CARENZA'), a(2, 'RISCHIO_SPRECO'), a(2, 'CARENZA')];
    expect(splitAlerts(all, null)).toEqual({ low: [all[0], all[2]], expiring: [all[1]] });
    expect(splitAlerts(all, 2)).toEqual({ low: [all[2]], expiring: [all[1]] });
  });
});
