import { locale } from '../../../../core/i18n';
import { tDonor } from '../../donor.i18n';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { DataView } from 'primeng/dataview';
import { Drawer } from 'primeng/drawer';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { ProgressBar } from 'primeng/progressbar';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { Skeleton } from 'primeng/skeleton';
import { Tag } from 'primeng/tag';
import { Timeline } from 'primeng/timeline';
import { Tooltip } from 'primeng/tooltip';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import type { IconName } from '../../../../shared/ui/app-icon/icon-registry';
import { DonorDashboardService, Offer } from '../../data-access/dashboard.service';
import { categoryLabel, refusalText, storageLabel } from '../../../donations/data-access/coordinator-donations.logic';
import { accountPaths } from '../../../../core/config/site-paths';
import { AccountService } from '../../../../core/services/account.service';

type Severity = 'success' | 'secondary' | 'info' | 'warn' | 'danger' | 'contrast';
interface StatusMeta {
  label: string;
  plural: string;
  severity: Severity;
  icon: IconName;
  step: number;
}

/** Lifecycle shown in the detail drawer, in the order a donation moves through it. */
const STEPS = [
  { code: 'IN_ATTESA', get label() { return tDonor('md.s1'); }, get hint() { return tDonor('md.h1'); } },
  { code: 'ACCETTATA', get label() { return tDonor('md.s2'); }, get hint() { return tDonor('md.h2'); } },
  { code: 'RITIRATA_STOCCATA', get label() { return tDonor('md.s3'); }, get hint() { return tDonor('md.h3'); } },
  { code: 'DISTRIBUITA', get label() { return tDonor('md.s4'); }, get hint() { return tDonor('md.h4'); } },
] as const;

const DAY = 86_400_000;

