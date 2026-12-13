import { tCoordinator } from '../coordinator.i18n';
import type { CoordinatorOffer, PickupPoint } from '../../donations/data-access/coordinator-donations.model';
import { stageOf } from '../../donations/data-access/coordinator-donations.logic';
import type { DistributionRow, Household } from './distributions.model';

/** Contract §5.2: 2 equivalent meals per kg, for every category, until the client validates another rule. */
export const MEALS_PER_KG = 2;
export const meals = (kg: number) => Math.round(kg * MEALS_PER_KG);

/** One household served at one point on one day, with every category it received. */
export interface Visit {
  readonly key: string;
  readonly date: string;
  readonly point: string;
  readonly household: number;
  readonly size: number | null;
  readonly age: string | null;
  readonly lines: readonly DistributionRow[];
  readonly kg: number;
  readonly meals: number;
}

export function visits(rows: readonly DistributionRow[]): Visit[] {
  const groups = new Map<string, DistributionRow[]>();
  for (const r of rows) {
    const key = `${r.data_distribuzione}|${r.id_punto}|${r.id_beneficiario_anonimo}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups].map(([key, lines]) => ({
    key,
    date: lines[0].data_distribuzione,
    point: lines[0].nome_punto,
    household: lines[0].id_beneficiario_anonimo,
    size: lines[0].componenti_nucleo,
    age: lines[0].fascia_eta,
    lines,
    kg: round(lines.reduce((s, l) => s + l.kg_distribuiti, 0)),
    meals: lines.reduce((s, l) => s + l.pasti_equivalenti, 0),
  })).sort((a, b) => b.date.localeCompare(a.date) || b.lines[0].id_distribuzione - a.lines[0].id_distribuzione);
}

/** Accepted donations assigned to a point and not yet received there. */
export const arrivals = (offers: readonly CoordinatorOffer[]) => offers.filter((o) => stageOf(o) === 'planned');

export function totals(rows: readonly DistributionRow[], offers: readonly CoordinatorOffer[]) {
  const waiting = arrivals(offers);
  return {
    kg: round(rows.reduce((s, r) => s + r.kg_distribuiti, 0)),
    meals: rows.reduce((s, r) => s + r.pasti_equivalenti, 0),
    households: new Set(rows.map((r) => r.id_beneficiario_anonimo)).size,
    arrivals: waiting.length,
    arrivalsKg: round(waiting.reduce((s, o) => s + o.quantita_kg, 0)),
  };
}

/** Kg of a category available at a point (0 when the point has none). */
export const available = (point: PickupPoint | undefined, category: string) =>
  point?.giacenze.find((g) => g.categoria === category)?.disponibile_kg ?? 0;

export interface LineDraft {
  readonly categoria: string | null;
  readonly kg: number | null;
}

/** The message to show under each line, or '' when the line can be sent. */
export function lineProblems(lines: readonly LineDraft[], point: PickupPoint | undefined): string[] {
  return lines.map((l, i) => {
    if (!l.categoria) return tCoordinator('df.chooseCategory');
    if (lines.findIndex((o) => o.categoria === l.categoria) !== i) return tCoordinator('df.duplicate');
    if (!l.kg || l.kg <= 0) return tCoordinator('df.enterQty');
    const max = available(point, l.categoria);
    return l.kg > max + 1e-9 ? tCoordinator('df.onlyStock', { kg: round(max) }) : '';
  });
}

export const householdLabel = (h: Pick<Household, 'id_beneficiario_anonimo' | 'componenti_nucleo' | 'fascia_eta'>) =>
  [tCoordinator('ds.householdNo', { n: h.id_beneficiario_anonimo }), h.componenti_nucleo ? tCoordinator('ds.persons', { n: h.componenti_nucleo }) : '', h.fascia_eta ?? '']
    .filter(Boolean).join(' · ');

const round = (v: number) => Math.round(v * 1000) / 1000;
