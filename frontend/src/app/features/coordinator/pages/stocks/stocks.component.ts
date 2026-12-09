import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { Message } from 'primeng/message';
import { Skeleton } from 'primeng/skeleton';
import type { PickupPoint } from '../../../donations/data-access/coordinator-donations.model';
import { CoordinatorDonationsService } from '../../../donations/data-access/coordinator-donations.service';
import { totals } from '../../data-access/stocks.logic';
import { PointStockComponent } from './point-stock/point-stock.component';
import { PriorityPanelComponent } from './priority-panel/priority-panel.component';

/** Coordinator page: stock by pickup point, shortages and what expires within 48 hours. */
@Component({
  imports: [ButtonDirective, Message, Skeleton, PointStockComponent, PriorityPanelComponent],
  templateUrl: './stocks.component.html',
  styleUrl: './stocks.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StocksComponent {
  private readonly api = inject(CoordinatorDonationsService);
  protected readonly state = signal<'loading' | 'ready' | 'error' | 'denied'>('loading');
  protected readonly points = signal<PickupPoint[]>([]);
  protected readonly totals = computed(() => totals(this.points()));

  constructor() {
    this.load();
  }

  protected load() {
    this.state.set('loading');
    this.api.points().subscribe({
      next: (points) => {
        this.points.set(points);
        this.state.set('ready');
      },
      error: (e: { status?: number }) => this.state.set(e.status === 403 ? 'denied' : 'error'),
    });
  }

  protected kg(v: number) {
    return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(v) + ' kg';
  }
}
