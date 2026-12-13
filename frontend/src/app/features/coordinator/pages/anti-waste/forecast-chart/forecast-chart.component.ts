import { locale } from '../../../../../core/i18n';
import { tCoordinator } from '../../../coordinator.i18n';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { UIChart } from 'primeng/chart';
import { TableModule } from 'primeng/table';
import type { Plugin } from 'chart.js';
import type { TrendSeries } from '../../../data-access/anti-waste.model';
import { chartPalette } from '../../../data-access/chart-palette';
import { type Measure, shortDay, weeklyChart } from '../../../data-access/trends.logic';

/** Weekly kg observed, then the learned forecast with its 80 % band (PrimeNG p-chart); a data table on request. */
@Component({
  selector: 'app-forecast-chart',
  imports: [UIChart, TableModule],
  templateUrl: './forecast-chart.component.html',
  styleUrl: './forecast-chart.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForecastChartComponent {
  protected readonly tx = tCoordinator;
  readonly series = input.required<TrendSeries>();
  readonly measure = input.required<Measure>();
  /** What is measured, e.g. « Besoin » — used in labels. */
  readonly label = input.required<string>();
  protected readonly showTable = signal(false);
  private readonly palette = chartPalette();
  protected readonly chart = computed(() => weeklyChart(this.series(), this.measure(), this.palette));
  protected readonly rows = computed(() => [
    ...this.series().storico.map((w) => ({ ...w, forecast: false, min: 0, max: 0 })),
    ...this.series().previsione.map((w) => ({ ...w, forecast: true })),
  ]);
  /** Dashed vertical line with « Dernière donnée » at the last observed week. */
  protected readonly plugins = computed<Plugin[]>(() => {
    const index = this.chart().lastObserved;
    const color = this.palette.text;
    return [{
      id: 'lastData',
      afterDatasetsDraw: (c) => {
        const x = index >= 0 ? c.scales['x']?.getPixelForValue(index) : undefined;
        if (x === undefined) return;
        const { top, bottom } = c.chartArea, ctx = c.ctx;
        ctx.save();
        ctx.strokeStyle = color; ctx.globalAlpha = 0.5; ctx.setLineDash([2, 3]);
        ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
        ctx.globalAlpha = 1; ctx.fillStyle = color; ctx.font = `11px ${this.palette.font}`;
        ctx.fillText(tCoordinator('fc.lastData'), x + 5, top + 10);
        ctx.restore();
      },
    }];
  });
  protected readonly day = shortDay;

  protected kg(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 }).format(v) + ' kg';
  }
}
