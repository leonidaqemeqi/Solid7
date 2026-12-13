import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { activeLang } from '../../../core/i18n';
import type { Offer } from './dashboard.service';
import { donorImpact } from './impact';

const offer = (id: number, day: string, kg: number, stato: string, categoria = 'Prodotti da Forno', id_punto: number | null = 1): Offer => ({
  id_donazione: id,
  id_punto,
  categoria,
  descrizione_prodotto: 'Test',
  quantita_kg: kg,
  stato,
  data_ricezione: day,
  data_scadenza: '2027-01-01',
  deperibilita: 'Immediata',
});
const now = new Date('2026-12-08T10:00:00Z');

describe('donorImpact', () => {
  it('sums the selected months and compares them with the months before', () => {
    const d = donorImpact(
      [
        offer(1, '2026-12-02', 20, 'DISTRIBUITA'),
        offer(2, '2026-10-15', 10, 'RITIRATA_STOCCATA', 'Frutta e Verdura', 2),
        offer(3, '2026-06-01', 15, 'DISTRIBUITA'),
        offer(4, '2026-11-01', 99, 'SCADUTA'),
      ],
      3,
      now,
    );
    expect(d.metrics.donated.value).toBe(30);
    expect(d.metrics.donated.change).toBeNull(); // nothing in Jul–Sep
    expect(d.metrics.rescued.value).toBe(30);
    expect(d.metrics.meals.value).toBe(40);
    expect(d.co2Kg).toBe(75);
    expect(d.points).toBe(2);
    expect(d.bars.map((b) => b.kg)).toEqual([10, 0, 20]);
    expect(d.slices.map((s) => s.percent)).toEqual([67, 33]);
  });

  it('awards badges from the whole history and shows progress to the next one', () => {
    const rows = [1, 2, 3, 4, 5].map((i) => offer(i, `2026-0${i + 4}-01`, 5, 'ACCETTATA'));
    const d = donorImpact(rows, 6, now);
    expect(d.badge.current?.title).toBe('Donateur engagé');
    expect(d.badge.next?.title).toBe('Donateur fidèle');
    expect(d.badge.progress).toBe(50);
  });

  it('handles a donor without donations', () => {
    const d = donorImpact([], 6, now);
    expect(d.totalKg).toBe(0);
    expect(d.badge.current).toBeNull();
    expect(d.donut).toBe('#e6ecdf');
  });
});

// Assertions written in French; the platform's main language is Italian.
beforeEach(() => activeLang.set('fr'));
afterEach(() => activeLang.set('it'));
