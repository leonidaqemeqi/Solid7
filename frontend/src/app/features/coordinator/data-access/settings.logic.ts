import { tCoordinator } from '../coordinator.i18n';
import type { PointDraft, PointSetting, ThresholdSetting } from './settings.model';

/** Kg a point must keep room for: its stock plus donations already on the way. */
export const capacityFloor = (p: Pick<PointSetting, 'stock_kg' | 'in_arrivo_kg'> | null) =>
  p ? Math.round((p.stock_kg + p.in_arrivo_kg) * 10) / 10 : 0;

export function pointProblems(d: PointDraft, floor: number, others: readonly string[]) {
  const name = d.nome.trim().replace(/\s+/g, ' ');
  return {
    nome: name.length < 2 ? tCoordinator('st.twoChars')
      : others.some((o) => o.toLowerCase() === name.toLowerCase()) ? tCoordinator('st.nameTaken') : '',
    quartiere: d.quartiere.trim().length < 2 ? tCoordinator('st.twoChars') : '',
    capacita_max_kg: !d.capacita_max_kg || d.capacita_max_kg <= 0 ? tCoordinator('st.enterCapacity')
      : d.capacita_max_kg < floor ? tCoordinator('st.atLeast', { kg: floor }) : '',
  };
}

/** What the threshold will mean for the current stock. */
export const thresholdState = (available: number, threshold: number | null) =>
  threshold === null ? 'unset' : available < threshold ? 'short' : 'ok';

/** Only the categories whose threshold differs from what is saved. */
export function changedThresholds(saved: readonly ThresholdSetting[], draft: Readonly<Record<string, number | null>>) {
  return saved
    .filter((s) => draft[s.categoria] !== null && draft[s.categoria] !== undefined && draft[s.categoria] !== s.soglia_minima_kg)
    .map((s) => ({ categoria: s.categoria, soglia_minima_kg: draft[s.categoria]! }));
}

export function passwordProblems(current: string, next: string, confirm: string) {
  return {
    current: current ? '' : tCoordinator('st.currentPw'),
    next: next.length < 12 ? tCoordinator('st.min12') : next === current ? tCoordinator('st.differentPw') : '',
    confirm: confirm === next ? '' : tCoordinator('st.noMatch'),
  };
}

/** 0–4 from length and character variety; only a hint, the API enforces the 12-character minimum. */
export function passwordScore(pw: string) {
  if (!pw) return 0;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  return Math.min(4, (pw.length >= 12 ? 2 : pw.length >= 8 ? 1 : 0) + (pw.length >= 16 ? 1 : 0) + (kinds >= 3 ? 1 : 0));
}