@Component({
  imports: [PageHeaderComponent, 
    FormsModule,
    RouterLink,
    AppIconComponent,
    ButtonDirective,
    DataView,
    Drawer,
    IconField,
    InputIcon,
    InputText,
    Message,
    ProgressBar,
    Select,
    SelectButton,
    Skeleton,
    Tag,
    Timeline,
    Tooltip,
  ],
  templateUrl: './my-donations.component.html',
  styleUrl: './my-donations.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyDonationsComponent {
  protected readonly tx = tDonor;
  private api = inject(DonorDashboardService);
  protected user = inject(AccountService).user;
  protected paths = accountPaths;

  protected rows = signal<Offer[]>([]);
  protected state = signal<'loading' | 'ready' | 'error' | 'denied'>('loading');
  protected selected = signal<Offer | null>(null);

  // Filters
  protected query = signal('');
  protected status = signal('');
  protected period = signal('');
  protected category = signal('');
  protected point = signal('');
  protected order = signal<'new' | 'old' | 'qty' | 'expiry'>('new');
  protected first = signal(0);
  protected pageSize = signal(6);

  protected readonly meta: Record<string, StatusMeta> = {
    IN_ATTESA: { get label() { return tDonor('ss.waiting'); }, get plural() { return tDonor('ss.waiting'); }, severity: 'warn', icon: 'donation-boxes', step: 0 },
    ACCETTATA: { get label() { return tDonor('ss.accepted'); }, get plural() { return tDonor('ss.acceptedP'); }, severity: 'info', icon: 'partnerships', step: 1 },
    RITIRATA_STOCCATA: { get label() { return tDonor('ss.collected'); }, get plural() { return tDonor('ss.collectedP'); }, severity: 'secondary', icon: 'transportation', step: 2 },
    DISTRIBUITA: { get label() { return tDonor('ss.given'); }, get plural() { return tDonor('ss.givenP'); }, severity: 'success', icon: 'distribution', step: 3 },
    RIFIUTATA: { get label() { return tDonor('ss.refused'); }, get plural() { return tDonor('ss.refusedP'); }, severity: 'contrast', icon: 'close', step: -1 },
    SCADUTA: { get label() { return tDonor('ss.expired'); }, get plural() { return tDonor('ss.expiredP'); }, severity: 'danger', icon: 'close', step: -1 },
  };

  protected readonly periods = [
    { get label() { return tDonor('md.allPeriods'); }, value: '' },
    { get label() { return tDonor('md.d7'); }, value: '7' },
    { get label() { return tDonor('md.d30'); }, value: '30' },
    { get label() { return tDonor('md.d90'); }, value: '90' },
  ];
  protected readonly orders = [
    { get label() { return tDonor('md.newest'); }, value: 'new' },
    { get label() { return tDonor('md.oldest'); }, value: 'old' },
    { get label() { return tDonor('md.qtyDesc'); }, value: 'qty' },
    { get label() { return tDonor('md.soonest'); }, value: 'expiry' },
  ];

  protected count = (code: string) => this.rows().filter((o) => !code || o.stato === code).length;

  /** Status filter options with live counts; statuses with no donations are hidden, except "Tous". */
  protected statusOptions = computed(() => [
    { label: tDonor('md.all'), value: '', count: this.rows().length },
    ...Object.entries(this.meta)
      .map(([value, m]) => ({ label: m.plural, value, count: this.count(value) }))
      .filter((o) => o.count || o.value === this.status()),
  ]);

  protected stats = computed(() => {
    const rows = this.rows();
    const kg = rows.reduce((sum, o) => sum + o.quantita_kg, 0);
    const distributed = rows.filter((o) => o.stato === 'DISTRIBUITA');
    const active = rows.filter((o) => ['IN_ATTESA', 'ACCETTATA', 'RITIRATA_STOCCATA'].includes(o.stato));
    return {
      total: rows.length,
      kg: Math.round(kg * 10) / 10,
      active: active.length,
      distributed: distributed.length,
      distributedKg: Math.round(distributed.reduce((s, o) => s + o.quantita_kg, 0) * 10) / 10,
      share: rows.length ? Math.round((distributed.length / rows.length) * 100) : 0,
    };
  });

  protected categories = computed(() =>
    [...new Set(this.rows().map((o) => o.categoria))].sort().map((c) => ({ label: categoryLabel(c), value: c })),
  );
  protected points = computed(() =>
    [...new Set(this.rows().map((o) => this.location(o)))].sort().map((p) => ({ label: p, value: p })),
  );

  protected hasFilters = computed(
    () => !!(this.query() || this.status() || this.period() || this.category() || this.point()),
  );

  protected filtered = computed(() => {
    const from = this.period() ? new Date(Date.now() - Number(this.period()) * DAY).toLocaleDateString('sv-SE') : '';
    const q = this.query().trim().toLocaleLowerCase();
    const sorters: Record<string, (a: Offer, b: Offer) => number> = {
      new: (a, b) => b.data_ricezione.localeCompare(a.data_ricezione) || b.id_donazione - a.id_donazione,
      old: (a, b) => a.data_ricezione.localeCompare(b.data_ricezione) || a.id_donazione - b.id_donazione,
      qty: (a, b) => b.quantita_kg - a.quantita_kg,
      expiry: (a, b) => a.data_scadenza.localeCompare(b.data_scadenza),
    };
    return this.rows()
      .filter(
        (o) =>
          (!this.status() || this.status() === o.stato) &&
          (!this.category() || o.categoria === this.category()) &&
          (!this.point() || this.location(o) === this.point()) &&
          (!from || o.data_ricezione.slice(0, 10) >= from) &&
          (!q ||
            [o.id_donazione, o.categoria, o.descrizione_prodotto].join(' ').toLocaleLowerCase().includes(q)),
      )
      .sort(sorters[this.order()]);
  });

  /** Lifecycle for the open drawer: each step is done, current or still to come. */
  protected timeline = computed(() => {
    const o = this.selected();
    if (!o) return [];
    const reached = this.meta[o.stato]?.step ?? 0;
    return STEPS.map((s, i) => ({
      ...s,
      state: ['SCADUTA', 'RIFIUTATA'].includes(o.stato) ? (i === 0 ? 'done' : 'todo') : i < reached ? 'done' : i === reached ? 'current' : 'todo',
    }));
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
    this.api.ownOffers().subscribe({
      next: (r) => {
        this.rows.set(r);
        this.first.set(0);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  protected reset() {
    for (const f of [this.query, this.status, this.period, this.category, this.point]) f.set('');
    this.order.set('new');
    this.first.set(0);
  }

  protected onPage(e: { first: number; rows: number }) {
    this.first.set(e.first);
    this.pageSize.set(e.rows);
  }

  protected location(o: Offer) {
    return o.nome_punto ?? (o.id_punto ? tDonor('md.pointNo', { n: o.id_punto }) : tDonor('md.noPoint'));
  }

  protected daysLeft(o: Offer) {
    const today = new Date(new Date().toLocaleDateString('sv-SE') + 'T00:00:00Z').getTime();
    return Math.round((new Date(o.data_scadenza.slice(0, 10) + 'T00:00:00Z').getTime() - today) / DAY);
  }

  /** A short expiry warning for donations still in progress, or null. */
  protected expiryHint(o: Offer): { label: string; severity: Severity } | null {
    if (!['IN_ATTESA', 'ACCETTATA', 'RITIRATA_STOCCATA'].includes(o.stato)) return null;
    const d = this.daysLeft(o);
    if (d < 0) return { label: tDonor('md.datePassed'), severity: 'danger' };
    if (d === 0) return { label: tDonor('md.expToday'), severity: 'danger' };
    if (d <= 3) return { label: tDonor('md.expIn', { n: d }), severity: 'warn' };
    return null;
  }

  protected readonly label = categoryLabel;
  protected readonly storage = storageLabel;
  protected readonly refusal = refusalText;

  protected photo(c: string) {
    return /Forno/.test(c)
      ? 'dashboard/bread.png'
      : /Latticini/.test(c)
        ? 'dashboard/milk.png'
        : /Verdura/.test(c)
          ? 'dashboard/crate.png'
          : /Igiene/.test(c)
            ? 'hygiene-card.webp'
            : /Cereali/.test(c)
              ? 'pantry-card.webp'
              : 'pantry.webp';
  }

  protected date(d: string) {
    return new Intl.DateTimeFormat(locale(), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(d.slice(0, 10) + 'T12:00:00Z'));
  }
}
