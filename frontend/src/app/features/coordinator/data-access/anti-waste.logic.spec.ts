import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { activeLang } from '../../../core/i18n';
import { bars, outlookRows, riskWhen, tone } from './anti-waste.logic';
import type { AntiWasteReport, CategoryOutlook, LotAtRisk } from './anti-waste.model';

const line = (changes: Partial<CategoryOutlook> = {}): CategoryOutlook => ({
  categoria: 'Prodotti da Forno', stock_kg: 20, fabbisogno_giornaliero: 2, fabbisogno_orizzonte: 14, giorni_copertura: 10,
  kg_a_rischio: 0, kg_scaduti: 0, carenza_prevista_kg: 0, previsione: [], ...changes,
});
const lot = (changes: Partial<LotAtRisk>): LotAtRisk => ({
  id_punto: 1, nome_punto: 'Nord', categoria: 'Prodotti da Forno', id_donazione: 7, prodotto: null, scadenza: '2026-11-13',
  kg_lotto: 20, kg_a_rischio: 18, data_rischio: '2026-11-13', gia_scaduto: false, ...changes,
});

describe('anti-waste logic', () => {
  it('says when the food is lost, relative to the reference day', () => {
    expect(riskWhen(lot({}), '2026-11-12')).toBe('Périme demain');
    expect(riskWhen(lot({ data_rischio: '2026-11-17' }), '2026-11-12')).toBe('Périme dans 5 jours');
    expect(riskWhen(lot({ gia_scaduto: true, scadenza: '2026-11-02' }), '2026-11-12')).toBe('Périmé depuis 10 jours');
    expect(riskWhen(lot({ gia_scaduto: true, scadenza: '2026-11-12' }), '2026-11-12')).toBe('Périme aujourd’hui');
  });

  it('puts waste risk before a forecast shortage', () => {
    expect(tone(line({ kg_a_rischio: 3, carenza_prevista_kg: 5 }))).toBe('risk');
    expect(tone(line({ kg_scaduti: 1 }))).toBe('risk');
    expect(tone(line({ carenza_prevista_kg: 5 }))).toBe('short');
    expect(tone(line())).toBe('ok');
  });

  it('scales stock and need bars to the larger value', () => {
    expect(bars(line({ stock_kg: 28, fabbisogno_orizzonte: 14 }))).toEqual({ stock: 100, need: 50 });
    expect(bars(line({ stock_kg: 0, fabbisogno_orizzonte: 0 }))).toEqual({ stock: 0, need: 0 });
  });

  it('lists the riskiest point first, and its risky lines first', () => {
    const report = {
      punti: [
        { id_punto: 1, nome: 'Calme', kg_a_rischio: 0, kg_scaduti: 0, categorie: [line()] },
        { id_punto: 2, nome: 'Tendu', kg_a_rischio: 9, kg_scaduti: 0, categorie: [
          line({ categoria: 'Pasta e Cereali', carenza_prevista_kg: 4 }), line({ kg_a_rischio: 9 })] },
      ],
    } as unknown as AntiWasteReport;
    expect(outlookRows(report).map((r) => [r.nome, r.categoria, r.tone])).toEqual([
      ['Tendu', 'Prodotti da Forno', 'risk'], ['Tendu', 'Pasta e Cereali', 'short'], ['Calme', 'Prodotti da Forno', 'ok']]);
  });
});

// Assertions written in French; the platform's main language is Italian.
beforeEach(() => activeLang.set('fr'));
afterEach(() => activeLang.set('it'));
