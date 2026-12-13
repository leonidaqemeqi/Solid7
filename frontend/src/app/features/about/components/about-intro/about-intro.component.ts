import { tAbout } from '../../about.i18n';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { sitePaths } from '../../../../core/config/site-paths';
import { OrganicImageComponent } from '../../../../shared/ui/organic-image/organic-image.component';

@Component({
  selector: 'b-about-intro',
  imports: [RouterLink, OrganicImageComponent],
  templateUrl: './about-intro.component.html',
  styleUrl: './about-intro.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutIntroComponent {
  protected readonly tx = tAbout;
  protected readonly home = sitePaths.home;
}
