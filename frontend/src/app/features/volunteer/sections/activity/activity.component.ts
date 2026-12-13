import { tVolunteer } from '../../volunteer.i18n';
import { locale } from '../../../../core/i18n';
import { ChangeDetectionStrategy, Component, input, signal, inject, computed } from '@angular/core';
import type { Activity } from '../../data-access/volunteer-dashboard.service';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
@Component({
  selector: 'b-volunteer-activity',
  imports: [AppIconComponent],
  templateUrl: './activity.component.html',
  styleUrl: './activity.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActivityComponent {
  protected readonly tx = tVolunteer;
  readonly events = input.required<Activity[]>();
  protected readonly all = signal(false);
  protected readonly labels = {
    get confirmed() { return tVolunteer('ac.confirmed'); },
    get completed() { return tVolunteer('ac.completed'); },
    get cancelled() { return tVolunteer('ac.cancelled'); },
  };
  protected date(value: string) {
    return new Intl.DateTimeFormat(locale(), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Europe/Rome',
    }).format(new Date(value.replace(' ', 'T') + 'Z'));
  }
}
