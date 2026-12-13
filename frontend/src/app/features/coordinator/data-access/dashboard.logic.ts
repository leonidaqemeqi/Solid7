import { tCoordinator } from '../coordinator.i18n';
import type { ImpactReport, StockAlert } from './reports.model';
import { delta } from './reports.logic';

export const DASHBOARD_PERIODS = [
  { get label() { return tCoordinator('db.today'); }, days: 1 },
  { get label() { return tCoordinator('db.last7'); }, days: 7 },
  { get label() { return tCoordinator('db.last30'); }, days: 30 },
] as const;

export interface DashboardCard {
  readonly label: string;
  readonly image: string;
  readonly unit: string;
  readonly value: number;
  /** null when there is nothing to compare with (no previous activity, or a single point). */
  readonly trend: { pct: number; up: boolean } | null;
  readonly note: string;
}

/**
 * The four headline figures, for the whole network or one point.
 * The previous period only exists network-wide, so a point shows no trend.
 */
export function dashboardCards(r: ImpactReport, pointId: number | null): DashboardCard[] {
  const k = r.kpi_impatto;
  const prev = r.periodo_precedente;
  const p = pointId === null ? null : r.per_punto.find((x) => x.id_punto === pointId);
  const values =
    pointId === null
      ? [k.kg_recuperati_totali, k.pasti_equivalenti_distribuiti, k.famiglie_beneficiarie_attive, k.ore_volontariato_completate]
      : [p?.kg_recuperati ?? 0, p?.pasti ?? 0, p?.famiglie ?? 0, p?.ore ?? 0];
  const before = [prev.kg_recuperati_totali, prev.pasti_equivalenti_distribuiti, prev.famiglie_beneficiarie_attive, prev.ore_volontariato_completate];
  const base = [
    { label: tCoordinator('db.cardFood'), image: 'crate', unit: ' kg', note: tCoordinator('db.cardFoodNote') },
    { label: tCoordinator('db.cardMeals'), image: 'meals', unit: '', note: tCoordinator('db.cardMealsNote') },
    { label: tCoordinator('db.cardFamilies'), image: 'family', unit: '', note: tCoordinator('db.cardFamiliesNote') },
    { label: tCoordinator('db.cardHours'), image: 'hands', unit: ' h', note: tCoordinator('db.cardHoursNote') },
  ];
  return base.map((b, i) => ({ ...b, value: values[i], trend: pointId === null ? delta(values[i], before[i]) : null }));
}

/** Stock alerts for one point (or all), split into shortages and expiring stock. */
export function splitAlerts(alerts: readonly StockAlert[], pointId: number | null) {
  const mine = alerts.filter((a) => pointId === null || a.id_punto === pointId);
  return {
    low: mine.filter((a) => a.stato_scorte === 'CARENZA'),
    expiring: mine.filter((a) => a.stato_scorte === 'RISCHIO_SPRECO'),
  };
}
