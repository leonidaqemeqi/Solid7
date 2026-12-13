import { tHome } from '../../home.i18n';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DialogService } from '../../../../core/services/dialog.service';
import { AnimatedCounterComponent } from '../../../../shared/ui/animated-counter/animated-counter.component';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { SectionBadgeComponent } from '../../../../shared/ui/section-badge/section-badge.component';
import { impactMetrics } from '../../data/impact.data';
import type { Metric } from '../../models/metric.model';

@Component({
  selector: 'b-home-impact',
  imports: [AnimatedCounterComponent, AppIconComponent, SectionBadgeComponent],
  templateUrl: './impact-section.component.html',
  styleUrl: './impact-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImpactSectionComponent {
  protected readonly tx = tHome;
  private readonly dialogs = inject(DialogService);
  protected readonly impact: readonly Metric[] = impactMetrics;

  protected showImpact(): void {
    this.dialogs.open({
      title: tHome('im.dlgTitle'),
      text: tHome('im.dlgText'),
      links: [{ get label() { return tHome('im.seeNeeds'); }, section: 'needs' }],
    });
  }
}
