import { locale } from '../../../../core/i18n';
import { tDonor } from '../../donor.i18n';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { Message } from 'primeng/message';
import { ProgressBar } from 'primeng/progressbar';
import { Select } from 'primeng/select';
import { Skeleton } from 'primeng/skeleton';
import { Tag } from 'primeng/tag';
import { Tooltip } from 'primeng/tooltip';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import type { IconName } from '../../../../shared/ui/app-icon/icon-registry';
import { accountPaths } from '../../../../core/config/site-paths';
import { AccountService } from '../../../../core/services/account.service';
import { DonorDashboardService, Offer } from '../../data-access/dashboard.service';
import { donorImpact, IMPACT_FACTORS } from '../../data-access/impact';

type MetricKey = 'donated' | 'distributed' | 'rescued' | 'meals';

@Component({
  imports: [PageHeaderComponent, FormsModule, RouterLink, AppIconComponent, ButtonDirective, Message, ProgressBar, Select, Skeleton, Tag, Tooltip],
  templateUrl: './impact.component.html',
  styleUrl: './impact.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DonorImpactComponent {
  protected readonly tx = tDonor;
  private api = inject(DonorDashboardService);
  protected user = inject(AccountService).user;
  protected paths = accountPaths;
  protected factors = IMPACT_FACTORS;

  private rows = signal<Offer[]>([]);
  protected state = signal<'loading' | 'ready' | 'error' | 'denied'>('loading');
  protected months = signal(6);
  protected data = computed(() => donorImpact(this.rows(), this.months()));

  protected readonly periods = [
    { get label() { return tDonor('db.m3'); }, value: 3 },
    { get label() { return tDonor('db.m6'); }, value: 6 },
    { get label() { return tDonor('db.m12'); }, value: 12 },
  ];

  protected readonly cards: readonly { key: MetricKey; label: string; unit: string; icon: IconName; hint?: string }[] = [
    { key: 'donated', get label() { return tDonor('im.donated'); }, unit: 'kg', icon: 'donation-boxes' },
    { key: 'distributed', get label() { return tDonor('db.cGiven'); }, unit: '', icon: 'distribution' },
    { key: 'rescued', get label() { return tDonor('im.wasteAvoided'); }, unit: 'kg', icon: 'sustainability', get hint() { return tDonor('im.wasteHint'); } },
    {
      key: 'meals',
      get label() { return tDonor('jr.mealsCap'); },
      unit: '',
      icon: 'meals',
      get hint() { return tDonor('im.mealsTip', { n: IMPACT_FACTORS.mealsPerKg }); },
    },
  ];

  constructor() {
    this.load();
  }

  protected load() {
    if (!this.user()?.permissions?.includes('donations.read_own')) {
      this.state.set('denied');
      return;
    }
    this.state.set('loading');
    this.api.ownOffers().subscribe({
      next: (r) => {
        this.rows.set(r);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  /** Formats kg, switching to tonnes from 1,000 kg. */
  protected weight(kg: number) {
    const fmt = (v: number, d: number) => new Intl.NumberFormat(locale(), { maximumFractionDigits: d }).format(v);
    return kg >= 1000 ? `${fmt(kg / 1000, 2)} t` : `${fmt(kg, 1)} kg`;
  }

  protected number(v: number) {
    return new Intl.NumberFormat(locale()).format(v);
  }

  protected periodLabel = computed(() => this.periods.find((p) => p.value === this.months())?.label.toLowerCase() ?? '');
}
