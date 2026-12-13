import { tCore } from '../../../core/i18n';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { sitePaths } from '../../../core/config/site-paths';
import { OrganicImageComponent } from '../organic-image/organic-image.component';

/**
 * Top of a public page (references 04–06): breadcrumb from the home page, badge, title whose last words
 * get the yellow brush underline, short text, actions (projected) and the organic photo with its green leaf.
 */
@Component({
  selector: 'b-site-hero',
  imports: [RouterLink, OrganicImageComponent],
  templateUrl: './site-hero.component.html',
  styleUrl: './site-hero.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteHeroComponent {
  protected readonly tCore = tCore;
  readonly crumb = input.required<string>();
  readonly badge = input('');
  readonly title = input.required<string>();
  /** Words after the title, underlined with the yellow brush. */
  readonly highlight = input('');
  readonly text = input('');
  readonly image = input.required<string>();
  readonly alt = input.required<string>();
  protected readonly home = sitePaths.home;
}
