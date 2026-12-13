import { locale } from '../../../../../core/i18n';
import { tCoordinator } from '../../../coordinator.i18n';
import { AvatarStackComponent } from '../../../../../shared/ui/avatar-stack/avatar-stack.component';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Tag } from 'primeng/tag';
import { AppIconComponent } from '../../../../../shared/ui/app-icon/app-icon.component';
import type { PickupPoint } from '../../../../donations/data-access/coordinator-donations.model';
import { POINT_STATUS, capacityBar, pointPhoto, pointStatus, shortages } from '../../../data-access/points.logic';

/** One pickup point in the list: photo, status, capacity and key figures. */
@Component({
  selector: 'app-point-card',
  imports: [AvatarStackComponent, Tag, AppIconComponent],
  templateUrl: './point-card.component.html',
  styleUrl: './point-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PointCardComponent {
  protected readonly tx = tCoordinator;
  readonly point = input.required<PickupPoint>();
  readonly selected = input(false);
  readonly choose = output<void>();

  protected readonly photo = computed(() => pointPhoto(this.point()));
  protected readonly status = computed(() => POINT_STATUS[pointStatus(this.point())]);
  protected readonly bar = computed(() => capacityBar(this.point()));
  protected readonly missing = computed(() => shortages(this.point()).slice(0, 2));
  protected readonly shifts = computed(() => {
    const p = this.point();
    return { covered: p.turni_7g_coperti, total: p.turni_7g_coperti + p.turni_7g_scoperti };
  });

  protected kg(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' kg';
  }
}
