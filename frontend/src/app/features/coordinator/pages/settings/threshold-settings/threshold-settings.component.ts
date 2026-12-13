import { locale } from '../../../../../core/i18n';
import { tCoordinator } from '../../../coordinator.i18n';
import { TableModule } from 'primeng/table';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputNumber } from 'primeng/inputnumber';
import { Message } from 'primeng/message';
import { Select } from 'primeng/select';
import { Tag } from 'primeng/tag';
import { categoryImage, categoryLabel } from '../../../../donations/data-access/coordinator-donations.logic';
import { changedThresholds, thresholdState } from '../../../data-access/settings.logic';
import type { PointSetting, ThresholdSetting } from '../../../data-access/settings.model';
import { SettingsService } from '../../../data-access/settings.service';

/** Minimum stock per category at a point: below it the category shows as a shortage everywhere. */
@Component({
  selector: 'app-threshold-settings',
  imports: [TableModule, FormsModule, ButtonDirective, InputNumber, Message, Select, Tag],
  templateUrl: './threshold-settings.component.html',
  styleUrl: './threshold-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThresholdSettingsComponent {
  protected readonly tx = tCoordinator;
  private readonly api = inject(SettingsService);
  readonly points = input.required<readonly PointSetting[]>();
  readonly fallback = input.required<number>();
  readonly saved = output<string>();

  protected readonly pointId = signal<number | null>(null);
  protected readonly draft = signal<Record<string, number | null>>({});
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly label = categoryLabel;
  protected readonly image = categoryImage;

  protected readonly options = computed(() => this.points().map((p) => ({ label: p.nome, value: p.id_punto })));
  protected readonly point = computed(() => this.points().find((p) => p.id_punto === this.pointId()) ?? null);
  protected readonly changes = computed(() => {
    const p = this.point();
    return p ? changedThresholds(p.soglie, this.draft()) : [];
  });

  constructor() {
    effect(() => {
      if (this.pointId() === null && this.points()[0]) this.pointId.set(this.points()[0].id_punto);
    });
    // A new point or freshly saved values: start again from what is stored.
    effect(() => {
      const p = this.point();
      this.draft.set(Object.fromEntries((p?.soglie ?? []).map((s) => [s.categoria, s.soglia_minima_kg])));
    });
  }

  protected set(category: string, value: number | null) {
    this.draft.update((d) => ({ ...d, [category]: value }));
  }

  /** Untracked categories have no stock row yet: no state until a threshold is set for them. */
  protected state(row: ThresholdSetting) {
    const value = this.draft()[row.categoria] ?? null;
    if (!row.configurata && value === row.soglia_minima_kg) return null;
    const s = thresholdState(row.disponibile_kg, value);
    return s === 'short' ? { label: tCoordinator('st.short'), severity: 'danger' as const } : s === 'ok' ? { label: tCoordinator('st.enough'), severity: 'success' as const } : null;
  }

  protected save() {
    const p = this.point();
    if (!p || !this.changes().length || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.api.saveThresholds(p.id_punto, this.changes()).subscribe({
      next: () => {
        this.busy.set(false);
        this.saved.emit(tCoordinator('st.thresholdsSaved', { name: p.nome }));
      },
      error: (e: { error?: { detail?: unknown } }) => {
        this.busy.set(false);
        const d = e.error?.detail;
        this.error.set(typeof d === 'string' ? d : tCoordinator('st.thresholdsNotSaved'));
      },
    });
  }

  protected kg(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' kg';
  }
}
