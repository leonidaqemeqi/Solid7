import { tHome } from '../../home.i18n';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import type { Need } from '../../models/food-need.model';

@Component({
  selector: 'b-need-card',
  imports: [AppIconComponent],
  templateUrl: './need-card.component.html',
  styleUrl: './need-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NeedCardComponent {
  protected readonly tx = tHome;
  readonly need = input.required<Need>();
  readonly contribute = output<Need>();
  protected readonly percentage = computed(() => {
    const { current, target } = this.need();
    return target > 0 ? Math.min(100, Math.max(0, Math.round((100 * current) / target))) : 0;
  });
}
