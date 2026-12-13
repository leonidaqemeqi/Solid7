import { locale } from '../../../../../core/i18n';
import { tCoordinator } from '../../../coordinator.i18n';
import { AvatarStackComponent } from '../../../../../shared/ui/avatar-stack/avatar-stack.component';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { Tag } from 'primeng/tag';
import { Timeline } from 'primeng/timeline';
import { accountPaths } from '../../../../../core/config/site-paths';
import { AppIconComponent } from '../../../../../shared/ui/app-icon/app-icon.component';
import { categoryImage, categoryLabel } from '../../../../donations/data-access/coordinator-donations.logic';
import type { CoordinatorOffer, PickupPoint } from '../../../../donations/data-access/coordinator-donations.model';
import { POINT_STATUS, capacityBar, pointPhoto, pointStatus } from '../../../data-access/points.logic';
import { coverage } from '../../../data-access/stocks.logic';

/** Everything about the selected point: stock, donations on the way, this week's shifts and recent activity. */
@Component({
  selector: 'app-point-detail',
  imports: [AvatarStackComponent, RouterLink, ButtonDirective, Tag, Timeline, AppIconComponent],
  templateUrl: './point-detail.component.html',
  styleUrl: './point-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PointDetailComponent {
  protected readonly tx = tCoordinator;
  readonly point = input.required<PickupPoint>();
  /** Accepted donations assigned to this point and not yet collected. */
  readonly incoming = input<readonly CoordinatorOffer[]>([]);

  protected readonly paths = accountPaths;
  protected readonly label = categoryLabel;
  protected readonly image = categoryImage;
  protected readonly photo = computed(() => pointPhoto(this.point()));
  protected readonly status = computed(() => POINT_STATUS[pointStatus(this.point())]);
  protected readonly shifts = computed(() => [...this.point().turni_7g]);
  protected readonly bar = computed(() => capacityBar(this.point()));
  protected readonly stock = computed(() =>
    [...this.point().giacenze]
      .map((l) => ({ ...l, pct: coverage(l) }))
      .sort((a, b) => a.pct - b.pct),
  );

  private readonly day = new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  protected date(iso: string) {
    return this.day.format(new Date(iso.slice(0, 10) + 'T00:00:00Z'));
  }

  protected kg(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' kg';
  }
}
