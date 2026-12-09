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
  readonly events = input.required<Activity[]>();
  protected readonly all = signal(false);
  protected readonly labels = {
    confirmed: 'Réservation confirmée',
    completed: 'Mission accomplie',
    cancelled: 'Réservation annulée',
  };
  protected date(value: string) {
    return new Intl.DateTimeFormat('fr-FR', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Europe/Rome',
    }).format(new Date(value.replace(' ', 'T') + 'Z'));
  }
}
