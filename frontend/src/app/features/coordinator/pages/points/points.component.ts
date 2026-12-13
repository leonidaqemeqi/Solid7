import { locale } from '../../../../core/i18n';
import { tCoordinator } from '../../coordinator.i18n';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ButtonDirective } from 'primeng/button';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { Select } from 'primeng/select';
import { Skeleton } from 'primeng/skeleton';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import type { CoordinatorOffer, PickupPoint } from '../../../donations/data-access/coordinator-donations.model';
import { CoordinatorDonationsService } from '../../../donations/data-access/coordinator-donations.service';
import { type PointSort, districts, filterPoints, incomingOffers, overview } from '../../data-access/points.logic';
import { PointCardComponent } from './point-card/point-card.component';
import { PointDetailComponent } from './point-detail/point-detail.component';

/** Coordinator page: every pickup point with capacity, donations on the way, volunteer shifts and activity. */
@Component({
  imports: [PageHeaderComponent, FormsModule, ButtonDirective, IconField, InputIcon, InputText, Message, Select, Skeleton, AppIconComponent, PointCardComponent, PointDetailComponent],
  templateUrl: './points.component.html',
  styleUrl: './points.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PointsComponent {
  protected readonly tx = tCoordinator;
  private readonly api = inject(CoordinatorDonationsService);
  private readonly detail = viewChild<ElementRef<HTMLElement>>('detail');

  protected readonly state = signal<'loading' | 'ready' | 'error' | 'denied'>('loading');
  protected readonly points = signal<PickupPoint[]>([]);
  protected readonly offers = signal<CoordinatorOffer[]>([]);
  protected readonly query = signal('');
  protected readonly district = signal('');
  protected readonly sort = signal<PointSort>('free');
  private readonly chosenId = signal<number | null>(null);

  protected readonly sorts: { label: string; value: PointSort }[] = [
    { get label() { return tCoordinator('pt.sortFree'); }, value: 'free' },
    { get label() { return tCoordinator('pt.sortShortage'); }, value: 'shortage' },
    { get label() { return tCoordinator('pt.sortName'); }, value: 'name' },
  ];
  protected readonly districts = computed(() => districts(this.points()).map((d) => ({ label: d, value: d })));
  protected readonly visible = computed(() => filterPoints(this.points(), this.query(), this.district(), this.sort()));
  protected readonly summary = computed(() => overview(this.points(), this.offers()));
  /** The chosen point while it is visible, otherwise the first visible one. */
  protected readonly selected = computed(() => {
    const rows = this.visible();
    return rows.find((p) => p.id_punto === this.chosenId()) ?? rows[0] ?? null;
  });
  protected readonly incoming = computed(() => {
    const p = this.selected();
    return p ? incomingOffers(this.offers(), p.id_punto) : [];
  });

  constructor() {
    this.load();
  }

  protected load() {
    this.state.set('loading');
    forkJoin({ points: this.api.points(), offers: this.api.offers() }).subscribe({
      next: ({ points, offers }) => {
        this.points.set(points);
        this.offers.set(offers);
        this.state.set('ready');
      },
      error: (e: { status?: number }) => this.state.set(e.status === 403 ? 'denied' : 'error'),
    });
  }

  protected choose(p: PickupPoint) {
    this.chosenId.set(p.id_punto);
    // Below the two-column breakpoint the detail sits under the list: bring it into view.
    if (matchMedia('(max-width: 1100px)').matches) {
      const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      queueMicrotask(() => this.detail()?.nativeElement.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' }));
    }
  }

  protected clear() {
    this.query.set('');
    this.district.set('');
  }

  protected kg(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' kg';
  }
}
