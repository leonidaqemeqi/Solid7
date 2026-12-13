import { locale } from '../../../../../core/i18n';
import { tCoordinator } from '../../../coordinator.i18n';
import { TableModule } from 'primeng/table';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { niceMax } from '../../../data-access/reports.logic';
import type { WeekFlow } from '../../../data-access/reports.model';

const W = 640, H = 230, LEFT = 44, RIGHT = 8, TOP = 12, BOTTOM = 28;

/** Weekly kg collected vs distributed: grouped bars on one axis, hover tooltip and a data table. */
@Component({
  selector: 'app-trend-chart',
  imports: [TableModule],
  templateUrl: './trend-chart.component.html',
  styleUrl: './trend-chart.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrendChartComponent {
  protected readonly tx = tCoordinator;
  readonly weeks = input.required<readonly WeekFlow[]>();
  protected readonly hovered = signal<number | null>(null);
  protected readonly showTable = signal(false);
  protected readonly box = { W, H, LEFT, TOP, bottom: H - BOTTOM };

  protected readonly max = computed(() => niceMax(Math.max(0, ...this.weeks().flatMap((w) => [w.kg_recuperati, w.kg_distribuiti]))));
  protected readonly ticks = computed(() => [0, 0.5, 1].map((f) => ({ value: this.max() * f, y: this.y(this.max() * f) })));
  protected readonly bars = computed(() => {
    const rows = this.weeks();
    const slot = (W - LEFT - RIGHT) / Math.max(rows.length, 1);
    const width = Math.max(3, Math.min(18, slot * 0.32));
    const every = Math.ceil(rows.length / 8);
    return rows.map((w, i) => {
      const center = LEFT + slot * i + slot / 2;
      return {
        week: w,
        slotX: LEFT + slot * i, slotW: slot, center,
        label: i % every === 0 ? this.day(w.settimana) : '',
        collected: this.path(center - width - 1, w.kg_recuperati, width),
        given: this.path(center + 1, w.kg_distribuiti, width),
      };
    });
  });
  protected readonly tip = computed(() => {
    const i = this.hovered();
    const b = i === null ? null : this.bars()[i];
    return b ? { ...b, left: (b.center / W) * 100 } : null;
  });

  private y(v: number) {
    return H - BOTTOM - (v / this.max()) * (H - BOTTOM - TOP);
  }

  /** A bar with 4 px rounded top corners, square on the baseline; empty when the value is 0. */
  private path(x: number, value: number, w: number) {
    const base = H - BOTTOM, top = this.y(value), h = base - top;
    if (h <= 0.5) return '';
    const r = Math.min(4, w / 2, h);
    return `M${x},${base}V${top + r}Q${x},${top} ${x + r},${top}H${x + w - r}Q${x + w},${top} ${x + w},${top + r}V${base}Z`;
  }

  protected day(iso: string) {
    return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' }).format(new Date(iso + 'T12:00:00'));
  }

  protected kg(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' kg';
  }

  protected axis(v: number) {
    return new Intl.NumberFormat(locale(), { notation: 'compact', maximumFractionDigits: 1 }).format(v);
  }
}
