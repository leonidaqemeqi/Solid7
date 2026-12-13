import { tHome } from '../../home.i18n';
import { ChangeDetectionStrategy, Component, ElementRef, inject, viewChild } from '@angular/core';
import { communityEvents, type CommunityEvent } from '../../data/events.data';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { DialogService } from '../../../../core/services/dialog.service';

@Component({
  selector: 'b-home-events',
  imports: [AppIconComponent],
  templateUrl: './events-section.component.html',
  styleUrl: './events-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventsSectionComponent {
  protected readonly tx = tHome;
  protected readonly events = communityEvents;
  protected readonly agenda = viewChild.required<ElementRef<HTMLDialogElement>>('agenda');
  private readonly dialogs = inject(DialogService);

  protected details(event: CommunityEvent): void {
    this.dialogs.open({
      title: event.title,
      text: event.dateLabel + ' · ' + event.hours + ' · ' + event.venue + '. ' + event.summary,
    });
  }
}
