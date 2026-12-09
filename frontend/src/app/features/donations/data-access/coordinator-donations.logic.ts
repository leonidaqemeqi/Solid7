import type { CoordinatorOffer, PickupPoint, RankedPoint, Stage } from './coordinator-donations.model';
import { storageLabels } from './donation-labels';

type Severity = 'success' | 'secondary' | 'info' | 'warn' | 'danger' | 'contrast';

export const STAGES: Record<Stage, { label: string; tab: string; severity: Severity }> = {
  review: { label: 'À examiner', tab: 'À examiner', severity: 'warn' },
  assign: { label: 'Accepté · à affecter', tab: 'À affecter', severity: 'info' },
  planned: { label: 'Collecte planifiée', tab: 'Collectes planifiées', severity: 'success' },
  stored: { label: 'Stocké ou distribué', tab: 'Stockés et distribués', severity: 'secondary' },
  refused: { label: 'Refusé', tab: 'Refusés', severity: 'contrast' },
  expired: { label: 'Expiré', tab: 'Expirés', severity: 'danger' },
};

/** Reasons a coordinator can give for refusing an offer (same codes as the API). */
export const REFUSAL_REASONS: Record<string, string> = {
  non_conforme: 'Produit non conforme',
  peremption: 'Date de péremption trop proche',
  quantite: 'Quantité trop faible',
  capacite: 'Pas de place dans nos points',
  injoignable: 'Donateur injoignable',
  autre: 'Autre raison',
};

/** « Raison » or « Raison — note » for a refused offer. */
export const refusalText = (o: { motivo_rifiuto?: string | null; nota_rifiuto?: string | null }) =>
  [REFUSAL_REASONS[o.motivo_rifiuto ?? ''] ?? o.motivo_rifiuto, o.nota_rifiuto].filter(Boolean).join(' — ');

export const HYGIENE = 'Beni Prima Necessità (Igiene)';
const ACTIVE: readonly Stage[] = ['review', 'assign', 'planned'];
const DAY = 86_400_000;

export function stageOf(o: CoordinatorOffer): Stage {
  switch (o.stato) {
    case 'IN_ATTESA':
      return 'review';
    case 'ACCETTATA':
      return o.id_punto_destinazione === null ? 'assign' : 'planned';
    case 'RIFIUTATA':
      return 'refused';
    case 'SCADUTA':
      return 'expired';
    default:
      return 'stored';
  }
}

/** Today's date in Turin, as YYYY-MM-DD. */
export const today = (now = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(now);

/** Whole days from `day` to the expiry date, or null when the donation has none. */
export function daysLeft(o: CoordinatorOffer, day: string): number | null {
  if (!o.data_scadenza) return null;
  return Math.round((Date.parse(o.data_scadenza.slice(0, 10)) - Date.parse(day)) / DAY);
}

/** True for a donation still in progress that expires within 48 hours (or already has). */
export const expiresSoon = (o: CoordinatorOffer, day: string) => {
  const d = daysLeft(o, day);
  return ACTIVE.includes(stageOf(o)) && d !== null && d <= 2;
};

export function summary(offers: readonly CoordinatorOffer[], day: string) {
  const by = (s: Stage) => offers.filter((o) => stageOf(o) === s);
  const awaiting = offers.filter((o) => ['assign', 'planned'].includes(stageOf(o)));
  return {
    review: by('review').length,
    assign: by('assign').length,
    awaitingKg: Math.round(awaiting.reduce((sum, o) => sum + o.quantita_kg, 0) * 10) / 10,
    expiring: offers.filter((o) => expiresSoon(o, day)).length,
  };
}

/**
 * Ranks pickup points for a donation: points with room first, then the largest shortfall in the
 * donation's category, then the most free capacity. The first point that has room is recommended.
 */
export function rankPoints(o: CoordinatorOffer, points: readonly PickupPoint[]): RankedPoint[] {
  const ranked = points
    .map((point) => {
      const current = point.id_punto === o.id_punto_destinazione;
      return {
        point,
        current,
        need: point.giacenze.find((g) => g.categoria === o.categoria)?.mancante_kg ?? 0,
        fits: current || point.capacita_libera_kg >= o.quantita_kg,
      };
    })
    .sort((a, b) => +b.fits - +a.fits || b.need - a.need || b.point.capacita_libera_kg - a.point.capacita_libera_kg);
  // With a point already chosen, only recommend a move to a point with a larger shortfall.
  const current = ranked.find((r) => r.current);
  return ranked.map((r, i) => ({
    ...r,
    recommended: i === 0 && r.fits && !r.current && (!current || r.need > current.need),
  }));
}

const IMAGES: readonly [RegExp, string][] = [
  [/Forno/, 'dashboard/bread.png'],
  [/Latticini/, 'dashboard/milk.png'],
  [/Verdura/, 'dashboard/spinach.png'],
  [/Igiene/, 'hygiene-card.webp'],
  [/Cereali/, 'pantry-card.webp'],
  [/Scatolame/, 'dashboard/oil.png'],
];
/** Illustration for a category, from the existing public images. */
export const categoryImage = (c: string) => 'images/' + (IMAGES.find(([re]) => re.test(c))?.[1] ?? 'pantry.webp');

const LABELS: Record<string, string> = {
  'Prodotti da Forno': 'Boulangerie',
  'Latticini e Formaggi': 'Produits laitiers',
  'Frutta e Verdura': 'Fruits et légumes',
  'Scatolame e Legumi': 'Conserves et légumineuses',
  'Pasta e Cereali': 'Pâtes et céréales',
  [HYGIENE]: 'Hygiène',
  'Prodotti Infanzia': 'Enfance',
};
export const categoryLabel = (c: string) => LABELS[c] ?? c;
/** French label for a stored `deperibilita` value. */
export const storageLabel = (d: string) => storageLabels[d] ?? d;
