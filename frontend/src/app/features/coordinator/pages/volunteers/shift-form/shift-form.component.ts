import { tCoordinator } from '../../../coordinator.i18n';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { Select } from 'primeng/select';
import type { PickupPoint } from '../../../../donations/data-access/coordinator-donations.model';
import { availableFor, slot } from '../../../data-access/volunteers.logic';
import type { PlannedShift, RosterVolunteer } from '../../../data-access/volunteers.model';
import { VolunteersService } from '../../../data-access/volunteers.service';

const TASKS = () => tCoordinator('vo.tasks').split('|');

/** Plans a shift at a point, open to volunteers or directly assigned. */
@Component({
  selector: 'app-shift-form',
  imports: [ReactiveFormsModule, ButtonDirective, InputText, Message, Select],
  templateUrl: './shift-form.component.html',
  styleUrl: './shift-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShiftFormComponent {
  protected readonly tx = tCoordinator;
  private readonly api = inject(VolunteersService);
  readonly points = input.required<readonly PickupPoint[]>();
  readonly roster = input.required<readonly RosterVolunteer[]>();
  readonly shifts = input.required<readonly PlannedShift[]>();
  readonly today = input.required<string>();
  readonly created = output<PlannedShift>();
  readonly closed = output<void>();

  protected get tasks() { return TASKS(); }
  protected readonly form = new FormGroup({
    point: new FormControl<number | null>(null, Validators.required),
    day: new FormControl('', { nonNullable: true, validators: Validators.required }),
    start: new FormControl('09:00', { nonNullable: true }),
    end: new FormControl('12:00', { nonNullable: true }),
    task: new FormControl(TASKS()[0], { nonNullable: true, validators: [Validators.required, Validators.maxLength(80)] }),
    volunteer: new FormControl<number | null>(null),
  });
  protected readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly sent = signal(false);

  protected readonly pointOptions = computed(() => this.points().map((p) => ({ label: p.nome, value: p.id_punto })));
  protected readonly slotLabel = computed(() => slot(this.value().start ?? '', this.value().end ?? ''));
  protected readonly volunteerOptions = computed(() => {
    const v = this.value();
    return v.day && this.slotLabel()
      ? availableFor(this.roster(), this.shifts(), v.day, this.slotLabel()).map((r) => ({ label: r.nome, value: r.id_volontario }))
      : [];
  });
  protected readonly problems = computed(() => {
    const v = this.value();
    return {
      point: v.point ? '' : tCoordinator('vo.choosePoint'),
      day: !v.day ? tCoordinator('vo.chooseDate') : v.day < this.today() ? tCoordinator('vo.past') : '',
      slot: this.slotLabel() ? '' : tCoordinator('vo.endAfter'),
      task: (v.task ?? '').trim().length >= 2 ? '' : tCoordinator('vo.enterTask'),
    };
  });
  protected readonly ready = computed(() => Object.values(this.problems()).every((p) => !p));

  /** Called by the page each time the dialog opens. */
  reset(day: string, point: number | null) {
    this.form.reset({ point, day, start: '09:00', end: '12:00', task: TASKS()[0], volunteer: null });
    this.sent.set(false);
    this.error.set('');
  }

  protected submit() {
    this.sent.set(true);
    if (!this.ready() || this.busy()) return;
    const v = this.form.getRawValue();
    this.busy.set(true);
    this.error.set('');
    this.api.create({
      id_punto: v.point!, data_turno: v.day, fascia_oraria: this.slotLabel(), mansione: v.task.trim(),
      ...(v.volunteer ? { id_volontario: v.volunteer } : {}),
    }).subscribe({
      next: (s) => {
        this.busy.set(false);
        this.created.emit(s);
      },
      error: (e: { status?: number; error?: { detail?: unknown } }) => {
        this.busy.set(false);
        const d = e.error?.detail;
        this.error.set(typeof d === 'string' ? d : e.status === 422 ? tCoordinator('vo.checkFields') : tCoordinator('vo.notSaved'));
      },
    });
  }
}
