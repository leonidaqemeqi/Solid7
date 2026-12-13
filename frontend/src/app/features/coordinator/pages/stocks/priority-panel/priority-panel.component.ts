import { locale } from '../../../../../core/i18n';
import { tCoordinator } from '../../../coordinator.i18n';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { ProgressBar } from 'primeng/progressbar';
import { Tag } from 'primeng/tag';
import { accountPaths } from '../../../../../core/config/site-paths';
import type { PickupPoint } from '../../../../donations/data-access/coordinator-donations.model';
import { categoryImage, categoryLabel } from '../../../../donations/data-access/coordinator-donations.logic';
import { coverage, expiring, shortages } from '../../../data-access/stocks.logic';

/** What needs action first: stock expiring within 48 h, then the deepest shortages. */
@Component({
  selector: 'app-priority-panel',
  imports: [RouterLink, ButtonDirective, ProgressBar, Tag],
  templateUrl: './priority-panel.component.html',
  styleUrl: './priority-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriorityPanelComponent {
  protected readonly tx = tCoordinator;
  readonly points = input.required<readonly PickupPoint[]>();
  protected readonly paths = accountPaths;
  protected readonly image = categoryImage;
  protected readonly label = categoryLabel;
  protected readonly coverage = coverage;
  protected readonly expiring = computed(() => expiring(this.points()).slice(0, 4));
  protected readonly shortages = computed(() => shortages(this.points()));

  protected kg(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' kg';
  }
}
