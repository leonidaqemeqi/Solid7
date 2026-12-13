import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { activeLang } from '../../../core/i18n';
import type { PlannedShift, RosterVolunteer } from './volunteers.model';
import { availableFor, byDay, canCancel, canComplete, filterShifts, initials, planningSummary, slot, weekdays } from './volunteers.logic';

const TODAY = '2026-12-09';
const shift = (id: number, day: string, stato: PlannedShift['stato'], volunteer: number | null = null, point = 1): PlannedShift => ({
  id_turno: id, id_punto: point, nome_punto: 'Torino Centro', data_turno: day, fascia_oraria: '09:00–12:00', ore_durata: 3,
  mansione: 'Tri', stato, id_volontario: volunteer, volontario: volunteer ? 'Anna' : null, ore_verificate: null,
});
const person = (id: number, nome: string, giorni: number[] = [], ore = 0): RosterVolunteer => ({
  id_volontario: id, nome, citta: null, avatar: null, iscritto_il: null, turni_completati: 0, ore_verificate: ore,
  turni_futuri: 0, prossimo_turno: null, giorni,
});
const rows = [shift(1, '2026-12-08', 'COPERTO', 7), shift(2, TODAY, 'SCOPERTO'), shift(3, '2026-12-10', 'COPERTO', 7, 2),
  shift(4, '2026-12-10', 'SCOPERTO', null, 2), shift(5, '2026-12-01', 'COMPLETATO', 7)];

describe('volunteer planning logic', () => {
  it('only allows actions that the API accepts', () => {
    expect(rows.map((s) => [canComplete(s, TODAY), canCancel(s, TODAY)])).toEqual([
      [true, false], [false, true], [false, true], [false, true], [false, false]]);
  });

  it('filters open and to-validate shifts by point and groups them by day', () => {
    expect(filterShifts(rows, 'open', null, TODAY).map((s) => s.id_turno)).toEqual([2, 4]);
    expect(filterShifts(rows, 'open', 2, TODAY).map((s) => s.id_turno)).toEqual([4]);
    expect(filterShifts(rows, 'todo', null, TODAY).map((s) => s.id_turno)).toEqual([1]);
    expect(byDay(rows).map((d) => [d.day, d.shifts.length])).toEqual([['2026-12-01', 1], ['2026-12-08', 1], [TODAY, 1], ['2026-12-10', 2]]);
  });

  it('summarises coverage, open shifts and verified hours', () => {
    expect(planningSummary(rows, [person(7, 'Anna', [], 4.5), person(8, 'Bruno', [], 3)], TODAY))
      .toEqual({ volunteers: 2, hours: 7.5, open: 2, toValidate: 1, coverage: 33 });
    expect(planningSummary([], [], TODAY).coverage).toBe(100);
  });

  it('builds slots, initials and weekday labels', () => {
    expect([slot('09:00', '12:30'), slot('12:00', '09:00'), slot('9', '10:00')]).toEqual(['09:00–12:30', '', '']);
    expect([initials('Anna Rossi'), initials(' bruno '), initials('')]).toEqual(['AR', 'B', '?']);
    expect(weekdays([1, 3, 7])).toBe('Lun, Mer, Dim');
  });

  it('proposes free volunteers, those who offer the weekday first', () => {
    // 2026-12-10 is a Thursday (4); Anna already has the 09:00–12:00 slot that day.
    const free = availableFor([person(7, 'Anna', [4]), person(8, 'Bruno'), person(9, 'Carla', [4])], rows, '2026-12-10', '09:00–12:00');
    expect(free.map((v) => v.nome)).toEqual(['Carla', 'Bruno']);
  });
});

// Assertions written in French; the platform's main language is Italian.
beforeEach(() => activeLang.set('fr'));
afterEach(() => activeLang.set('it'));
