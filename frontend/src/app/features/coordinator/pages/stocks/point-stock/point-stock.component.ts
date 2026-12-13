import { locale } from '../../../../../core/i18n';
import { tCoordinator } from '../../../coordinator.i18n';
import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { Message } from 'primeng/message';
import { ProgressBar } from 'primeng/progressbar';
import { SelectButton } from 'primeng/selectbutton';
import { TableModule } from 'primeng/table';
import { Tag } from 'primeng/tag';
import type { PickupPoint, StockLine } from '../../../../donations/data-access/coordinator-donations.model';
import { categoryImage, categoryLabel } from '../../../../donations/data-access/coordinator-donations.logic';
import { STATUS, alerts, coverage, lineStatus } from '../../../data-access/stocks.logic';
import { AdjustHistoryComponent } from '../adjust-history/adjust-history.component';

/** One pickup point at a time: capacity, then stock by category against its threshold. */
@Component({
  selector: 'app-point-stock',
  imports: [FormsModule, AdjustHistoryComponent, ButtonDirective, Message, ProgressBar, SelectButton, TableModule, Tag],
  templateUrl: './point-stock.component.html',
  styleUrl: './point-stock.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PointStockComponent {
  protected readonly tx = tCoordinator;
  readonly points = input.required<readonly PickupPoint[]>();
  readonly canAdjust = input(false);
  /** Bumped by the page after a correction, to reload the history. */
  readonly refresh = input(0);
  readonly correct = output<{ point: PickupPoint; line: StockLine }>();

  /** Starts on the point with the most alerts; keeps the choice while the list refreshes. */
  protected readonly selectedId = linkedSignal<readonly PickupPoint[], number | null>({
    source: this.points,
    computation: (points, previous) =>
      previous?.value != null && points.some((p) => p.id_punto === previous.value)
        ? previous.value
        : ([...points].sort((a, b) => alerts(b) - alerts(a))[0]?.id_punto ?? null),
  });

  protected readonly options = computed(() =>
    this.points().map((p) => {
      const n = alerts(p);
      return { label: p.nome, value: p.id_punto, note: n ? tCoordinator('sk.alerts', { n }) : 'OK' };
    }),
  );
  protected readonly point = computed(() => this.points().find((p) => p.id_punto === this.selectedId()) ?? null);

  protected readonly rows = computed(() =>
    (this.point()?.giacenze ?? []).map((l) => ({
      ...l,
      label: categoryLabel(l.categoria),
      image: categoryImage(l.categoria),
      coverage: coverage(l),
      status: STATUS[lineStatus(l)],
      statusKey: lineStatus(l),
    })),
  );

  protected readonly bar = computed(() => {
    const p = this.point();
    if (!p) return { stock: 0, incoming: 0 };
    const max = p.capacita_max_kg || 1;
    return { stock: Math.min(100, (p.stock_kg / max) * 100), incoming: Math.min(100, (p.in_arrivo_kg / max) * 100) };
  });

  protected kg(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' kg';
  }
}
