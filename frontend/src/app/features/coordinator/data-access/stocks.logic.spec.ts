import { describe, expect, it } from 'vitest';
import { emptyActivity } from './points.logic';
import type { PickupPoint, StockLine } from '../../donations/data-access/coordinator-donations.model';
import { alerts, coverage, expiring, lineStatus, shortages, totals } from './stocks.logic';

const line = (categoria: string, disponibile_kg: number, soglia_minima_kg: number, in_scadenza_48h_kg = 0): StockLine => ({
  categoria,
  disponibile_kg,
  soglia_minima_kg,
  mancante_kg: Math.max(0, soglia_minima_kg - disponibile_kg),
  in_scadenza_48h_kg,
  stato_scorte: 'OTTIMALE',
});
const point = (id: number, cap: number, incoming: number, lines: StockLine[]): PickupPoint => ({
  id_punto: id,
  nome: 'P' + id,
  quartiere: 'Q',
  capacita_max_kg: cap,
  famiglie_assistite: 10,
  stock_kg: lines.reduce((s, l) => s + l.disponibile_kg, 0),
  in_arrivo_kg: incoming,
  capacita_libera_kg: 0,
  giacenze: lines,
  ...emptyActivity,
});

describe('stock logic', () => {
  it('classifies shortages, waste risk and healthy lines', () => {
    expect(lineStatus(line('A', 40, 120))).toBe('short');
    expect(lineStatus(line('A', 100, 80, 20))).toBe('risk'); // exactly 20 %
    expect(lineStatus(line('A', 100, 80, 19))).toBe('ok');
    expect(coverage(line('A', 30, 60))).toBe(50);
    expect(coverage(line('A', 5, 0))).toBe(100);
  });

  it('adds up every point and orders what needs action', () => {
    const points = [
      point(1, 1000, 50, [line('Pasta', 200, 100), line('Frutta', 40, 120, 10)]),
      point(2, 500, 0, [line('Frutta', 10, 150), line('Pane', 60, 50, 25)]),
      point(3, 400, 0, []),
    ];
    expect(totals(points)).toEqual({ stockKg: 310, shortages: 2, expiringKg: 35, usedPct: 19 });
    expect(alerts(points[1])).toBe(2);
    expect(expiring(points).map((e) => [e.point.id_punto, e.line.in_scadenza_48h_kg])).toEqual([[2, 25], [1, 10]]);
    expect(shortages(points).map((s) => [s.point.id_punto, s.line.categoria])).toEqual([[2, 'Frutta'], [1, 'Frutta']]);
    expect(totals([])).toEqual({ stockKg: 0, shortages: 0, expiringKg: 0, usedPct: 0 });
  });
});
