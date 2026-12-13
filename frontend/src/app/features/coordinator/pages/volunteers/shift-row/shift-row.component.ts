import { locale } from '../../../../../core/i18n';
import { tCoordinator } from '../../../coordinator.i18n';
import { UserAvatarComponent } from '../../../../../shared/ui/user-avatar/user-avatar.component';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { Select } from 'primeng/select';
import { Tag } from 'primeng/tag';
import { SHIFT_STATE, availableFor, canAssign, canCancel, canComplete } from '../../../data-access/volunteers.logic';
import type { PlannedShift, RosterVolunteer } from '../../../data-access/volunteers.model';

/** One shift with the actions its state allows: assign a volunteer, validate attendance, cancel. */
@Component({
  selector: 'app-shift-row',
  imports: [UserAvatarComponent, FormsModule, ButtonDirective, Select, Tag],
  templateUrl: './shift-row.component.html',
  styleUrl: './shift-row.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShiftRowComponent {
  protected readonly tx = tCoordinator;
  readonly shift = input.required<PlannedShift>();
  readonly today = input.required<string>();
  readonly roster = input.required<readonly RosterVolunteer[]>();
  readonly shifts = input.required<readonly PlannedShift[]>();
  readonly busy = input(false);
  readonly assign = output<number>();
  readonly complete = output<void>();
  readonly cancel = output<void>();

  protected readonly chosen = signal<number | null>(null);
  protected readonly confirming = signal(false);
  protected readonly state = computed(() => SHIFT_STATE[this.shift().stato]);
  protected readonly assignable = computed(() => canAssign(this.shift(), this.today()));
  protected readonly completable = computed(() => canComplete(this.shift(), this.today()));
  protected readonly cancellable = computed(() => canCancel(this.shift(), this.today()));
  protected readonly options = computed(() => {
    const s = this.shift();
    const weekday = ((new Date(s.data_turno + 'T12:00:00').getDay() + 6) % 7) + 1;
    return availableFor(this.roster(), this.shifts(), s.data_turno, s.fascia_oraria)
      .map((v) => ({ label: v.nome + (v.giorni.includes(weekday) ? tCoordinator('vo.availableDay') : ''), value: v.id_volontario }));
  });

  protected hours(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' h';
  }
}
