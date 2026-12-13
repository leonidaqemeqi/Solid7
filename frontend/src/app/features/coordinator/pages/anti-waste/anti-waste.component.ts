import { locale } from '../../../../core/i18n';
import { tCoordinator } from '../../coordinator.i18n';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { Message } from 'primeng/message';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { Skeleton } from 'primeng/skeleton';
import { TableModule } from 'primeng/table';
import { Tag } from 'primeng/tag';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { TableEmptyComponent } from '../../../../shared/ui/table-empty/table-empty.component';
import { categoryLabel } from '../../../donations/data-access/coordinator-donations.logic';
import { HORIZONS, bars, outlookRows, riskWhen } from '../../data-access/anti-waste.logic';
import type { AntiWasteReport, LotAtRisk } from '../../data-access/anti-waste.model';
import { AntiWasteService } from '../../data-access/anti-waste.service';
import { TrendsPanelComponent } from './trends-panel/trends-panel.component';

/** Coordinator page: forecast need per point and category, and the food that will expire before it is given out. */
@Component({
  imports: [FormsModule, ButtonDirective, Message, Select, SelectButton, Skeleton, TableModule, Tag, AppIconComponent, PageHeaderComponent, TableEmptyComponent, TrendsPanelComponent],
  templateUrl: './anti-waste.component.html',
  styleUrl: './anti-waste.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AntiWasteComponent {
  protected readonly tx = tCoordinator;
  private readonly api = inject(AntiWasteService);
  protected readonly state = signal<'loading' | 'ready' | 'error' | 'denied'>('loading');
  protected readonly report = signal<AntiWasteReport | null>(null);
  protected readonly horizon = signal(7);
  protected readonly point = signal<number | null>(null);
  /** Every point, kept from the first unfiltered answer for the point filter. */
  protected readonly points = signal<{ label: string; value: number }[]>([]);
  protected readonly horizons = [...HORIZONS];
  protected readonly rows = computed(() => { const r = this.report(); return r ? outlookRows(r) : []; });
  protected readonly categoryLabel = categoryLabel;
  protected readonly bars = bars;

  constructor() {
    this.load();
  }

  protected load() {
    this.state.set('loading');
    this.api.report(this.horizon(), this.point()).subscribe({
      next: (r) => {
        if (this.point() === null) this.points.set(r.punti.map((p) => ({ label: p.nome, value: p.id_punto })));
        this.report.set(r);
        this.state.set('ready');
      },
      error: (e: { status?: number }) => this.state.set(e.status === 403 ? 'denied' : 'error'),
    });
  }

  protected setHorizon(value: number) {
    this.horizon.set(value);
    this.load();
  }

  protected setPoint(value: number | null) {
    this.point.set(value ?? null);
    this.load();
  }

  protected when(lot: LotAtRisk, r: AntiWasteReport) {
    return riskWhen(lot, r.riferimento);
  }

  protected kg(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' kg';
  }

  protected days(v: number) {
    return tCoordinator('aw.daysShort', { n: Math.round(v) });
  }

  protected date(d: string) {
    return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d + 'T12:00:00'));
  }
}
