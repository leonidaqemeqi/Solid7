import { locale } from '../../../../../core/i18n';
import { tCoordinator } from '../../../coordinator.i18n';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputNumber } from 'primeng/inputnumber';
import { Message } from 'primeng/message';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { Textarea } from 'primeng/textarea';
import type { PickupPoint, StockLine } from '../../../../donations/data-access/coordinator-donations.model';
import { categoryLabel } from '../../../../donations/data-access/coordinator-donations.logic';
import { adjustProblem, deltaLabel, fmt, reasonsFor, stockAfter } from '../../../data-access/stock-adjust.logic';
import type { AdjustKind, AdjustResult } from '../../../data-access/stock-adjust.model';
import { StockAdjustService } from '../../../data-access/stock-adjust.service';

/** Corrects one stock line: remove lost or spoiled kg, or enter the quantity counted on the shelves. */
@Component({
  selector: 'app-stock-adjust',
  imports: [FormsModule, ButtonDirective, InputNumber, Message, Select, SelectButton, Textarea],
  templateUrl: './stock-adjust.component.html',
  styleUrl: './stock-adjust.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StockAdjustComponent {
  protected readonly locale = locale;
  protected readonly tx = tCoordinator;
  private readonly api = inject(StockAdjustService);
  readonly point = input.required<PickupPoint>();
  readonly line = input.required<StockLine>();
  readonly saved = output<AdjustResult>();
  readonly closed = output<void>();

  protected readonly kinds = [
    { get label() { return tCoordinator('sa.remove'); }, value: 'sortie' },
    { get label() { return tCoordinator('sa.count'); }, value: 'inventaire' },
  ];
  protected readonly kind = signal<AdjustKind>('sortie');
  protected readonly kg = signal<number | null>(null);
  protected readonly reason = signal<string | null>(null);
  protected readonly note = signal('');
  protected readonly busy = signal(false);
  protected readonly sent = signal(false);
  protected readonly error = signal('');

  protected readonly label = computed(() => categoryLabel(this.line().categoria));
  protected readonly before = computed(() => this.line().disponibile_kg);
  protected readonly reasons = computed(() => reasonsFor(this.kind()));
  protected readonly after = computed(() => stockAfter(this.before(), this.kind(), this.kg()));
  protected readonly problem = computed(() => adjustProblem(this.before(), this.kind(), this.kg(), this.reason(), this.note()));
  protected readonly fmt = fmt;
  protected readonly delta = deltaLabel;

  protected setKind(kind: AdjustKind) {
    this.kind.set(kind);
    this.kg.set(null);
    this.reason.set(kind === 'inventaire' ? 'inventaire' : null);
    this.sent.set(false);
  }

  protected submit() {
    this.sent.set(true);
    if (this.problem() || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.api
      .adjust({
        id_punto: this.point().id_punto, categoria: this.line().categoria, tipo: this.kind(),
        kg: this.kg()!, motivo: this.reason()!, nota: this.note().trim(),
      })
      .subscribe({
        next: (r) => {
          this.busy.set(false);
          this.saved.emit(r);
        },
        error: (e: HttpErrorResponse) => {
          this.busy.set(false);
          const d = e.error?.detail;
          this.error.set(typeof d === 'string' ? d : e.status === 403 ? tCoordinator('sa.denied') : tCoordinator('sa.later'));
        },
      });
  }
}
