import { locale } from '../../../core/i18n';
import { tDonor } from '../donor.i18n';
import type { Offer } from './dashboard.service';

/**
 * Conversion factors for the estimated figures on the donor impact page.
 * Keep them here so the methodology is documented in one place.
 */
export const IMPACT_FACTORS = {
  /** FAO (2013): about 3.3 Gt CO2e for about 1.3 Gt of food wasted each year, so ≈ 2.5 kg CO2e per kg. */
  co2PerKg: 2.5,
  /** From the project's data quality report: 4,929 meals for 2,467 kg distributed, so ≈ 2 meals per kg. */
  mealsPerKg: 2,
} as const;

/** Statuses in which the food has been collected, so it no longer risks being wasted at the donor. */
const RESCUED = ['RITIRATA_STOCCATA', 'DISTRIBUITA'];

const CATEGORY_LABELS: Record<string, string> = {
  get 'Prodotti da Forno'() { return tDonor('cat.bakery'); },
  get 'Latticini e Formaggi'() { return tDonor('cat.dairy'); },
  get 'Frutta e Verdura'() { return tDonor('cat.fruit'); },
  get 'Scatolame e Legumi'() { return tDonor('cat.tins'); },
  get 'Pasta e Cereali'() { return tDonor('cat.pasta'); },
  get 'Beni Prima Necessità (Igiene)'() { return tDonor('cat.hygiene'); },
  get 'Prodotti Infanzia'() { return tDonor('cat.baby'); },
};
const COLORS = ['#00573e', '#ffca08', '#a9d58b', '#3fae49', '#d9ecc9'];

/** Donor tiers, from first donation to long-term support. `months` counts distinct active months. */
export const BADGES = [
  { get title() { return tDonor('bd.t1'); }, get text() { return tDonor('bd.x1'); }, donations: 1, months: 1 },
  { get title() { return tDonor('bd.t2'); }, get text() { return tDonor('bd.x2'); }, donations: 5, months: 2 },
  { get title() { return tDonor('bd.t3'); }, get text() { return tDonor('bd.x3'); }, donations: 10, months: 6 },
  { get title() { return tDonor('bd.t4'); }, get text() { return tDonor('bd.x4'); }, donations: 20, months: 12 },
] as const;

const round = (v: number, digits = 1) => Math.round(v * 10 ** digits) / 10 ** digits;
const kg = (rows: readonly Offer[]) => rows.reduce((sum, o) => sum + o.quantita_kg, 0);
const change = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);

/**
 * Computes the donor's impact for the last `months` calendar months (current month included),
 * compared with the same length of time just before it. Expired offers never count as donated food.
 */
export function donorImpact(rows: readonly Offer[], months: number, now = new Date()) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(now);
  const first = new Date(today.slice(0, 7) + '-01T12:00:00Z');
  const monthKey = (offset: number) =>
    new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + offset, 1)).toISOString().slice(0, 7);
  const valid = rows.filter((o) => o.stato !== 'SCADUTA' && o.stato !== 'RIFIUTATA');
  const between = (from: string, to: string) =>
    valid.filter((o) => o.data_ricezione.slice(0, 7) >= from && o.data_ricezione.slice(0, 7) < to);

  const period = between(monthKey(1 - months), monthKey(1));
  const previous = between(monthKey(1 - 2 * months), monthKey(1 - months));
  const rescued = period.filter((o) => RESCUED.includes(o.stato));
  const distributed = period.filter((o) => o.stato === 'DISTRIBUITA');
  const prevRescued = previous.filter((o) => RESCUED.includes(o.stato));
  const prevDistributed = previous.filter((o) => o.stato === 'DISTRIBUITA');

  const bars = Array.from({ length: months }, (_, i) => {
    const month = monthKey(i + 1 - months);
    return {
      month,
      label: new Intl.DateTimeFormat(locale(), { month: 'short', timeZone: 'UTC' }).format(
        new Date(month + '-01T12:00:00Z'),
      ),
      kg: round(kg(period.filter((o) => o.data_ricezione.startsWith(month)))),
    };
  });

  // Category split: the four largest categories, then everything else as "Autres".
  const total = kg(period);
  const byCategory = [...new Set(period.map((o) => o.categoria))]
    .map((c) => ({ label: CATEGORY_LABELS[c] ?? c, kg: kg(period.filter((o) => o.categoria === c)) }))
    .sort((a, b) => b.kg - a.kg);
  const groups = byCategory.length > 5
    ? [...byCategory.slice(0, 4), { label: tDonor('im.others'), kg: byCategory.slice(4).reduce((s, c) => s + c.kg, 0) }]
    : byCategory;
  let start = 0;
  const slices = groups.map((g, i) => {
    const share = total ? (g.kg / total) * 100 : 0;
    const segment = `${COLORS[i]} ${start}% ${start + share}%`;
    start += share;
    return { label: g.label, kg: round(g.kg), percent: Math.round(share), color: COLORS[i], segment };
  });

  // Badge: based on the whole history, not only the selected period.
  const activeMonths = new Set(valid.map((o) => o.data_ricezione.slice(0, 7))).size;
  const reached = BADGES.filter((b) => valid.length >= b.donations && activeMonths >= b.months);
  const next = BADGES[reached.length] ?? null;
  const progress = next
    ? Math.round(Math.min(valid.length / next.donations, activeMonths / next.months, 1) * 100)
    : 100;

  const rescuedKg = kg(rescued);
  const distributedKg = kg(distributed);
  return {
    totalKg: round(total),
    bars,
    maxKg: Math.max(1, ...bars.map((b) => b.kg)),
    slices,
    donut: total ? `conic-gradient(${slices.map((s) => s.segment).join(',')})` : '#e6ecdf',
    metrics: {
      donated: { value: round(total), change: change(total, kg(previous)) },
      distributed: { value: distributed.length, change: change(distributed.length, prevDistributed.length) },
      rescued: { value: round(rescuedKg), change: change(rescuedKg, kg(prevRescued)) },
      meals: { value: Math.round(distributedKg * IMPACT_FACTORS.mealsPerKg), change: change(distributedKg, kg(prevDistributed)) },
    },
    co2Kg: Math.round(rescuedKg * IMPACT_FACTORS.co2PerKg),
    points: new Set(rescued.map((o) => o.id_punto).filter((p) => p !== null)).size,
    badge: {
      current: reached.at(-1) ?? null,
      next,
      progress,
      donations: valid.length,
      activeMonths,
    },
  };
}

export type DonorImpact = ReturnType<typeof donorImpact>;
