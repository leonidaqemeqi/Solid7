import { locale } from '../../../../core/i18n';
import { tDonations } from '../../donations.i18n';
import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import { LowerCasePipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputNumber } from 'primeng/inputnumber';
import { Message } from 'primeng/message';
import { ProgressBar } from 'primeng/progressbar';
import { RadioButton } from 'primeng/radiobutton';
import { Select } from 'primeng/select';
import { Textarea } from 'primeng/textarea';
import { Tag } from 'primeng/tag';
import type { CoordinatorOffer, RankedPoint } from '../../data-access/coordinator-donations.model';
import { HYGIENE, REFUSAL_REASONS, STAGES, categoryImage, categoryLabel, refusalText, stageOf, storageLabel } from '../../data-access/coordinator-donations.logic';

/** Details of the selected donation, with the accept and assign actions. */
@Component({
  selector: 'app-assignment-panel',
  imports: [FormsModule, LowerCasePipe, NgTemplateOutlet, ButtonDirective, InputNumber, Message, ProgressBar, RadioButton, Select, Tag, Textarea],
  templateUrl: './assignment-panel.component.html',
  styleUrl: './assignment-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssignmentPanelComponent {
  protected readonly tx = tDonations;
  readonly offer = input.required<CoordinatorOffer>();
  readonly points = input.required<readonly RankedPoint[]>();
  readonly pointsUnavailable = input(false);
  readonly busy = input(false);
  readonly canAccept = input(false);
  readonly canAssign = input(false);
  readonly canRefuse = input(false);
  readonly accept = output<number | undefined>();
  readonly assign = output<number>();
  readonly refuse = output<{ motivo: string; nota: string }>();

  protected readonly image = categoryImage;
  protected readonly label = categoryLabel;
  protected readonly storage = storageLabel;
  protected readonly refusal = refusalText;
  protected get reasons() { return Object.entries(REFUSAL_REASONS).map(([value, label]) => ({ value, label })); }
  protected readonly stageKey = computed(() => stageOf(this.offer()));
  protected readonly stage = computed(() => STAGES[this.stageKey()]);
  protected readonly hygiene = computed(() => this.offer().categoria === HYGIENE);

  /** The chosen point: resets to the current or recommended one whenever another donation is shown. */
  protected readonly chosen = linkedSignal(() => {
    const ranked = this.points();
    return (ranked.find((r) => r.current) ?? ranked.find((r) => r.recommended))?.point.id_punto ?? null;
  });
  protected readonly units = linkedSignal<CoordinatorOffer, number | null>({ source: this.offer, computation: () => null });
  /** The refusal form, closed again whenever another donation is shown. */
  protected readonly refusing = linkedSignal<CoordinatorOffer, boolean>({ source: this.offer, computation: () => false });
  protected readonly reason = linkedSignal<CoordinatorOffer, string | null>({ source: this.offer, computation: () => null });
  protected readonly note = linkedSignal<CoordinatorOffer, string>({ source: this.offer, computation: () => '' });
  protected readonly refusable = computed(() => ['review', 'assign', 'planned'].includes(this.stageKey()));
  protected readonly refusalReady = computed(() => !!this.reason() && (this.reason() !== 'autre' || !!this.note().trim()));

  protected readonly current = computed(() => this.points().find((r) => r.current)?.point ?? null);
  protected readonly unchanged = computed(() => this.chosen() === this.offer().id_punto_destinazione);

  protected fill(r: RankedPoint) {
    const max = r.point.capacita_max_kg || 1;
    return Math.min(100, Math.round(((r.point.stock_kg + r.point.in_arrivo_kg) / max) * 100));
  }

  protected kg(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' kg';
  }

  protected date(d: string | null) {
    return d
      ? new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
          new Date(d.slice(0, 10) + 'T12:00:00Z'),
        )
      : '—';
  }

  protected submitRefuse() {
    if (this.refusalReady()) this.refuse.emit({ motivo: this.reason()!, nota: this.note().trim() });
  }

  protected submitAccept() {
    if (this.hygiene() && !this.units()) return;
    this.accept.emit(this.hygiene() ? this.units()! : undefined);
  }
}
