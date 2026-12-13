import { locale } from '../../../../core/i18n';
import { tCoordinator } from '../../coordinator.i18n';
import { TableModule } from 'primeng/table';
import { Tag } from 'primeng/tag';
import { TableEmptyComponent } from '../../../../shared/ui/table-empty/table-empty.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subject, catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';
import { AccountService } from '../../../../core/services/account.service';
import { accountPaths } from '../../../../core/config/site-paths';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { categoryImage, categoryLabel, today } from '../../../donations/data-access/coordinator-donations.logic';
import { DASHBOARD_PERIODS, dashboardCards, splitAlerts } from '../../data-access/dashboard.logic';
import { range } from '../../data-access/reports.logic';
import type { ImpactReport } from '../../data-access/reports.model';
import { ReportsService } from '../../data-access/reports.service';

interface Offer {
  id_donazione: number;
  descrizione_prodotto: string | null;
  categoria: string;
  quantita_kg: number;
  stato: string;
  id_punto: number | null;
}
type Load<T> = { state: 'loading' | 'error' | 'denied' } | { state: 'ready'; data: T };

/** Coordinator home: live impact figures, stock alerts and donations still to place. */
@Component({
  imports: [TableModule, Tag, TableEmptyComponent, RouterLink, AppIconComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent {
  protected readonly tx = tCoordinator;
  protected readonly accounts = inject(AccountService);
  private readonly http = inject(HttpClient);
  private readonly reports = inject(ReportsService);
  protected readonly paths = accountPaths;
  protected readonly periods = DASHBOARD_PERIODS;
  protected readonly label = categoryLabel;
  protected readonly image = categoryImage;

  protected readonly point = signal<number | null>(null);
  protected readonly days = signal(7);
  protected readonly expiry = signal(false);
  protected readonly reload = new Subject<void>();

  protected readonly report = toSignal(
    combineLatest([toObservable(this.days), this.reload.pipe(startWith(undefined))]).pipe(
      switchMap(([days]) => {
        const { from, to } = range(today(), days);
        return this.reports.report(from, to).pipe(
          map((data): Load<ImpactReport> => ({ state: 'ready', data })),
          catchError((e: { status?: number }) => of<Load<ImpactReport>>({ state: e.status === 403 ? 'denied' : 'error' })),
          startWith<Load<ImpactReport>>({ state: 'loading' }),
        );
      }),
    ),
    { initialValue: { state: 'loading' } as Load<ImpactReport> },
  );
  private readonly data = computed(() => { const r = this.report(); return r.state === 'ready' ? r.data : null; });
  protected readonly locations = computed(() => this.data()?.per_punto.map((p) => ({ id: p.id_punto, name: p.nome })) ?? []);
  protected readonly cards = computed(() => { const d = this.data(); return d ? dashboardCards(d, this.point()) : []; });
  protected readonly stock = computed(() => splitAlerts(this.data()?.alert_scorte ?? [], this.point()));
  protected readonly visible = computed(() => (this.expiry() ? this.stock().expiring : this.stock().low));
  protected readonly periodNote = computed(() => (this.days() === 1 ? tCoordinator('db.vsYesterday') : tCoordinator('db.vsPrevious', { n: this.days() })));

  protected readonly donations = toSignal(
    this.reload.pipe(
      startWith(undefined),
      switchMap(() =>
        this.http.get<Offer[]>('/api/v1/donazioni', { params: { vista: 'coordinatore' } }).pipe(
          map((rows) => ({ rows: rows.filter((r) => !r.id_punto && ['ACCETTATA', 'IN_ATTESA'].includes(r.stato)), state: 'ready' })),
          catchError(() => of({ rows: [] as Offer[], state: 'error' })),
          startWith({ rows: [] as Offer[], state: 'loading' }),
        ),
      ),
    ),
    { initialValue: { rows: [] as Offer[], state: 'loading' } },
  );

  protected setPoint(value: string) {
    this.point.set(value ? +value : null);
  }

  protected num(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v);
  }

  protected jump(id: string) {
    document.getElementById(id)?.scrollIntoView({ block: 'start' });
  }
}
