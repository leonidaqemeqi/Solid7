import { tActions } from '../../actions.i18n';
import { locale } from '../../../../core/i18n';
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
  protected readonly tx = tActions;
  protected readonly locale = locale;
  protected readonly dialogs = inject(DialogService);
  protected readonly metrics = communityImpact;
  protected readonly steps = processSteps;
  protected report() {
    this.dialogs.open({
      title: tActions('ax.reportTitle'),
      text: this.metrics
        .map(
          (m) =>
            m.value.toLocaleString(locale()) + ('suffix' in m ? m.suffix : '') + ' · ' + m.label,
        )
        .join('\n'),
    });
  }
}
