import { tActions } from '../../actions.i18n';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { OrganicImageComponent } from '../../../../shared/ui/organic-image/organic-image.component';
import { RouterLink } from '@angular/router';
import { sitePaths } from '../../../../core/config/site-paths';
@Component({
  selector: 'b-actions-intro',
  imports: [OrganicImageComponent, RouterLink],
  templateUrl: './actions-intro.component.html',
  styleUrl: './actions-intro.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActionsIntroComponent {
  protected readonly tx = tActions;
  protected readonly paths = sitePaths;
}
