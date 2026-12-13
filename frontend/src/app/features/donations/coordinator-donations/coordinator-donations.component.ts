import { tDonations } from '../donations.i18n';
import { PageHeaderComponent } from '../../../shared/ui/page-header/page-header.component';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable, forkJoin, of, catchError, map } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { Skeleton } from 'primeng/skeleton';
import { Toast } from 'primeng/toast';
import { AccountService } from '../../../core/services/account.service';
import { accountPaths } from '../../../core/config/site-paths';
import { AppIconComponent } from '../../../shared/ui/app-icon/app-icon.component';
import { CoordinatorDonationsService } from '../data-access/coordinator-donations.service';
import type { CoordinatorOffer, PickupPoint, Stage } from '../data-access/coordinator-donations.model';
import { STAGES, categoryLabel, expiresSoon, rankPoints, stageOf, summary, today } from '../data-access/coordinator-donations.logic';
import { AssignmentPanelComponent } from './assignment-panel/assignment-panel.component';
import { DonationsTableComponent } from './donations-table/donations-table.component';
import { SummaryCardsComponent } from './summary-cards/summary-cards.component';

type Filter = Stage | '' | 'urgent';

/** Coordinator page: review offers, accept them and assign them to a pickup point. */
@Component({
  imports: [PageHeaderComponent, 
    FormsModule,
    RouterLink,
    AppIconComponent,
    ButtonDirective,
    IconField,
    InputIcon,
    InputText,
    Message,
    Select,
    SelectButton,
    Skeleton,
    Toast,
    AssignmentPanelComponent,
    DonationsTableComponent,
    SummaryCardsComponent,
  ],
  providers: [MessageService],
  templateUrl: './coordinator-donations.component.html',
  styleUrl: './coordinator-donations.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoordinatorDonationsComponent {
  protected readonly tx = tDonations;
  private readonly api = inject(CoordinatorDonationsService);
  private readonly toast = inject(MessageService);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  protected readonly user = inject(AccountService).user;
  protected readonly paths = accountPaths;
  protected readonly day = today();

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly offers = signal<CoordinatorOffer[]>([]);
  protected readonly points = signal<PickupPoint[]>([]);
  protected readonly pointsFailed = signal(false);
  protected readonly busy = signal(false);
  protected readonly selectedId = signal<number | null>(null);

  protected readonly filter = signal<Filter>('');
  protected readonly query = signal('');
  protected readonly category = signal('');
  protected readonly point = signal<number | null>(null);

  private readonly can = (p: string) => !!this.user()?.permissions?.includes(p);
  protected readonly canAccept = computed(() => this.can('donations.accept'));
  protected readonly canAssign = computed(() => this.can('donations.assign'));
  protected readonly canRefuse = computed(() => this.can('donations.refuse'));
  protected readonly canCreate = computed(() => this.can('donations.create'));

  protected readonly totals = computed(() => summary(this.offers(), this.day));

  protected readonly tabs = computed(() => {
    const count = (s: Stage) => this.offers().filter((o) => stageOf(o) === s).length;
    return [
      { label: tDonations('cd.all'), value: '' as Filter, count: this.offers().length },
      ...(Object.keys(STAGES) as Stage[])
        .map((s) => ({ label: STAGES[s].tab, value: s as Filter, count: count(s) }))
        .filter((t) => t.count || t.value === this.filter()),
      ...(this.filter() === 'urgent' ? [{ label: tDonations('cd.exp48'), value: 'urgent' as Filter, count: this.totals().expiring }] : []),
    ];
  });

  protected readonly categories = computed(() =>
    [...new Set(this.offers().map((o) => o.categoria))].sort().map((c) => ({ label: categoryLabel(c), value: c })),
  );
  protected readonly pointOptions = computed(() => this.points().map((p) => ({ label: p.nome, value: p.id_punto })));

  protected readonly visible = computed(() => {
    const q = this.query().trim().toLocaleLowerCase();
    const f = this.filter();
    return this.offers().filter(
      (o) =>
        (!f || (f === 'urgent' ? expiresSoon(o, this.day) : stageOf(o) === f)) &&
        (!this.category() || o.categoria === this.category()) &&
        (this.point() === null || o.id_punto_destinazione === this.point()) &&
        (!q || [o.id_donazione, o.descrizione_prodotto, o.nome_donatore, categoryLabel(o.categoria)].join(' ').toLocaleLowerCase().includes(q)),
    );
  });

  protected readonly selected = computed(
    () => this.offers().find((o) => o.id_donazione === this.selectedId()) ?? this.visible()[0] ?? null,
  );
  protected readonly ranked = computed(() => {
    const o = this.selected();
    return o ? rankPoints(o, this.points()) : [];
  });
  protected readonly hasFilters = computed(() => !!(this.filter() || this.query() || this.category() || this.point() !== null));

  constructor() {
    this.load();
  }

  protected load(keepSelection = false) {
    if (!keepSelection) this.state.set('loading');
    forkJoin({
      offers: this.api.offers(),
      points: this.api.points().pipe(
        map((points) => ({ points, failed: false })),
        catchError(() => of({ points: [] as PickupPoint[], failed: true })),
      ),
    }).subscribe({
      next: ({ offers, points }) => {
        this.offers.set(offers);
        this.points.set(points.points);
        this.pointsFailed.set(points.failed);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  protected select(id: number) {
    this.selectedId.set(id);
    if (matchMedia('(max-width: 1100px)').matches) {
      this.panel()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  protected setFilter(f: Filter) {
    this.filter.set(this.filter() === f && f !== '' ? '' : f);
  }

  protected reset() {
    this.filter.set('');
    this.query.set('');
    this.category.set('');
    this.point.set(null);
  }

  protected accept(units: number | undefined) {
    const o = this.selected();
    if (!o || this.busy()) return;
    this.run(this.api.accept(o.id_donazione, units), tDonations('cd.accepted'), tDonations('cd.choosePoint'), o.id_donazione);
  }

  protected assign(pointId: number) {
    const o = this.selected();
    if (!o || this.busy()) return;
    const name = this.points().find((p) => p.id_punto === pointId)?.nome ?? tDonations('cd.chosenPoint');
    this.run(this.api.assign(o.id_donazione, pointId), tDonations('cd.assigned'), tDonations('cd.plannedTo', { name }), o.id_donazione);
  }

  protected refuse(r: { motivo: string; nota: string }) {
    const o = this.selected();
    if (!o || this.busy()) return;
    this.run(this.api.refuse(o.id_donazione, r.motivo, r.nota), tDonations('cd.refused'), tDonations('cd.donorTold'), o.id_donazione);
  }

  /** Runs an action, shows the outcome and reloads the list; the row stays selected. */
  private run(request: Observable<unknown>, title: string, detail: string, id: number) {
    this.busy.set(true);
    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.selectedId.set(id);
        this.toast.add({ severity: 'success', summary: title, detail, life: 4000 });
        this.load(true);
      },
      error: (e: HttpErrorResponse) => {
        this.busy.set(false);
        const reason = typeof e.error?.detail === 'string' ? e.error.detail : tDonations('cd.later');
        this.toast.add({ severity: 'error', summary: tDonations('cd.impossible'), detail: reason, life: 6000 });
        if (e.status === 409) this.load(true);
      },
    });
  }
}
