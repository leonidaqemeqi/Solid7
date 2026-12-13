import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { activeLang } from '../../../core/i18n';
import { alpha, modelSentence, monthlyChart, nextMonth, surplusAdvice, weeklyChart } from './trends.logic';
import type { MonthOutlook, TrendSeries } from './anti-waste.model';

const palette = { need: '#d99a00', supply: '#1f7a55', text: '#5d6b63', grid: '#ebe7d8', font: 'Manrope' };
const series: TrendSeries = {
  storico: [{ fine: '2026-11-05', kg: 50 }, { fine: '2026-11-12', kg: 100 }],
  previsione: [{ fine: '2026-11-19', kg: 80, min: 40, max: 120 }],
  metodo: { modello: 'holt', giorni_storico: 46, mae_holt: 5.87, mae_media: 6.68 },
};
const month = (mese: string, parziale: boolean, fabbisogno: number, apporti: number) =>
  ({ mese, parziale, fabbisogno, apporti, eccedenza: apporti - fabbisogno }) as MonthOutlook;

describe('trends logic', () => {
  it('builds observed, forecast and band lines that join at the last observed week', () => {
    const { data, lastObserved } = weeklyChart(series, 'need', palette);
    expect(data.labels).toEqual(['5 nov.', '12 nov.', '19 nov.']);
    expect(data.datasets.map((d) => d.data)).toEqual([
      [50, 100, null],
      [null, 100, 80],
      [null, 100, 120],
      [null, 100, 40],
    ]);
    expect(data.datasets[0].borderColor).toBe('#d99a00');
    expect(data.datasets[2].backgroundColor).toBe('#d99a0024');
    expect(lastObserved).toBe(1);
  });

  it('shows only the observed or forecast value in the tooltip, with the range', () => {
    const { options } = weeklyChart(series, 'supply', palette);
    const t = options.plugins.tooltip;
    expect(t.filter({ datasetIndex: 1, raw: 100, dataIndex: 1 })).toBe(false); // the join point
    expect(t.filter({ datasetIndex: 2, raw: 120, dataIndex: 2 })).toBe(false);
    expect(t.callbacks.afterLabel({ datasetIndex: 1, dataIndex: 2 })).toBe('Fourchette : 40 kg – 120 kg');
  });

  it('groups monthly bars and puts the surplus in the tooltip', () => {
    const months = [month('2026-11', true, 900, 6700), month('2026-12', false, 1570, 8441)];
    const { data, options } = monthlyChart(months, palette);
    expect(data.labels).toEqual(['nov. 26*', 'déc. 26']);
    expect(data.datasets.map((d) => d.data)).toEqual([[6700, 8441], [900, 1570]]);
    expect(options.plugins.tooltip.callbacks.footer([{ dataIndex: 1 }])).toBe('Excédent : +6\u202f871 kg');
    expect(nextMonth(months)?.mese).toBe('2026-12');
    expect(alpha('#00573e', 1)).toBe('#00573eff');
  });

  it('explains the learned model and the fallback', () => {
    expect(modelSentence(series.metodo)).toBe('Tendance apprise sur 46 jours (lissage de Holt amorti) : erreur moyenne 5,9 kg/jour contre 6,7 pour la moyenne, testée sur les 14 derniers jours.');
    expect(modelSentence({ modello: 'media', giorni_storico: 46, mae_holt: 16.5, mae_media: 14.6 })).toContain('ne prévoyait pas mieux');
    expect(modelSentence({ modello: 'media', giorni_storico: 9, motivo: 'storico troppo corto' })).toContain('9 jours');
  });

  it('turns the surplus into advice', () => {
    expect(surplusAdvice(12)).toContain('réorienter');
    expect(surplusAdvice(-3)).toContain('donateurs');
    expect(surplusAdvice(0)).toBe('Équilibre prévu');
  });
});

// Assertions written in French; the platform's main language is Italian.
beforeEach(() => activeLang.set('fr'));
afterEach(() => activeLang.set('it'));
