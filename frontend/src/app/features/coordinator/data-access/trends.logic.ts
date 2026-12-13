import { locale } from '../../../core/i18n';
import { tCoordinator } from '../coordinator.i18n';
import type { ModelSummary, MonthOutlook, TrendSeries } from './anti-waste.model';

export const MONTHS = [
  { get label() { return tCoordinator('tr.m3'); }, value: 3 },
  { get label() { return tCoordinator('tr.m6'); }, value: 6 },
] as const;

/** Colours read from the design tokens at runtime (a canvas cannot use CSS variables). */
export interface Palette {
  readonly need: string;
  readonly supply: string;
  readonly text: string;
  readonly grid: string;
  readonly font: string;
}

export type Measure = 'need' | 'supply';

const kgFmt = (v: number) => new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 }).format(v) + ' kg';
const compact = (v: number) => new Intl.NumberFormat(locale(), { notation: 'compact', maximumFractionDigits: 1 }).format(v);
export const shortDay = (iso: string) =>
  new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' }).format(new Date(iso + 'T12:00:00'));
export const monthName = (ym: string) =>
  new Intl.DateTimeFormat(locale(), { month: 'short', year: '2-digit' }).format(new Date(ym + '-15T12:00:00'));

/** `#rrggbb` + alpha (0–1) as `#rrggbbaa`. */
export function alpha(hex: string, a: number) {
  return hex.trim().slice(0, 7) + Math.round(a * 255).toString(16).padStart(2, '0');
}

function axes(p: Palette) {
  const ticks = { color: p.text, font: { family: p.font, size: 11 } };
  return {
    x: { grid: { display: false }, border: { color: p.grid }, ticks: { ...ticks, maxRotation: 0, autoSkipPadding: 12 } },
    y: { beginAtZero: true, grid: { color: p.grid }, border: { display: false }, ticks: { ...ticks, maxTicksLimit: 5, callback: (v: number | string) => compact(Number(v)) } },
  };
}

/**
 * Line chart data: observed weeks (solid), forecast weeks (dashed, starting from the last observed week so the lines
 * join) and the 80 % band between two hidden lines. Index of the last observed week is returned for the marker.
 */
export function weeklyChart(series: TrendSeries, measure: Measure, p: Palette) {
  const color = measure === 'need' ? p.need : p.supply;
  const past = series.storico, ahead = series.previsione;
  const last = past.length - 1;
  const pad = (n: number) => Array<number | null>(Math.max(n, 0)).fill(null);
  const forecastFrom = last >= 0 ? [past[last].kg] : [];
  const data = {
    labels: [...past, ...ahead].map((w) => shortDay(w.fine)),
    datasets: [
      { label: tCoordinator('fc.observed'), data: [...past.map((w) => w.kg), ...pad(ahead.length)], borderColor: color, backgroundColor: color,
        borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, tension: 0, order: 1 },
      { label: tCoordinator('fc.forecast'), data: [...pad(last), ...forecastFrom, ...ahead.map((w) => w.kg)], borderColor: color, backgroundColor: color,
        borderDash: [6, 5], borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, tension: 0, order: 1 },
      { label: 'max', data: [...pad(last), ...forecastFrom, ...ahead.map((w) => w.max)], borderWidth: 0, pointRadius: 0,
        pointHoverRadius: 0, fill: '+1' as const, backgroundColor: alpha(color, 0.14), tension: 0, order: 2 },
      { label: 'min', data: [...pad(last), ...forecastFrom, ...ahead.map((w) => w.min)], borderWidth: 0, pointRadius: 0,
        pointHoverRadius: 0, fill: false, tension: 0, order: 2 },
    ],
  };
  const options = {
    maintainAspectRatio: false,
    interaction: { mode: 'index' as const, intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        filter: (item: { datasetIndex: number; raw: unknown; dataIndex: number }) =>
          item.raw !== null && (item.datasetIndex === 0 || (item.datasetIndex === 1 && item.dataIndex > last)),
        callbacks: {
          label: (item: { dataset: { label?: string }; raw: unknown }) => `${item.dataset.label} : ${kgFmt(Number(item.raw))}`,
          afterLabel: (item: { datasetIndex: number; dataIndex: number }) => {
            const w = ahead[item.dataIndex - last - 1];
            return item.datasetIndex === 1 && w ? tCoordinator('fc.rangeTip', { min: kgFmt(w.min), max: kgFmt(w.max) }) : '';
          },
        },
      },
    },
    scales: axes(p),
  };
  return { data, options, lastObserved: last };
}

/** Grouped bars per month: forecast need and supply on one kg axis, the gap between them is the surplus. */
export function monthlyChart(months: readonly MonthOutlook[], p: Palette) {
  const label = (m: MonthOutlook) => monthName(m.mese) + (m.parziale ? '*' : '');
  const bar = (name: string, color: string, values: number[]) => ({
    label: name, data: values, backgroundColor: color, borderRadius: 4, borderSkipped: 'bottom' as const, categoryPercentage: Math.min(0.7, 0.14 * months.length), barPercentage: 0.92,
  });
  return {
    data: {
      labels: months.map(label),
      datasets: [
        bar(tCoordinator('tr.supplyPlanned'), p.supply, months.map((m) => m.apporti)),
        bar(tCoordinator('tr.needPlanned'), p.need, months.map((m) => m.fabbisogno)),
      ],
    },
    options: {
      maintainAspectRatio: false,
      interaction: { mode: 'index' as const, intersect: false },
      plugins: {
        legend: { position: 'top' as const, align: 'end' as const, labels: { color: p.text, boxWidth: 10, boxHeight: 10, useBorderRadius: true, borderRadius: 3, font: { family: p.font, size: 12 } } },
        tooltip: {
          callbacks: {
            label: (item: { dataset: { label?: string }; raw: unknown }) => `${item.dataset.label} : ${kgFmt(Number(item.raw))}`,
            footer: (items: { dataIndex: number }[]) => {
              const m = months[items[0]?.dataIndex ?? -1];
              return m ? tCoordinator('tr.surplusTip', { kg: (m.eccedenza > 0 ? '+' : '') + kgFmt(m.eccedenza) }) : '';
            },
          },
        },
      },
      scales: axes(p),
    },
  };
}

/** The first complete month ahead (or the partial one if it is the only one): the headline figures. */
export function nextMonth(months: readonly MonthOutlook[]) {
  return months.find((m) => !m.parziale) ?? months[0] ?? null;
}

const num = (v: number) => new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v);

/** One sentence on which model was learned and why. */
export function modelSentence(m: ModelSummary): string {
  if (m.motivo) return tCoordinator('tr.tooShort', { days: m.giorni_storico });
  const errors = tCoordinator('tr.errors', { holt: num(m.mae_holt ?? 0), mean: num(m.mae_media ?? 0) });
  return m.modello === 'holt' ? tCoordinator('tr.holt', { days: m.giorni_storico, errors }) : tCoordinator('tr.mean', { errors });
}

/** What the month's forecast surplus means for the coordinator. */
export function surplusAdvice(surplus: number): string {
  if (surplus > 0) return tCoordinator('tr.adviceOver');
  if (surplus < 0) return tCoordinator('tr.adviceUnder');
  return tCoordinator('tr.balanced');
}
