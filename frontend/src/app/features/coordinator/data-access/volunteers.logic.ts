import { tCoordinator } from '../coordinator.i18n';
import type { PlannedShift, RosterVolunteer } from './volunteers.model';

export type ShiftFilter = 'open' | 'todo' | 'all';

export const canAssign = (s: PlannedShift, today: string) => s.stato === 'SCOPERTO' && s.data_turno >= today;
/** A covered shift can be validated once its day has come. */
export const canComplete = (s: PlannedShift, today: string) => s.stato === 'COPERTO' && s.data_turno <= today;
export const canCancel = (s: PlannedShift, today: string) =>
  (s.stato === 'SCOPERTO' || s.stato === 'COPERTO') && s.data_turno >= today;

export const SHIFT_STATE: Record<PlannedShift['stato'], { label: string; severity: 'warn' | 'success' | 'info' | 'secondary' }> = {
  SCOPERTO: { get label() { return tCoordinator('pt.open'); }, severity: 'warn' },
  COPERTO: { get label() { return tCoordinator('vo.filled'); }, severity: 'success' },
  COMPLETATO: { get label() { return tCoordinator('vo.validated'); }, severity: 'info' },
  ANNULLATO: { get label() { return tCoordinator('vo.cancelled'); }, severity: 'secondary' },
};

export function filterShifts(shifts: readonly PlannedShift[], filter: ShiftFilter, point: number | null, today: string) {
  return shifts.filter((s) =>
    (point === null || s.id_punto === point) &&
    (filter === 'all' || (filter === 'open' ? canAssign(s, today) : canComplete(s, today))));
}

/** Shifts grouped by day, in date order. */
export function byDay(shifts: readonly PlannedShift[]) {
  const days = new Map<string, PlannedShift[]>();
  for (const s of [...shifts].sort((a, b) => a.data_turno.localeCompare(b.data_turno) || a.fascia_oraria.localeCompare(b.fascia_oraria))) {
    days.set(s.data_turno, [...(days.get(s.data_turno) ?? []), s]);
  }
  return [...days].map(([day, rows]) => ({ day, shifts: rows }));
}

export function planningSummary(shifts: readonly PlannedShift[], roster: readonly RosterVolunteer[], today: string) {
  const upcoming = shifts.filter((s) => s.data_turno >= today && (s.stato === 'SCOPERTO' || s.stato === 'COPERTO'));
  const covered = upcoming.filter((s) => s.stato === 'COPERTO').length;
  return {
    volunteers: roster.length,
    hours: Math.round(roster.reduce((sum, v) => sum + v.ore_verificate, 0) * 10) / 10,
    open: upcoming.length - covered,
    toValidate: shifts.filter((s) => canComplete(s, today)).length,
    coverage: upcoming.length ? Math.round((covered / upcoming.length) * 100) : 100,
  };
}

const DAYS = () => tCoordinator('vo.days').split(',');
export const weekdays = (days: readonly number[]) => days.map((d) => DAYS()[d - 1]).filter(Boolean).join(', ');

export const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';

/** '09:00' + '12:30' → '09:00–12:30', or '' when the end is not after the start. */
export function slot(start: string, end: string) {
  return /^\d\d:\d\d$/.test(start) && /^\d\d:\d\d$/.test(end) && end > start ? `${start}–${end}` : '';
}

/** Volunteers free at that date and slot, those who offer that weekday first. */
export function availableFor(roster: readonly RosterVolunteer[], shifts: readonly PlannedShift[], day: string, slotLabel: string) {
  const busy = new Set(shifts.filter((s) => s.data_turno === day && s.fascia_oraria === slotLabel && s.id_volontario !== null)
    .map((s) => s.id_volontario));
  const weekday = ((new Date(day + 'T12:00:00').getDay() + 6) % 7) + 1;
  return roster.filter((v) => !busy.has(v.id_volontario))
    .sort((a, b) => Number(b.giorni.includes(weekday)) - Number(a.giorni.includes(weekday)) || a.nome.localeCompare(b.nome));
}
