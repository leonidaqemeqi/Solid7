import { tVolunteer } from '../../volunteer.i18n';
import { locale } from '../../../../core/i18n';
import { ChangeDetectionStrategy, Component, input, signal, inject, computed } from '@angular/core';
import type { Shift } from '../../data-access/volunteer-dashboard.service';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
@Component({
  selector: 'b-volunteer-shifts',
  imports: [AppIconComponent],
  templateUrl: './shift-list.component.html',
  styleUrl: './shift-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShiftListComponent {
  protected readonly tx = tVolunteer;
  readonly shifts = input.required<Shift[]>();
  readonly available = input(false);
  protected readonly all = signal(false);
  protected day(value: string) {
    return new Intl.DateTimeFormat(locale(), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date(value + 'T12:00:00Z'));
  }
  protected photo(title: string) {
    return /distribution/i.test(title)
      ? 'distribution.webp'
      : /tri|sort/i.test(title)
        ? 'packing.jpg'
        : 'harvest.jpg';
  }
}
