import { tHome } from '../../home.i18n';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DialogService } from '../../../../core/services/dialog.service';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { OrganicImageComponent } from '../../../../shared/ui/organic-image/organic-image.component';
import { SectionBadgeComponent } from '../../../../shared/ui/section-badge/section-badge.component';

@Component({
  selector: 'b-home-community',
  imports: [AppIconComponent, OrganicImageComponent, SectionBadgeComponent],
  templateUrl: './community-section.component.html',
  styleUrl: './community-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommunitySectionComponent {
  protected readonly tx = tHome;
  protected readonly dialogs = inject(DialogService);
}
