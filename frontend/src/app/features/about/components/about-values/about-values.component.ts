import { tAbout } from '../../about.i18n';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { SectionBadgeComponent } from '../../../../shared/ui/section-badge/section-badge.component';
import { aboutValues } from '../../data/about.data';

@Component({
  selector: 'b-about-values',
  imports: [AppIconComponent, SectionBadgeComponent],
  templateUrl: './about-values.component.html',
  styleUrl: './about-values.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutValuesComponent {
  protected readonly tx = tAbout;
  protected readonly values = aboutValues;
  protected readonly active = signal(0);

  protected move(direction: number): void {
    this.active.update((index) => Math.min(this.values.length - 1, Math.max(0, index + direction)));
  }
}
