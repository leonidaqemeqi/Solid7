import { tVolunteer } from '../../volunteer.i18n';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AccountService } from '../../../../core/services/account.service';
import { accountPaths } from '../../../../core/config/site-paths';
import {
  Booking,
  BookingsService,
  formatDay,
  labels,
  Status,
} from '../../data-access/bookings.service';
import { category, categoryName, photos } from '../../data-access/missions.service';
import { BookingDetailComponent } from '../../sections/booking-detail/booking-detail.component';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
@Component({
  imports: [RouterLink, BookingDetailComponent, AppIconComponent],
  templateUrl: './bookings.component.html',
  styleUrl: './bookings.component.scss',
})
export class BookingsComponent {
  protected readonly tx = tVolunteer;
  private api = inject(BookingsService);
  protected accounts = inject(AccountService);
  protected paths = accountPaths;
  protected labels = labels;
  protected category = category;
  protected categoryName = categoryName;
  protected photos = photos;
  protected date = formatDay;
  protected rows = signal<Booking[]>([]);
  protected tab = signal<Status>('upcoming');
  protected key = signal('');
  protected state = signal('loading');
  protected notice = signal('');
  protected busy = signal(false);
  protected count = (s: Status) => this.rows().filter((b) => b.status === s).length;
  protected tabs = computed(() =>
    (Object.keys(labels) as Status[]).filter((s) => s !== 'past' || this.count(s)),
  );
  protected list = computed(() => {
    const items = this.rows().filter((b) => b.status === this.tab());
    return this.tab() === 'upcoming' ? items : items.reverse();
  });
  protected selected = computed(
    () => this.list().find((b) => b.key === this.key()) ?? this.list()[0],
  );
  protected metrics = computed(
    () =>
      [
        { get label() { return tVolunteer('bk.upcoming'); }, v: this.count('upcoming'), icon: 'food-collection' },
        { get label() { return tVolunteer('bk.completed'); }, v: this.count('completed'), icon: 'volunteers' },
        { get label() { return tVolunteer('bk.cancelled'); }, v: this.count('cancelled'), icon: 'close' },
        {
          get label() { return tVolunteer('vh.verified'); },
          v: this.rows().reduce((s, b) => s + b.verified_hours, 0) + ' h',
          icon: 'charity',
        },
      ] as const,
  );
  constructor() {
    this.load();
  }
  protected load() {
    this.state.set('loading');
    this.api.get().subscribe({
      next: (r) => {
        this.rows.set(r);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }
  protected cancel(b: Booking) {
    if (this.busy()) return;
    this.busy.set(true);
    this.api.cancel(b.id).subscribe({
      next: () => {
        this.notice.set(tVolunteer('bo.cancelled'));
        this.busy.set(false);
        this.load();
      },
      error: (e) => {
        this.notice.set(e.error?.detail || tVolunteer('bo.cancelFailed'));
        this.busy.set(false);
        this.load();
      },
    });
  }
  protected pick(b: Booking, details: HTMLElement) {
    this.key.set(b.key);
    if (matchMedia('(max-width: 860px)').matches) details.scrollIntoView({ block: 'start' });
  }
}
