import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AppIconComponent } from '../app-icon/app-icon.component';

import type { IconName } from '../app-icon/icon-registry';

@Component({
  selector: 'b-section-badge',
  imports: [AppIconComponent],
  templateUrl: './section-badge.component.html',
  host: { class: 'eyebrow' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SectionBadgeComponent {
  readonly icon = input<IconName>('sustainability');
}
