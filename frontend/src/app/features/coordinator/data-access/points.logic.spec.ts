import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { activeLang } from '../../../core/i18n';
import type { CoordinatorOffer, PickupPoint, StockLine } from '../../donations/data-access/coordinator-donations.model';
import { capacityBar, emptyActivity, filterPoints, incomingOffers, overview, pointPhoto, pointStatus, shortages } from './points.logic';

const line = (categoria: string, missing: number): StockLine => ({
  categoria, disponibile_kg: 10, soglia_minima_kg: 10 + missing, mancante_kg: missing, in_scadenza_48h_kg: 0, stato_scorte: '',
});
const point = (id: number, nome: string, stock: number, incoming: number, over: Partial<PickupPoint> = {}): PickupPoint => ({
  id_punto: id, nome, quartiere: nome.split(' ').pop()!, capacita_max_kg: 1000, famiglie_assistite: 0,
  stock_kg: stock, in_arrivo_kg: incoming, capacita_libera_kg: Math.max(0, 1000 - stock - incoming), giacenze: [],
  ...emptyActivity, ...over,
});
const offer = (id: number, stato: CoordinatorOffer['stato'], to: number | null): CoordinatorOffer => ({
  id_donazione: id, id_donatore: 1, nome_donatore: null, id_punto: to, id_punto_destinazione: to, categoria: 'Pasta e Cereali',
  deperibilita: '', descrizione_prodotto: null, quantita_kg: 5, data_ricezione: '2026-12-01', data_scadenza: null, stato,
});

describe('pickup points logic', () => {
  it('derives the status from stock plus incoming donations', () => {
    expect(pointStatus(point(1, 'A', 300, 0))).toBe('ok');
    expect(pointStatus(point(1, 'A', 800, 60))).toBe('almost');
    expect(pointStatus(point(1, 'A', 950, 50))).toBe('full');
  });

  it('caps the capacity bar at 100 %', () => {
    expect(capacityBar(point(1, 'A', 500, 100))).toEqual({ stock: 50, incoming: 10 });
    expect(capacityBar(point(1, 'A', 1200, 100))).toEqual({ stock: 100, incoming: 0 });
  });

  it('lists shortages largest first with French labels', () => {
    const p = point(1, 'A', 0, 0, { giacenze: [line('Pasta e Cereali', 5), line('Frutta e Verdura', 40), line('Prodotti da Forno', 0)] });
    expect(shortages(p)).toEqual([{ label: 'Fruits et légumes', kg: 40 }, { label: 'Pâtes et céréales', kg: 5 }]);
  });

  it('sums the overview and counts only accepted donations assigned to listed points', () => {
    const points = [point(1, 'A', 100, 5, { turni_7g_scoperti: 2 }), point(2, 'B', 0, 3)];
    const offers = [offer(1, 'ACCETTATA', 1), offer(2, 'ACCETTATA', 9), offer(3, 'IN_ATTESA', 2), offer(4, 'ACCETTATA', null)];
    expect(overview(points, offers)).toEqual({ points: 2, freeKg: 1892, incomingKg: 8, incomingOffers: 1, openShifts: 2 });
    expect(incomingOffers(offers, 1).map((o) => o.id_donazione)).toEqual([1]);
  });

  it('filters by name or district ignoring accents, then sorts', () => {
    const points = [point(1, 'Torino Centro', 500, 0), point(2, 'Pôle de Lingotto', 100, 0, { giacenze: [line('Frutta e Verdura', 50)] })];
    expect(filterPoints(points, 'pole', '', 'free').map((p) => p.id_punto)).toEqual([2]);
    expect(filterPoints(points, '', 'Centro', 'free').map((p) => p.id_punto)).toEqual([1]);
    expect(filterPoints(points, '', '', 'free').map((p) => p.id_punto)).toEqual([2, 1]);
    expect(filterPoints(points, '', '', 'shortage').map((p) => p.id_punto)).toEqual([2, 1]);
    expect(filterPoints(points, '', '', 'name').map((p) => p.id_punto)).toEqual([2, 1]);
  });

  it('picks a photo from the point name with a fallback', () => {
    expect(pointPhoto({ nome: 'Pôle de Lingotto', quartiere: 'Lingotto' })).toBe('images/points/pole-lingotto.webp');
    expect(pointPhoto({ nome: 'Nuovo punto', quartiere: 'Vanchiglia' })).toBe('images/warehouse.jpg');
  });
});

// Assertions written in French; the platform's main language is Italian.
beforeEach(() => activeLang.set('fr'));
afterEach(() => activeLang.set('it'));
