import { tDonor } from '../../donor.i18n';
import { TableModule } from 'primeng/table';
import { Tag } from 'primeng/tag';
import { TableEmptyComponent } from '../../../../shared/ui/table-empty/table-empty.component';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AccountService } from '../../../../core/services/account.service';
import { accountPaths } from '../../../../core/config/site-paths';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { DonorDashboardService, Offer, Need } from '../../data-access/dashboard.service';
@Component({
  imports: [TableModule, Tag, TableEmptyComponent, RouterLink, AppIconComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DonorDashboardComponent {
  protected readonly tx = tDonor;
  protected user = inject(AccountService).user;
  private api = inject(DonorDashboardService);
  protected paths = accountPaths;
  protected state = signal('loading');
  protected offers = signal<Offer[]>([]);
  protected needs = signal<Need[]>([]);
  protected months = signal(6);
  protected all = signal(false);
  protected allNeeds = signal(false);
  protected status: Record<string, string> = {
    get IN_ATTESA() { return tDonor('ss.waiting'); },
    get ACCETTATA() { return tDonor('ss.accepted'); },
    get RITIRATA_STOCCATA() { return tDonor('ss.collected'); },
    get DISTRIBUITA() { return tDonor('ss.given'); },
    get RIFIUTATA() { return tDonor('ss.refused'); },
    get SCADUTA() { return tDonor('ss.expired'); },
  };
  protected severity(stato: string) {
    return stato === 'RIFIUTATA' || stato === 'SCADUTA' ? 'danger' : stato === 'IN_ATTESA' ? 'warn'
      : stato === 'DISTRIBUITA' ? 'success' : 'info';
  }
  protected cards = computed(() => {
    const a = this.offers();
    return [
      { label: tDonor('db.cOffered'), value: a.length, icon: 'donation-boxes' },
      {
        label: tDonor('db.cProducts'),
        value: Number(a.reduce((n, r) => n + r.quantita_kg, 0).toFixed(2)) + ' kg',
        icon: 'food-baskets',
      },
      {
        label: tDonor('db.cAccepted'),
        value: a.filter((r) => ['ACCETTATA', 'RITIRATA_STOCCATA', 'DISTRIBUITA'].includes(r.stato))
          .length,
        icon: 'partnerships',
      },
      {
        label: tDonor('db.cGiven'),
        value: a.filter((r) => r.stato === 'DISTRIBUITA').length,
        icon: 'sustainability',
      },
    ] as const;
  });
  protected trend = computed(() => {
    const today = new Date(),
      len = this.months(),
      rows = this.offers();
    const count = (i: number) => {
      const month = new Date(Date.UTC(today.getFullYear(), today.getMonth() + i, 1))
        .toISOString()
        .slice(0, 7);
      return rows.filter((r) => r.data_ricezione?.startsWith(month)).length;
    };
    const values = Array.from({ length: len }, (_, i) => count(1 - len + i));
    const total = values.reduce((a, b) => a + b, 0);
    const previous = values.reduce((n, _, i) => n + count(1 - 2 * len + i), 0);
    const max = Math.max(...values, 1);
    const points = values
      .map((v, i) => (i * 300) / (len - 1) + ',' + (80 - (68 * v) / max))
      .join(' ');
    return { total, points, change: previous ? Math.round((total / previous - 1) * 100) : null };
  });
  constructor() {
    this.load();
  }
  protected load() {
    if (!this.user()?.permissions?.includes('donations.read_own')) {
      this.state.set('denied');
      return;
    }
    this.state.set('loading');
    this.api.read().subscribe({
      next: (v) => {
        this.offers.set(v.offers);
        this.needs.set(v.needs);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }
}
