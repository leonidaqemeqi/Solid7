import { locale } from '../../../core/i18n';
import { tCoordinator } from '../coordinator.i18n';
import type { AdjustKind } from './stock-adjust.model';

/** Reasons for a stock correction (same codes as the API). */
export const ADJUST_REASONS: Record<string, string> = {
  get avarie() { return tCoordinator('sa.avarie'); },
  get perime() { return tCoordinator('sa.perime'); },
  get perte() { return tCoordinator('sa.perte'); },
  get inventaire() { return tCoordinator('sa.inventaire'); },
  get autre() { return tCoordinator('sa.autre'); },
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
  if (kg === null) return kind === 'sortie' ? tCoordinator('sa.qtyRemove') : tCoordinator('sa.qtyCounted');
  if (kind === 'sortie' && kg <= 0) return tCoordinator('sa.qtyRemove');
  if (kind === 'sortie' && kg > before + 1e-9) return tCoordinator('sa.onlyStock', { kg: fmt(before) });
  if (kind === 'inventaire' && Math.abs(kg - before) < 1e-9) return tCoordinator('sa.already');
  if (!reason) return tCoordinator('sa.chooseReason');
  if (reason === 'autre' && !note.trim()) return tCoordinator('sa.explain');
  return '';
}

export const fmt = (v: number) => new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' kg';

/** « +3 kg » or « −5 kg ». */
export const deltaLabel = (delta: number) => (delta > 0 ? '+' : '−') + fmt(Math.abs(delta));
