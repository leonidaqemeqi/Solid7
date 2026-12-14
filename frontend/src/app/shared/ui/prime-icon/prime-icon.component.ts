import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { IconData } from '@primeicons/core/types';

/**
 * One PrimeIcons line icon (the icon set of PrimeNG), drawn from its path data so the workspace menu
 * gets one consistent family of icons. Decorative: the text next to it carries the meaning.
 */
@Component({
  selector: 'app-prime-icon',
  template: `<svg [attr.viewBox]="icon().svg.viewBox" fill="none" aria-hidden="true" focusable="false">
    @for (node of icon().nodes; track $index) {
      <path [attr.d]="node[1]['d']" [attr.fill-rule]="node[1]['fill-rule'] ?? null" [attr.clip-rule]="node[1]['clip-rule'] ?? null" fill="currentColor" />
    }
  </svg>`,
  styles: `:host{display:inline-flex;width:var(--prime-icon-size,1.15rem);height:var(--prime-icon-size,1.15rem);flex:none}svg{width:100%;height:100%}`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrimeIconComponent {
  readonly icon = input.required<IconData>();
}
