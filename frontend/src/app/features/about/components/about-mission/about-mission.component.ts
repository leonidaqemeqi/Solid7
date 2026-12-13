import { tAbout } from '../../about.i18n';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DialogService } from '../../../../core/services/dialog.service';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { SectionBadgeComponent } from '../../../../shared/ui/section-badge/section-badge.component';
import { missionGoals } from '../../data/about.data';

@Component({
  selector: 'b-about-mission',
  imports: [AppIconComponent, SectionBadgeComponent],
  templateUrl: './about-mission.component.html',
  styleUrl: './about-mission.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutMissionComponent {
  protected readonly tx = tAbout;
  private readonly dialogs = inject(DialogService);
  protected readonly goals = missionGoals;

  protected play(): void {
    this.dialogs.open({
      title: tAbout('am.dlgTitle'),
      text: tAbout('am.dlgText'),
      video: {
        source: 'media/notre-impact.webm',
        poster: 'images/hero-small.webp',
        captions: 'media/notre-impact.fr.vtt',
      },
      links: [{ get label() { return tAbout('am.results'); }, section: 'impact' }],
    });
  }
}
