import { locale } from '../../../../../core/i18n';
import { tCoordinator } from '../../../coordinator.i18n';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputNumber } from 'primeng/inputnumber';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { AppIconComponent } from '../../../../../shared/ui/app-icon/app-icon.component';
import type { PickupPoint } from '../../../../donations/data-access/coordinator-donations.model';
import { categoryImage, categoryLabel } from '../../../../donations/data-access/coordinator-donations.logic';
import { available, householdLabel, lineProblems, meals } from '../../../data-access/distributions.logic';
import type { DistributionResult, Household, NewDistribution } from '../../../data-access/distributions.model';
import { DistributionsService } from '../../../data-access/distributions.service';

type Line = FormGroup<{ categoria: FormControl<string | null>; kg: FormControl<number | null> }>;
const line = (categoria: string | null = null) =>
  new FormGroup({ categoria: new FormControl(categoria), kg: new FormControl<number | null>(null) });

/** Records what one anonymous household received at a point. The API refuses more than the stock. */
@Component({
  selector: 'app-distribution-form',
  imports: [ReactiveFormsModule, ButtonDirective, InputNumber, InputText, Message, Select, SelectButton, AppIconComponent],
  templateUrl: './distribution-form.component.html',
  styleUrl: './distribution-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DistributionFormComponent {
  protected readonly tx = tCoordinator;
  private readonly api = inject(DistributionsService);
  readonly points = input.required<readonly PickupPoint[]>();
  readonly households = input.required<readonly Household[]>();
  readonly saved = output<DistributionResult>();

  protected readonly form = new FormGroup({
    point: new FormControl<number | null>(null, Validators.required),
    mode: new FormControl<'new' | 'existing'>('new', { nonNullable: true }),
    household: new FormControl<number | null>(null),
    size: new FormControl<number | null>(1),
    age: new FormControl<string | null>(null),
    district: new FormControl('', { nonNullable: true }),
    lines: new FormArray<Line>([line()]),
  });
  protected readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly sent = signal(false);
  protected readonly modes = [{ get label() { return tCoordinator('df.newHousehold'); }, value: 'new' }, { get label() { return tCoordinator('df.knownHousehold'); }, value: 'existing' }];
  protected readonly ages = ['18-30', '31-45', '46-64', '65+'].map((a) => ({ get label() { return tCoordinator('df.years', { age: a }); }, value: a }));

  protected readonly pointOptions = computed(() =>
    this.points().map((p) => ({ label: tCoordinator('df.pointStock', { point: p.nome, kg: this.kg(p.stock_kg) }), value: p.id_punto, disabled: p.stock_kg <= 0 })));
  protected readonly householdOptions = computed(() =>
    this.households().map((h) => ({ label: householdLabel(h), value: h.id_beneficiario_anonimo })));
  protected readonly point = computed(() => this.points().find((p) => p.id_punto === this.value().point));
  protected readonly categories = computed(() =>
    (this.point()?.giacenze ?? []).filter((g) => g.disponibile_kg > 0)
      .map((g) => ({ label: `${categoryLabel(g.categoria)} · ${this.kg(g.disponibile_kg)}`, value: g.categoria })));
  protected readonly problems = computed(() =>
    lineProblems((this.value().lines ?? []).map((l) => ({ categoria: l.categoria ?? null, kg: l.kg ?? null })), this.point()));
  protected readonly householdProblem = computed(() => {
    const v = this.value();
    if (v.mode === 'existing') return v.household ? '' : tCoordinator('df.chooseHouseholdError');
    return v.size && v.size >= 1 && v.size <= 20 ? '' : tCoordinator('df.peopleError');
  });
  protected readonly total = computed(() => (this.value().lines ?? []).reduce((s, l) => s + (l.kg ?? 0), 0));
  protected readonly ready = computed(() =>
    !!this.value().point && !this.householdProblem() && this.problems().every((p) => !p));

  protected readonly categoryImage = categoryImage;
  protected readonly maxFor = (c: string | null | undefined) => (c ? available(this.point(), c) : undefined);
  protected readonly meals = meals;

  constructor() {
    // Default to the first point that has something to give.
    effect(() => {
      if (this.form.controls.point.value === null) {
        const first = this.points().find((p) => p.stock_kg > 0);
        if (first) this.form.controls.point.setValue(first.id_punto);
      }
    });
    // Another point has other stock: start its lines again.
    this.form.controls.point.valueChanges.subscribe(() => this.resetLines());
  }

  protected get lines() {
    return this.form.controls.lines;
  }

  protected add() {
    const used = new Set(this.lines.controls.map((c) => c.value.categoria));
    this.lines.push(line(this.categories().find((c) => !used.has(c.value))?.value ?? null));
  }

  protected remove(i: number) {
    this.lines.removeAt(i);
  }

  protected submit() {
    this.sent.set(true);
    if (!this.ready() || this.busy()) return;
    const v = this.form.getRawValue();
    const body: NewDistribution = {
      id_punto: v.point!,
      righe: v.lines.map((l) => ({ categoria: l.categoria!, kg_distribuiti: l.kg! })),
      ...(v.mode === 'existing'
        ? { id_beneficiario_anonimo: v.household! }
        : { nuovo_beneficiario: { componenti_nucleo: v.size!, ...(v.age ? { fascia_eta: v.age } : {}),
            ...(v.district.trim() ? { quartiere_residenza: v.district.trim() } : {}) } }),
    };
    this.busy.set(true);
    this.error.set('');
    this.api.create(body).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.sent.set(false);
        this.form.patchValue({ mode: 'new', household: null, size: 1, age: null, district: '' });
        this.resetLines();
        this.saved.emit(r);
      },
      error: (e: { status?: number; error?: { detail?: unknown } }) => {
        this.busy.set(false);
        const detail = e.error?.detail;
        this.error.set(typeof detail === 'string' ? detail
          : e.status === 422 ? tCoordinator('df.checkForm')
          : tCoordinator('df.notSaved'));
      },
    });
  }

  private resetLines() {
    this.lines.clear();
    this.lines.push(line());
    this.sent.set(false);
  }

  protected kg(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' kg';
  }
}
