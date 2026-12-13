import { tCoordinator } from '../coordinator.i18n';
import type { PickupPoint, StockLine } from '../../donations/data-access/coordinator-donations.model';

export type LineStatus = 'short' | 'risk' | 'ok';

/** Same rule as the data team's cleaning report: at risk of waste from 20 % of the stock expiring within 48 h. */
export const RISK_SHARE = 0.2;

export const STATUS: Record<LineStatus, { label: string; severity: 'danger' | 'warn' | 'success' }> = {
  short: { get label() { return tCoordinator('sk.short'); }, severity: 'danger' },
  risk: { get label() { return tCoordinator('sk.risk'); }, severity: 'warn' },
  ok: { get label() { return tCoordinator('sk.ok'); }, severity: 'success' },
};

export function lineStatus(l: StockLine): LineStatus {
  if (l.disponibile_kg < l.soglia_minima_kg) return 'short';
  if (l.in_scadenza_48h_kg > 0 && l.in_scadenza_48h_kg >= l.disponibile_kg * RISK_SHARE) return 'risk';
  return 'ok';
}

/** Stock as a percentage of the minimum threshold (100 % = exactly at the threshold). */
export const coverage = (l: StockLine) =>
  l.soglia_minima_kg > 0 ? Math.round((l.disponibile_kg / l.soglia_minima_kg) * 100) : 100;

export const alerts = (p: PickupPoint) => p.giacenze.filter((l) => lineStatus(l) !== 'ok').length;

const round = (v: number) => Math.round(v * 10) / 10;

export function totals(points: readonly PickupPoint[]) {
  const lines = points.flatMap((p) => p.giacenze);
  const capacity = points.reduce((s, p) => s + p.capacita_max_kg, 0);
  const used = points.reduce((s, p) => s + p.stock_kg + p.in_arrivo_kg, 0);
  return {
    stockKg: round(points.reduce((s, p) => s + p.stock_kg, 0)),
    shortages: lines.filter((l) => lineStatus(l) === 'short').length,
    expiringKg: round(lines.reduce((s, l) => s + l.in_scadenza_48h_kg, 0)),
    usedPct: capacity ? Math.round((used / capacity) * 100) : 0,
  };
}

export interface PointLine {
  readonly point: PickupPoint;
  readonly line: StockLine;
}

/** Stock lines with kg expiring within 48 h, largest first: what to hand out first. */
export const expiring = (points: readonly PickupPoint[]): PointLine[] =>
  points
    .flatMap((point) => point.giacenze.filter((l) => l.in_scadenza_48h_kg > 0).map((line) => ({ point, line })))
    .sort((a, b) => b.line.in_scadenza_48h_kg - a.line.in_scadenza_48h_kg);

/** Lines below their threshold, lowest coverage first. */
export const shortages = (points: readonly PickupPoint[], limit = 5): PointLine[] =>
  points
    .flatMap((point) => point.giacenze.filter((l) => lineStatus(l) === 'short').map((line) => ({ point, line })))
    .sort((a, b) => coverage(a.line) - coverage(b.line))
    .slice(0, limit);
