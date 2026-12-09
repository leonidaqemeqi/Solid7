import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { categoryImage, categoryLabel } from '../../../../donations/data-access/coordinator-donations.logic';
import { niceMax } from '../../../data-access/reports.logic';
import type { CategoryFlow } from '../../../data-access/reports.model';

/** Kg collected and distributed per category, as paired horizontal bars with their values. */
@Component({
  selector: 'app-category-chart',
  templateUrl: './category-chart.component.html',
  styleUrl: './category-chart.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryChartComponent {
  readonly rows = input.required<readonly CategoryFlow[]>();
  protected readonly max = computed(() => niceMax(Math.max(0, ...this.rows().flatMap((r) => [r.kg_recuperati, r.kg_distribuiti]))));
  protected readonly label = categoryLabel;
  protected readonly image = categoryImage;

  protected width(v: number) {
    return (v / this.max()) * 100;
  }

  protected kg(v: number) {
    return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(v) + ' kg';
  }
}
