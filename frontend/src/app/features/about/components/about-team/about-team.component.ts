import { tAbout } from '../../about.i18n';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DialogService } from '../../../../core/services/dialog.service';
import { ORGANIZATION } from '../../../../core/tokens/organization.token';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { OrganicImageComponent } from '../../../../shared/ui/organic-image/organic-image.component';
import { SectionBadgeComponent } from '../../../../shared/ui/section-badge/section-badge.component';

@Component({
  selector: 'b-about-team',
  imports: [AppIconComponent, OrganicImageComponent, SectionBadgeComponent],
  templateUrl: './about-team.component.html',
  styleUrl: './about-team.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutTeamComponent {
  protected readonly tx = tAbout;
  private readonly dialogs = inject(DialogService);
  private readonly organization = inject(ORGANIZATION);

  protected meetTeam(): void {
    this.dialogs.open({
      title: tAbout('at.meet'),
      text: tAbout('at.dlgText'),
      links: [{ get label() { return tAbout('at.write'); }, href: `mailto:${this.organization.email}` }],
    });
  }
}
