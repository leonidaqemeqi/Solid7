import { locale } from '../../../../../core/i18n';
import { tCoordinator } from '../../../coordinator.i18n';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputNumber } from 'primeng/inputnumber';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { capacityFloor, pointProblems } from '../../../data-access/settings.logic';
import type { PointSetting } from '../../../data-access/settings.model';
import { SettingsService } from '../../../data-access/settings.service';

/** Edit a pickup point's name, district and capacity, or add a new point. */
@Component({
  selector: 'app-point-settings',
  imports: [ReactiveFormsModule, ButtonDirective, InputNumber, InputText, Message],
  templateUrl: './point-settings.component.html',
  styleUrl: './point-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PointSettingsComponent {
  protected readonly tx = tCoordinator;
  private readonly api = inject(SettingsService);
  readonly points = input.required<readonly PointSetting[]>();
  readonly saved = output<string>();

  /** null = a new point. */
  protected readonly editing = signal<number | null>(null);
  protected readonly form = new FormGroup({
    nome: new FormControl('', { nonNullable: true }),
    quartiere: new FormControl('', { nonNullable: true }),
    capacita_max_kg: new FormControl<number | null>(null),
  });
  protected readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly sent = signal(false);

  protected readonly current = computed(() => this.points().find((p) => p.id_punto === this.editing()) ?? null);
  protected readonly floor = computed(() => capacityFloor(this.current()));
  protected readonly problems = computed(() => {
    const v = this.value();
    const others = this.points().filter((p) => p.id_punto !== this.editing()).map((p) => p.nome);
    return pointProblems({ nome: v.nome ?? '', quartiere: v.quartiere ?? '', capacita_max_kg: v.capacita_max_kg ?? null }, this.floor(), others);
  });
  protected readonly ready = computed(() => Object.values(this.problems()).every((p) => !p));
  protected readonly used = computed(() => {
    const p = this.current();
    return p ? Math.min(100, Math.round(((p.stock_kg + p.in_arrivo_kg) / p.capacita_max_kg) * 100)) : 0;
  });

  constructor() {
    // Start on the first point once the list arrives.
    effect(() => {
      const first = this.points()[0];
      if (this.editing() === null && first && !this.form.dirty && !this.creating) this.edit(first);
    });
  }

  private creating = false;

  protected edit(p: PointSetting) {
    this.creating = false;
    this.editing.set(p.id_punto);
    this.form.reset({ nome: p.nome, quartiere: p.quartiere, capacita_max_kg: p.capacita_max_kg });
    this.sent.set(false);
    this.error.set('');
  }

  protected add() {
    this.creating = true;
    this.editing.set(null);
    this.form.reset({ nome: '', quartiere: '', capacita_max_kg: 500 });
    this.sent.set(false);
    this.error.set('');
  }

  protected isCreating() {
    return this.editing() === null;
  }

  protected submit() {
    this.sent.set(true);
    if (!this.ready() || this.busy()) return;
    const v = this.form.getRawValue();
    const body = { nome: v.nome.trim(), quartiere: v.quartiere.trim(), capacita_max_kg: v.capacita_max_kg! };
    const id = this.editing();
    this.busy.set(true);
    this.error.set('');
    (id === null ? this.api.createPoint(body) : this.api.updatePoint(id, body)).subscribe({
      next: (p) => {
        this.busy.set(false);
        this.creating = false;
        this.editing.set(p.id_punto);
        this.form.markAsPristine();
        this.saved.emit(id === null ? tCoordinator('st.pointAdded', { name: p.nome }) : tCoordinator('st.pointSaved', { name: p.nome }));
      },
      error: (e: { status?: number; error?: { detail?: unknown } }) => {
        this.busy.set(false);
        const d = e.error?.detail;
        this.error.set(typeof d === 'string' ? d : e.status === 422 ? tCoordinator('st.checkFields') : tCoordinator('st.notSaved'));
      },
    });
  }

  protected kg(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' kg';
  }
}
