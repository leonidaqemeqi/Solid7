import { tDonations } from '../donations.i18n';
import type { CoordinatorOffer, PickupPoint, RankedPoint, Stage } from './coordinator-donations.model';
import { storageLabels } from './donation-labels';

type Severity = 'success' | 'secondary' | 'info' | 'warn' | 'danger' | 'contrast';

export const STAGES: Record<Stage, { label: string; tab: string; severity: Severity }> = {
  review: { get label() { return tDonations('st.review'); }, get tab() { return tDonations('st.review'); }, severity: 'warn' },
  assign: { get label() { return tDonations('st.assign'); }, get tab() { return tDonations('st.assignTab'); }, severity: 'info' },
  planned: { get label() { return tDonations('st.planned'); }, get tab() { return tDonations('st.plannedTab'); }, severity: 'success' },
  stored: { get label() { return tDonations('st.stored'); }, get tab() { return tDonations('st.storedTab'); }, severity: 'secondary' },
  refused: { get label() { return tDonations('st.refused'); }, get tab() { return tDonations('st.refusedTab'); }, severity: 'contrast' },
  expired: { get label() { return tDonations('st.expired'); }, get tab() { return tDonations('st.expiredTab'); }, severity: 'danger' },
};

/** Reasons a coordinator can give for refusing an offer (same codes as the API). */
export const REFUSAL_REASONS: Record<string, string> = {
  get non_conforme() { return tDonations('rf.non_conforme'); },
  get peremption() { return tDonations('rf.peremption'); },
  get quantite() { return tDonations('rf.quantite'); },
  get capacite() { return tDonations('rf.capacite'); },
  get injoignable() { return tDonations('rf.injoignable'); },
  get autre() { return tDonations('rf.autre'); },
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
  get 'Prodotti da Forno'() { return tDonations('cat.bakery'); },
  get 'Latticini e Formaggi'() { return tDonations('cat.dairy'); },
  get 'Frutta e Verdura'() { return tDonations('cat.fruit'); },
  get 'Scatolame e Legumi'() { return tDonations('cat.tins'); },
  get 'Pasta e Cereali'() { return tDonations('cat.pasta'); },
  get [HYGIENE]() { return tDonations('cat.hygiene'); },
  get 'Prodotti Infanzia'() { return tDonations('cat.baby'); },
};
export const categoryLabel = (c: string) => LABELS[c] ?? c;
/** French label for a stored `deperibilita` value. */
export const storageLabel = (d: string) => storageLabels[d] ?? d;
