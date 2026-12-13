import { locale } from '../../../../core/i18n';
import { tCoordinator } from '../../coordinator.i18n';
import { TableModule } from 'primeng/table';
import { TableEmptyComponent } from '../../../../shared/ui/table-empty/table-empty.component';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { Message } from 'primeng/message';
import { SelectButton } from 'primeng/selectbutton';
import { Skeleton } from 'primeng/skeleton';
import { Tag } from 'primeng/tag';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import type { IconName } from '../../../../shared/ui/app-icon/icon-registry';
import { categoryLabel, today } from '../../../donations/data-access/coordinator-donations.logic';
import { PERIODS, delta, range, redistribution, toCsv } from '../../data-access/reports.logic';
import type { ImpactReport, ImpactTotals } from '../../data-access/reports.model';
import { ReportsService } from '../../data-access/reports.service';
import { CategoryChartComponent } from './category-chart/category-chart.component';
import { TrendChartComponent } from './trend-chart/trend-chart.component';

type Tile = { key: keyof ImpactTotals; label: string; icon: IconName; tone: string; unit: 'kg' | 'h' | '' };

/** Coordinator page: impact over a period, its trend, breakdowns by category and point, stock alerts, CSV export. */
@Component({
  imports: [TableModule, TableEmptyComponent, PageHeaderComponent, FormsModule, ButtonDirective, Message, SelectButton, Skeleton, Tag, AppIconComponent, CategoryChartComponent, TrendChartComponent],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportsComponent {
  protected readonly tx = tCoordinator;
  private readonly api = inject(ReportsService);
  protected readonly state = signal<'loading' | 'ready' | 'error' | 'denied'>('loading');
  protected readonly report = signal<ImpactReport | null>(null);
  protected readonly days = signal(30);
  protected readonly periods = PERIODS.map((p) => ({ get label() { return p.label; }, value: p.days }));
  protected readonly categoryLabel = categoryLabel;

  protected readonly tiles: Tile[] = [
    { key: 'kg_recuperati_totali', get label() { return tCoordinator('rp.tileCollected'); }, icon: 'food-collection', tone: 'green', unit: 'kg' },
    { key: 'kg_distribuiti', get label() { return tCoordinator('rp.tileGiven'); }, icon: 'distribution', tone: 'yellow', unit: 'kg' },
    { key: 'pasti_equivalenti_distribuiti', get label() { return tCoordinator('db.cardMeals'); }, icon: 'meals', tone: 'yellow', unit: '' },
    { key: 'famiglie_beneficiarie_attive', get label() { return tCoordinator('ds.householdsHelped'); }, icon: 'families', tone: 'green', unit: '' },
    { key: 'ore_volontariato_completate', get label() { return tCoordinator('db.cardHours'); }, icon: 'volunteers', tone: 'green', unit: 'h' },
    { key: 'co2_evitata_kg', get label() { return tCoordinator('rp.tileCo2'); }, icon: 'environment', tone: 'yellow', unit: 'kg' },
  ];
  protected readonly share = computed(() => {
    const k = this.report()?.kpi_impatto;
    return k ? redistribution(k.kg_recuperati_totali, k.kg_distribuiti) : 0;
  });

  constructor() {
    this.load();
  }

  protected load() {
    const { from, to } = range(today(), this.days());
    this.state.set('loading');
    this.api.report(from, to).subscribe({
      next: (r) => {
        this.report.set(r);
        this.state.set('ready');
      },
      error: (e: { status?: number }) => this.state.set(e.status === 403 ? 'denied' : 'error'),
    });
  }

  protected setDays(days: number) {
    this.days.set(days);
    this.load();
  }

  protected change(r: ImpactReport, key: keyof ImpactTotals) {
    return delta(r.kpi_impatto[key], r.periodo_precedente[key]);
  }

  protected value(v: number, unit: Tile['unit']) {
    const n = new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v);
    return unit ? `${n} ${unit}` : n;
  }

  protected date(d: string) {
    return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d + 'T12:00:00'));
  }

  protected download(r: ImpactReport) {
    const url = URL.createObjectURL(new Blob(['\ufeff' + toCsv(r)], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `rapport-buby-${r.periodo.dal}-${r.periodo.al}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  }
}
