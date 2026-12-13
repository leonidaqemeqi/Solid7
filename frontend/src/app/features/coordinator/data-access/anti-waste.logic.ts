import { tCoordinator } from '../coordinator.i18n';
import type { AntiWasteReport, CategoryOutlook, LotAtRisk } from './anti-waste.model';

export const HORIZONS = [
  { get label() { return tCoordinator('aw.h3'); }, value: 3 },
  { get label() { return tCoordinator('aw.h7'); }, value: 7 },
  { get label() { return tCoordinator('aw.h14'); }, value: 14 },
] as const;

const DAY = 86_400_000;
const days = (from: string, to: string) => Math.round((Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / DAY);

/** When the food of a lot is lost, relative to the reference day. */
export function riskWhen(lot: LotAtRisk, reference: string): string {
  if (lot.gia_scaduto) {
    const ago = days(lot.scadenza, reference);
    return ago === 0 ? tCoordinator('aw.expiresToday') : ago === 1 ? tCoordinator('aw.expiredOne') : tCoordinator('aw.expiredSince', { n: ago });
  }
  const n = days(reference, lot.data_rischio);
  return n === 1 ? tCoordinator('aw.expiresTomorrow') : tCoordinator('aw.expiresIn', { n });
}

export type Tone = 'risk' | 'short' | 'ok';
/** Waste risk first, then a forecast shortage. */
export function tone(line: CategoryOutlook): Tone {
  if (line.kg_a_rischio > 0 || line.kg_scaduti > 0) return 'risk';
  return line.carenza_prevista_kg > 0 ? 'short' : 'ok';
}

/** Stock and need over the horizon as bar widths (%), relative to the larger of the two. */
export function bars(line: CategoryOutlook) {
  const max = Math.max(line.stock_kg, line.fabbisogno_orizzonte);
  if (max <= 0) return { stock: 0, need: 0 };
  return { stock: Math.round((line.stock_kg / max) * 100), need: Math.round((line.fabbisogno_orizzonte / max) * 100) };
}

export interface OutlookRow extends CategoryOutlook {
  readonly id_punto: number;
  readonly nome: string;
  readonly tone: Tone;
}

/** One row per point and category, risky points and lines first, for a table grouped by point. */
export function outlookRows(report: AntiWasteReport): OutlookRow[] {
  const order: Record<Tone, number> = { risk: 0, short: 1, ok: 2 };
  return [...report.punti]
    .sort((a, b) => b.kg_a_rischio + b.kg_scaduti - (a.kg_a_rischio + a.kg_scaduti) || a.nome.localeCompare(b.nome))
    .flatMap((p) =>
      p.categorie
        .map((c) => ({ ...c, id_punto: p.id_punto, nome: p.nome, tone: tone(c) }))
        .sort((a, b) => order[a.tone] - order[b.tone] || b.kg_a_rischio - a.kg_a_rischio),
    );
}
