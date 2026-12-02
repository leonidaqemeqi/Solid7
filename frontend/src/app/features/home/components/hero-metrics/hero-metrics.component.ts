import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AnimatedCounterComponent } from '../../../../shared/ui/animated-counter/animated-counter.component';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';

import type { Metric } from '../../models/metric.model';

@Component({
  selector: 'b-metrics',
  imports: [AppIconComponent, AnimatedCounterComponent],
  templateUrl: './hero-metrics.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeroMetricsComponent {
  readonly items = input.required<readonly Metric[]>();
  readonly variant = input<'cards' | 'mini'>('cards');
}
