import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { Message } from 'primeng/message';
import { Skeleton } from 'primeng/skeleton';
import { Tag } from 'primeng/tag';
import { Toast } from 'primeng/toast';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import type { CoordinatorOffer, PickupPoint } from '../../../donations/data-access/coordinator-donations.model';
import { CoordinatorDonationsService } from '../../../donations/data-access/coordinator-donations.service';
import { categoryLabel } from '../../../donations/data-access/coordinator-donations.logic';
import { arrivals, totals, visits } from '../../data-access/distributions.logic';
import type { DistributionResult, DistributionRow, Household } from '../../data-access/distributions.model';
import { DistributionsService } from '../../data-access/distributions.service';
import { ArrivalsPanelComponent } from './arrivals-panel/arrivals-panel.component';
import { DistributionFormComponent } from './distribution-form/distribution-form.component';

/** Coordinator page: receive donations into stock, give stock to anonymous households, review the last 30 days. */
@Component({
  imports: [PageHeaderComponent, ButtonDirective, Message, Skeleton, Tag, Toast, AppIconComponent, ArrivalsPanelComponent, DistributionFormComponent],
  templateUrl: './distributions.component.html',
  styleUrl: './distributions.component.scss',
  providers: [MessageService],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DistributionsComponent {
  private readonly donations = inject(CoordinatorDonationsService);
  private readonly api = inject(DistributionsService);
  private readonly toast = inject(MessageService);

  protected readonly state = signal<'loading' | 'ready' | 'error' | 'denied'>('loading');
  protected readonly points = signal<PickupPoint[]>([]);
  protected readonly offers = signal<CoordinatorOffer[]>([]);
  protected readonly rows = signal<DistributionRow[]>([]);
  protected readonly households = signal<Household[]>([]);
  protected readonly receiving = signal<number | null>(null);
  protected readonly receiveError = signal('');

  protected readonly summary = computed(() => totals(this.rows(), this.offers()));
  protected readonly waiting = computed(() => arrivals(this.offers()));
  protected readonly visits = computed(() => visits(this.rows()));
  protected readonly categoryLabel = categoryLabel;

  constructor() {
    this.load();
  }

  protected load(quiet = false) {
    if (!quiet) this.state.set('loading');
    forkJoin({
      points: this.donations.points(),
      offers: this.donations.offers(),
      rows: this.api.history(30),
      households: this.api.households(),
    }).subscribe({
      next: (r) => {
        this.points.set(r.points);
        this.offers.set(r.offers);
        this.rows.set(r.rows);
        this.households.set(r.households);
        this.state.set('ready');
      },
      error: (e: { status?: number }) => {
        if (!quiet) this.state.set(e.status === 403 ? 'denied' : 'error');
      },
    });
  }

  protected receive(o: CoordinatorOffer) {
    this.receiving.set(o.id_donazione);
    this.receiveError.set('');
    this.api.collect(o.id_donazione).subscribe({
      next: () => {
        this.receiving.set(null);
        this.toast.add({ severity: 'success', summary: 'Don réceptionné', detail: this.kg(o.quantita_kg) + ' ajoutés au stock.' });
        this.load(true);
      },
      error: (e: { error?: { detail?: unknown } }) => {
        this.receiving.set(null);
        const detail = e.error?.detail;
        this.receiveError.set(typeof detail === 'string' ? detail : 'Réception non enregistrée. Réessayez.');
      },
    });
  }

  protected saved(r: DistributionResult) {
    this.toast.add({ severity: 'success', summary: 'Distribution enregistrée',
      detail: `Foyer nº ${r.id_beneficiario_anonimo} · ${this.kg(r.kg_distribuiti)} · ≈ ${r.pasti_equivalenti} repas.` });
    this.load(true);
  }

  protected date(d: string) {
    return new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(d + 'T12:00:00'));
  }

  protected kg(v: number) {
    return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(v) + ' kg';
  }

  protected num(v: number) {
    return new Intl.NumberFormat('fr-FR').format(v);
  }
}
