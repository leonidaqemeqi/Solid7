import { locale } from '../../../../core/i18n';
import { tDonor } from '../../donor.i18n';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { Message } from 'primeng/message';
import { Skeleton } from 'primeng/skeleton';
import { Subject, catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';
import { accountPaths } from '../../../../core/config/site-paths';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { categoryImage, categoryLabel } from '../../../donations/data-access/coordinator-donations.logic';
import { DonorDashboardService } from '../../data-access/dashboard.service';
import { deliveryLine, initials, stepViews, when } from '../../data-access/journey.logic';
import type { DonationJourney } from '../../data-access/journey.model';

type Load = { state: 'loading' | 'error' | 'missing' } | { state: 'ready'; data: DonationJourney };
const SHOWN = 6;

/** A donor follows one donation from the offer to the families who received it. */
@Component({
  imports: [RouterLink, ButtonDirective, Message, Skeleton, AppIconComponent],
  templateUrl: './donation-journey.component.html',
  styleUrl: './donation-journey.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DonationJourneyComponent {
  protected readonly tx = tDonor;
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(DonorDashboardService);
  protected readonly back = accountPaths.myDonations;
  protected readonly reload = new Subject<void>();
  protected readonly all = signal(false);

  protected readonly load = toSignal(
    combineLatest([this.route.paramMap, this.reload.pipe(startWith(undefined))]).pipe(
      switchMap(([params]) =>
        this.api.journey(Number(params.get('id'))).pipe(
          map((data): Load => ({ state: 'ready', data })),
          catchError((e: { status?: number }) => of<Load>({ state: e.status === 404 ? 'missing' : 'error' })),
          startWith<Load>({ state: 'loading' }),
        ),
      ),
    ),
    { initialValue: { state: 'loading' } as Load },
  );
  protected readonly journey = computed(() => { const l = this.load(); return l.state === 'ready' ? l.data : null; });
  protected readonly steps = computed(() => { const j = this.journey(); return j ? stepViews(j) : []; });
  protected readonly deliveries = computed(() => {
    const list = this.journey()?.distribuzioni ?? [];
    return this.all() ? list : list.slice(-SHOWN);
  });
  protected readonly hidden = computed(() => Math.max(0, (this.journey()?.distribuzioni.length ?? 0) - SHOWN));

  protected readonly label = categoryLabel;
  protected readonly image = categoryImage;
  protected readonly initials = initials;
  protected readonly line = deliveryLine;
  protected day(iso: string) { return when(iso).date; }
  protected num(v: number) { return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v); }
}
