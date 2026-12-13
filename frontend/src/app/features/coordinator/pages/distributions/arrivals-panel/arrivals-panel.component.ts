import { locale } from '../../../../../core/i18n';
import { tCoordinator } from '../../../coordinator.i18n';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { AppIconComponent } from '../../../../../shared/ui/app-icon/app-icon.component';
import type { CoordinatorOffer, PickupPoint } from '../../../../donations/data-access/coordinator-donations.model';
import { categoryImage, categoryLabel } from '../../../../donations/data-access/coordinator-donations.logic';

/** Donations assigned to a point and on their way: receiving one adds its kg to that point's stock. */
@Component({
  selector: 'app-arrivals-panel',
  imports: [ButtonDirective, AppIconComponent],
  templateUrl: './arrivals-panel.component.html',
  styleUrl: './arrivals-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArrivalsPanelComponent {
  protected readonly tx = tCoordinator;
  readonly offers = input.required<readonly CoordinatorOffer[]>();
  readonly points = input.required<readonly PickupPoint[]>();
  readonly busyId = input<number | null>(null);
  readonly receive = output<CoordinatorOffer>();

  protected readonly categoryImage = categoryImage;
  protected readonly categoryLabel = categoryLabel;

  protected pointName(o: CoordinatorOffer) {
    return this.points().find((p) => p.id_punto === o.id_punto_destinazione)?.nome ?? tCoordinator('ar.unknownPoint');
  }

  protected kg(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' kg';
  }
}
