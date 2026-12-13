import { tHome } from '../../home.i18n';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import type { Step } from '../../models/solidarity-step.model';

@Component({
  selector: 'b-solidarity-pillars',
  imports: [AppIconComponent],
  templateUrl: './solidarity-pillars.component.html',
  styleUrl: './solidarity-pillars.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SolidarityPillarsComponent {
  protected readonly tx = tHome;
  readonly items = input.required<readonly Step[]>();
}
