import type { AdjustKind } from './stock-adjust.model';

/** Reasons for a stock correction (same codes as the API). */
export const ADJUST_REASONS: Record<string, string> = {
  avarie: 'Produit abîmé',
  perime: 'Produit périmé',
  perte: 'Perte ou casse',
  inventaire: 'Inventaire physique',
  autre: 'Autre raison',
};

/** A write-off needs a cause; a count is an inventory (or another reason, explained). */
export const reasonsFor = (kind: AdjustKind) =>
  Object.entries(ADJUST_REASONS)
    .filter(([code]) => (kind === 'sortie' ? code !== 'inventaire' : ['inventaire', 'autre'].includes(code)))
    .map(([value, label]) => ({ value, label }));

const round = (v: number) => Math.round(v * 1000) / 1000;

/** Stock after the correction, or null while the quantity is missing or impossible. */
export function stockAfter(before: number, kind: AdjustKind, kg: number | null): number | null {
  if (kg === null || !Number.isFinite(kg) || kg < 0) return null;
  if (kind === 'sortie') return kg > 0 && kg <= before + 1e-9 ? round(before - kg) : null;
  return round(kg);
}

/** First thing stopping the form from being sent, or '' when it is ready. */
export function adjustProblem(before: number, kind: AdjustKind, kg: number | null, reason: string | null, note: string): string {
  if (kg === null) return kind === 'sortie' ? 'Indiquez la quantité à retirer.' : 'Indiquez la quantité comptée.';
  if (kind === 'sortie' && kg <= 0) return 'Indiquez la quantité à retirer.';
  if (kind === 'sortie' && kg > before + 1e-9) return `Il n’y a que ${fmt(before)} en stock.`;
  if (kind === 'inventaire' && Math.abs(kg - before) < 1e-9) return 'Le stock est déjà à cette quantité.';
  if (!reason) return 'Choisissez une raison.';
  if (reason === 'autre' && !note.trim()) return 'Précisez la raison.';
  return '';
}

export const fmt = (v: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(v) + ' kg';

/** « +3 kg » or « −5 kg ». */
export const deltaLabel = (delta: number) => (delta > 0 ? '+' : '−') + fmt(Math.abs(delta));
