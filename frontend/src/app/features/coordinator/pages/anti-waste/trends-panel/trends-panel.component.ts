import { locale } from '../../../../../core/i18n';
import { tCoordinator } from '../../../coordinator.i18n';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { Message } from 'primeng/message';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { Skeleton } from 'primeng/skeleton';
import { TableModule } from 'primeng/table';
import { TableEmptyComponent } from '../../../../../shared/ui/table-empty/table-empty.component';
import { categoryLabel } from '../../../../donations/data-access/coordinator-donations.logic';
import type { TrendsReport } from '../../../data-access/anti-waste.model';
import { AntiWasteService } from '../../../data-access/anti-waste.service';
import { MONTHS, modelSentence, nextMonth, surplusAdvice } from '../../../data-access/trends.logic';
import { ForecastChartComponent } from '../forecast-chart/forecast-chart.component';
import { MonthChartComponent } from '../month-chart/month-chart.component';

/** Learned forecast of need and supply for the next months, by category, with a monthly surplus table. */
@Component({
  selector: 'app-trends-panel',
  imports: [FormsModule, ButtonDirective, Message, Select, SelectButton, Skeleton, TableModule, TableEmptyComponent, ForecastChartComponent, MonthChartComponent],
  templateUrl: './trends-panel.component.html',
  styleUrl: './trends-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrendsPanelComponent {
  protected readonly tx = tCoordinator;
  private readonly api = inject(AntiWasteService);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly report = signal<TrendsReport | null>(null);
  protected readonly months = signal(3);
  protected readonly category = signal<string | null>(null);
  protected readonly categories = computed(() => (this.report()?.categorie ?? []).map((c) => ({ label: categoryLabel(c), value: c })));
  protected readonly monthOptions = [...MONTHS];
  protected readonly modelSentence = modelSentence;
  protected readonly surplusAdvice = surplusAdvice;
  protected readonly nextMonth = nextMonth;

  constructor() {
    this.load();
  }

  protected load() {
    this.state.set('loading');
    this.api.trends(this.months(), this.category()).subscribe({
      next: (r) => {
        this.report.set(r);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  protected setMonths(v: number) {
    this.months.set(v);
    this.load();
  }

  protected setCategory(v: string | null) {
    this.category.set(v ?? null);
    this.load();
  }

  protected kg(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 }).format(v) + ' kg';
  }

  protected month(iso: string, partial: boolean, from: string) {
    const name = new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric' }).format(new Date(iso + '-15T12:00:00'));
    return partial ? tCoordinator('tr.monthFrom', { month: name, day: new Date(from + 'T12:00:00').getDate() }) : name;
  }
}
