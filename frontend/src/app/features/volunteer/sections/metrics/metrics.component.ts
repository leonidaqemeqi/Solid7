import { tVolunteer } from '../../volunteer.i18n';
import { ChangeDetectionStrategy, Component, input, signal, inject, computed } from '@angular/core';
import type { Dashboard } from '../../data-access/volunteer-dashboard.service';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
@Component({
  selector: 'b-volunteer-metrics',
  imports: [AppIconComponent],
  templateUrl: './metrics.component.html',
  styleUrl: './metrics.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MetricsComponent {
  protected readonly tx = tVolunteer;
  readonly data = input.required<Dashboard>();
  protected readonly items = computed(
    () =>
      [
        { get label() { return tVolunteer('vh.done'); }, value: this.data().completed, icon: 'food-collection' },
        { get label() { return tVolunteer('vh.verified'); }, value: this.data().verified_hours + ' h', icon: 'charity' },
        { get label() { return tVolunteer('vm.upcoming'); }, value: this.data().upcoming, icon: 'volunteers' },
      ] as const,
  );
}
