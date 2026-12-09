import { Component, input, output, signal } from '@angular/core';
import { Booking, formatDay, labels } from '../../data-access/bookings.service';
import { category, photos } from '../../data-access/missions.service';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
@Component({
  selector: 'b-booking-detail',
  imports: [AppIconComponent],
  templateUrl: './booking-detail.component.html',
  styleUrl: './booking-detail.component.scss',
})
export class BookingDetailComponent {
  readonly booking = input.required<Booking>();
  readonly editable = input(false);
  readonly busy = input(false);
  readonly cancel = output<void>();
  protected asking = signal('');
  protected date = formatDay;
  protected category = category;
  protected photos = photos;
  protected labels = labels;
}
