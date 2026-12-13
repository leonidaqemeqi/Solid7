import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { UIChart } from 'primeng/chart';
import type { MonthOutlook } from '../../../data-access/anti-waste.model';
import { chartPalette } from '../../../data-access/chart-palette';
import { monthlyChart } from '../../../data-access/trends.logic';

/** Forecast need and supply per month as grouped bars (PrimeNG p-chart). */
@Component({
  selector: 'app-month-chart',
  imports: [UIChart],
  template: `<p-chart type="bar" [data]="chart().data" [options]="chart().options" height="14rem"
    ariaLabel="Besoin et apports prévus par mois, en kilos ; le détail est dans le tableau" />`,
  styles: ':host{display:block}',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonthChartComponent {
  readonly months = input.required<readonly MonthOutlook[]>();
  private readonly palette = chartPalette();
  protected readonly chart = computed(() => monthlyChart(this.months(), this.palette));
}
