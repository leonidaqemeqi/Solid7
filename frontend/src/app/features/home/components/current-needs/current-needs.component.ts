import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DialogService } from '../../../../core/services/dialog.service';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { SectionBadgeComponent } from '../../../../shared/ui/section-badge/section-badge.component';
import { weeklyNeeds } from '../../data/weekly-needs.data';
import { NeedCardComponent } from '../need-card/need-card.component';

@Component({
  selector: 'b-current-needs',
  imports: [AppIconComponent, NeedCardComponent, SectionBadgeComponent],
  templateUrl: './current-needs.component.html',
  styleUrl: './current-needs.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CurrentNeedsComponent {
  protected readonly dialogs = inject(DialogService);
  protected readonly needs = weeklyNeeds;
  protected readonly active = signal(0);
  protected readonly orderedNeeds = computed(() => {
    const start = this.active();
    return [...this.needs.slice(start), ...this.needs.slice(0, start)];
  });

  protected move(step: number): void {
    this.active.update((index) => (index + step + this.needs.length) % this.needs.length);
  }

  protected showNeeds(): void {
    const remaining = this.needs
      .map((need) => `${need.area} : ${need.target - need.current} ${need.unit} (${need.title})`)
      .join(' · ');
    this.dialogs.open({
      title: 'Besoins de la semaine',
      text: remaining + '. Ces besoins sont présentés à titre d’exemple.',
      links: [{ label: 'Revenir aux collectes', section: 'besoins' }],
    });
  }
}
