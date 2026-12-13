import { locale } from '../../../../core/i18n';
import { tCoordinator } from '../../coordinator.i18n';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { MessageService } from 'primeng/api';
import { Dialog } from 'primeng/dialog';
import { Message } from 'primeng/message';
import { Skeleton } from 'primeng/skeleton';
import { Toast } from 'primeng/toast';
import { AccountService } from '../../../../core/services/account.service';
import { deltaLabel } from '../../data-access/stock-adjust.logic';
import type { AdjustResult } from '../../data-access/stock-adjust.model';
import { StockAdjustComponent } from './stock-adjust/stock-adjust.component';
import type { PickupPoint, StockLine } from '../../../donations/data-access/coordinator-donations.model';
import { CoordinatorDonationsService } from '../../../donations/data-access/coordinator-donations.service';
import { totals } from '../../data-access/stocks.logic';
import { PointStockComponent } from './point-stock/point-stock.component';
import { PriorityPanelComponent } from './priority-panel/priority-panel.component';

/** Coordinator page: stock by pickup point, shortages and what expires within 48 hours. */
@Component({
  imports: [PageHeaderComponent, ButtonDirective, Dialog, Message, Skeleton, Toast, PointStockComponent, PriorityPanelComponent, StockAdjustComponent],
  providers: [MessageService],
  templateUrl: './stocks.component.html',
  styleUrl: './stocks.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StocksComponent {
  protected readonly tx = tCoordinator;
  private readonly api = inject(CoordinatorDonationsService);
  protected readonly state = signal<'loading' | 'ready' | 'error' | 'denied'>('loading');
  protected readonly points = signal<PickupPoint[]>([]);
  protected readonly totals = computed(() => totals(this.points()));
  private readonly toast = inject(MessageService);
  private readonly user = inject(AccountService).user;
  protected readonly canAdjust = computed(() => !!this.user()?.permissions?.includes('stock.adjust'));
  /** The stock line being corrected, or null while the dialog is closed. */
  protected readonly editing = signal<{ point: PickupPoint; line: StockLine } | null>(null);
  protected readonly refresh = signal(0);

  constructor() {
    this.load();
  }

  protected saved(r: AdjustResult) {
    const e = this.editing();
    this.editing.set(null);
    this.refresh.update((n) => n + 1);
    this.toast.add({ severity: 'success', summary: tCoordinator('sk.corrected'),
      detail: `${e ? e.point.nome + ' : ' : ''}${this.kg(r.prima_kg)} → ${this.kg(r.dopo_kg)} (${deltaLabel(r.delta_kg)}).`, life: 5000 });
    this.load(true);
  }

  protected load(quiet = false) {
    if (!quiet) this.state.set('loading');
    this.api.points().subscribe({
      next: (points) => {
        this.points.set(points);
        this.state.set('ready');
      },
      error: (e: { status?: number }) => this.state.set(e.status === 403 ? 'denied' : 'error'),
    });
  }

  protected kg(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' kg';
  }
}
