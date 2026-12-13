import { tAbout } from '../../about.i18n';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { communityImpact } from '../../../../core/config/community-impact';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { AnimatedCounterComponent } from '../../../../shared/ui/animated-counter/animated-counter.component';

@Component({
  selector: 'b-about-impact',
  imports: [AppIconComponent, AnimatedCounterComponent],
  templateUrl: './about-impact.component.html',
  styleUrl: './about-impact.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutImpactComponent {
  protected readonly tx = tAbout;
  protected readonly metrics = communityImpact.map((metric) => ({
    icon: metric.icon,
    value: metric.value,
    get label() { return metric.label; },
    suffix: 'suffix' in metric ? metric.suffix : '',
  }));
}
