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
  readonly data = input.required<Dashboard>();
  protected readonly items = computed(
    () =>
      [
        { label: 'Missions accomplies', value: this.data().completed, icon: 'food-collection' },
        { label: 'Heures vérifiées', value: this.data().verified_hours + ' h', icon: 'charity' },
        { label: 'Créneaux à venir', value: this.data().upcoming, icon: 'volunteers' },
      ] as const,
  );
}
