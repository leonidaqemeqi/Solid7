import { tCoordinator } from '../coordinator.i18n';
import type { CoordinatorOffer, PickupPoint } from '../../donations/data-access/coordinator-donations.model';
import { categoryLabel } from '../../donations/data-access/coordinator-donations.logic';

export type PointStatus = 'full' | 'almost' | 'ok';
export type PointSort = 'free' | 'shortage' | 'name';

/** From this share of capacity (stock + incoming donations) a point is shown as almost full. */
export const ALMOST_FULL = 0.85;

export const POINT_STATUS: Record<PointStatus, { label: string; severity: 'danger' | 'warn' | 'success' }> = {
  full: { get label() { return tCoordinator('pt.full'); }, severity: 'danger' },
  almost: { get label() { return tCoordinator('pt.almost'); }, severity: 'warn' },
  ok: { get label() { return tCoordinator('pt.ok'); }, severity: 'success' },
};

/** Activity fields of a point with nothing planned or recorded (used by tests and as a safe default). */
export const emptyActivity = {
  turni_7g: [],
  turni_7g_coperti: 0,
  turni_7g_scoperti: 0,
  distribuito_30g_kg: 0,
  beneficiari_30g: 0,
  pasti_30g: 0,
  referenti: [],
  equipe: [],
} as const;

/** Share of the capacity taken by stock and by donations already assigned to the point. */
export const usedShare = (p: PickupPoint) =>
  p.capacita_max_kg > 0 ? (p.stock_kg + p.in_arrivo_kg) / p.capacita_max_kg : 1;

export function pointStatus(p: PickupPoint): PointStatus {
  const used = usedShare(p);
  if (used >= 1 || p.capacita_libera_kg <= 0) return 'full';
  return used >= ALMOST_FULL ? 'almost' : 'ok';
}

/** Width of the two capacity bar segments, in percent, capped at 100 together. */
export function capacityBar(p: PickupPoint) {
  if (p.capacita_max_kg <= 0) return { stock: 0, incoming: 0 };
  const stock = Math.min(100, (p.stock_kg / p.capacita_max_kg) * 100);
  return { stock, incoming: Math.min(100 - stock, (p.in_arrivo_kg / p.capacita_max_kg) * 100) };
}

/** Categories below their minimum threshold, largest shortfall first, with French labels. */
export const shortages = (p: PickupPoint) =>
  p.giacenze
    .filter((l) => l.mancante_kg > 0)
    .sort((a, b) => b.mancante_kg - a.mancante_kg)
    .map((l) => ({ label: categoryLabel(l.categoria), kg: l.mancante_kg }));

const shortfall = (p: PickupPoint) => p.giacenze.reduce((s, l) => s + l.mancante_kg, 0);

/** Accepted donations assigned to the point and not yet collected. */
export const incomingOffers = (offers: readonly CoordinatorOffer[], pointId: number) =>
  offers.filter((o) => o.stato === 'ACCETTATA' && o.id_punto_destinazione === pointId);

const round = (v: number) => Math.round(v * 10) / 10;

export function overview(points: readonly PickupPoint[], offers: readonly CoordinatorOffer[]) {
  const ids = new Set(points.map((p) => p.id_punto));
  return {
    points: points.length,
    freeKg: round(points.reduce((s, p) => s + p.capacita_libera_kg, 0)),
    incomingKg: round(points.reduce((s, p) => s + p.in_arrivo_kg, 0)),
    incomingOffers: offers.filter((o) => o.stato === 'ACCETTATA' && o.id_punto_destinazione !== null && ids.has(o.id_punto_destinazione)).length,
    openShifts: points.reduce((s, p) => s + p.turni_7g_scoperti, 0),
  };
}

export const districts = (points: readonly PickupPoint[]) =>
  [...new Set(points.map((p) => p.quartiere))].sort((a, b) => a.localeCompare(b, 'fr'));

const normalize = (v: string) => v.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr');

export function filterPoints(points: readonly PickupPoint[], query: string, district: string, sort: PointSort) {
  const q = normalize(query.trim());
  const rows = points.filter(
    (p) => (!district || p.quartiere === district) && (!q || normalize(`${p.nome} ${p.quartiere}`).includes(q)),
  );
  const byName = (a: PickupPoint, b: PickupPoint) => a.nome.localeCompare(b.nome, 'fr');
  const order: Record<PointSort, (a: PickupPoint, b: PickupPoint) => number> = {
    free: (a, b) => b.capacita_libera_kg - a.capacita_libera_kg || byName(a, b),
    shortage: (a, b) => shortfall(b) - shortfall(a) || byName(a, b),
    name: byName,
  };
  return [...rows].sort(order[sort]);
}

const PHOTOS: readonly [RegExp, string][] = [
  [/lingotto/i, 'images/points/pole-lingotto.webp'],
  [/salvario/i, 'images/points/maison-san-salvario.webp'],
  [/centro|centre/i, 'images/points/torino-centro.webp'],
];
/** Illustration for a point, chosen from its name; the API stores no photo. */
export const pointPhoto = (p: Pick<PickupPoint, 'nome' | 'quartiere'>) =>
  PHOTOS.find(([re]) => re.test(`${p.nome} ${p.quartiere}`))?.[1] ?? 'images/warehouse.jpg';
