import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { OrganicImageComponent } from '../../../../shared/ui/organic-image/organic-image.component';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { SectionBadgeComponent } from '../../../../shared/ui/section-badge/section-badge.component';
import { DialogService } from '../../../../core/services/dialog.service';
import { communityImpact } from '../../../../core/config/community-impact';
import { processSteps } from '../../data/actions.data';
@Component({
  selector: 'b-action-results',
  imports: [OrganicImageComponent, AppIconComponent, SectionBadgeComponent],
  templateUrl: './action-results.component.html',
  styleUrl: './action-results.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActionResultsComponent {
  protected readonly dialogs = inject(DialogService);
  protected readonly metrics = communityImpact;
  protected readonly steps = processSteps;
  protected report() {
    this.dialogs.open({
      title: 'Notre rapport d’impact',
      text: this.metrics
        .map(
          (m) =>
            m.value.toLocaleString('fr-FR') + ('suffix' in m ? m.suffix : '') + ' · ' + m.label,
        )
        .join('\n'),
    });
  }
}
