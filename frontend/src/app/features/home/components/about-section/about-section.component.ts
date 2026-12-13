import { tHome } from '../../home.i18n';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { OrganicImageComponent } from '../../../../shared/ui/organic-image/organic-image.component';
import { SectionBadgeComponent } from '../../../../shared/ui/section-badge/section-badge.component';
import { solidarityCycle } from '../../data/solidarity-cycle.data';

@Component({
  selector: 'b-home-about',
  imports: [AppIconComponent, OrganicImageComponent, SectionBadgeComponent],
  templateUrl: './about-section.component.html',
  styleUrl: './about-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutSectionComponent {
  protected readonly tx = tHome;
  protected readonly cycle = solidarityCycle;
}
