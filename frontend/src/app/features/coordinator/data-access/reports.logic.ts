import { categoryLabel } from '../../donations/data-access/coordinator-donations.logic';
import type { ImpactReport } from './reports.model';

export const PERIODS = [
  { label: '7 jours', days: 7 },
  { label: '30 jours', days: 30 },
  { label: '90 jours', days: 90 },
  { label: '12 mois', days: 365 },
] as const;

const DAY = 86_400_000;
/** First and last day of a period of `days` days ending on `today` (both ISO dates). */
export function range(today: string, days: number) {
  const from = new Date(Date.parse(today + 'T12:00:00Z') - (days - 1) * DAY).toISOString().slice(0, 10);
  return { from, to: today };
}

/** Change against the previous period of the same length; null when there is nothing to compare with. */
export function delta(current: number, previous: number): { pct: number; up: boolean } | null {
  if (!previous) return null;
  const pct = Math.round(((current - previous) / previous) * 100);
  return { pct: Math.abs(pct), up: pct >= 0 };
}

/** A round axis maximum just above `max`: 1, 2 or 5 × 10^n. */
export function niceMax(max: number) {
  if (max <= 0) return 10;
  const step = 10 ** Math.floor(Math.log10(max));
  return ([1, 2, 5, 10].map((m) => m * step).find((v) => v >= max) ?? 10 * step);
}

/** Share of distributed kg over collected kg, capped at 100 %. */
export const redistribution = (collected: number, given: number) =>
  collected > 0 ? Math.min(100, Math.round((given / collected) * 100)) : 0;

const cell = (v: string | number) => (typeof v === 'number' ? String(v).replace('.', ',') : `"${v.replace(/"/g, '""')}"`);

/** Semicolon-separated values with decimal commas, as French spreadsheets expect. */
export function toCsv(r: ImpactReport) {
  const k = r.kpi_impatto;
  const lines: (string | number)[][] = [
    ['Rapport Buby Solidale', `${r.periodo.dal} → ${r.periodo.al}`],
    [],
    ['Indicateur', 'Valeur'],
    ['Kg collectés', k.kg_recuperati_totali],
    ['Kg distribués', k.kg_distribuiti],
    ['Repas équivalents', k.pasti_equivalenti_distribuiti],
    ['Foyers aidés', k.famiglie_beneficiarie_attive],
    ['Heures de bénévolat validées', k.ore_volontariato_completate],
    ['CO2e évité (kg)', k.co2_evitata_kg],
    ['Donateurs actifs', k.donatori_attivi],
    [],
    ['Point de retrait', 'Kg collectés', 'Kg distribués', 'Repas', 'Foyers', 'Heures'],
    ...r.per_punto.map((p) => [p.nome, p.kg_recuperati, p.kg_distribuiti, p.pasti, p.famiglie, p.ore]),
    [],
    ['Catégorie', 'Kg collectés', 'Kg distribués'],
    ...r.per_categoria.map((c) => [categoryLabel(c.categoria), c.kg_recuperati, c.kg_distribuiti]),
    [],
    ['Semaine du', 'Kg collectés', 'Kg distribués'],
    ...r.andamento.map((w) => [w.settimana, w.kg_recuperati, w.kg_distribuiti]),
  ];
  return lines.map((l) => l.map(cell).join(';')).join('\r\n');
}
