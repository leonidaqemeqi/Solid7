import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { appIcons, type IconName, type IconSize } from './icon-registry';

@Component({
  selector: 'app-icon',
  templateUrl: './app-icon.component.html',
  styleUrl: './app-icon.component.scss',
  host: { '[attr.data-size]': 'size()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppIconComponent {
  readonly name = input.required<IconName>();
  readonly size = input<IconSize>('inherit');
  readonly label = input<string>();

  protected readonly href = computed(() => {
    const [collection, icon] = appIcons[this.name()].split(':');
    return `icons/${collection}/${icon}.svg#icon`;
  });
}
