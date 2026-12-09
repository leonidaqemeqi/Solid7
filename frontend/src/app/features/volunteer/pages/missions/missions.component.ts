import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { AvatarStackComponent } from '../../../../shared/ui/avatar-stack/avatar-stack.component';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AccountService } from '../../../../core/services/account.service';
import { accountPaths } from '../../../../core/config/site-paths';
import { ProfileService } from '../../../account/data-access/profile.service';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import {
  categories,
  category,
  Mission,
  MissionsService,
  photos,
} from '../../data-access/missions.service';
import { CalendarComponent } from '../../sections/mission-calendar/calendar.component';

@Component({
  imports: [PageHeaderComponent, AvatarStackComponent, RouterLink, AppIconComponent, CalendarComponent],
  templateUrl: './missions.component.html',
  styleUrl: './missions.component.scss',
})
export class MissionsComponent {
  protected readonly accounts = inject(AccountService);
  private api = inject(MissionsService);
  private profiles = inject(ProfileService);
  protected readonly paths = accountPaths;
  protected categories = categories;
  protected category = category;
  protected photos = photos;
  protected rows = signal<Mission[]>([]);
  protected status = signal('loading');
  protected notice = signal('');
  protected busy = signal(0);
  protected availability = signal('Chargement…');
  protected query = signal('');
  protected point = signal('');
  protected day = signal('');
  protected type = signal('Toutes');
  protected page = signal(1);
  protected locations = computed(() => [...new Set(this.rows().map((x) => x.point))].sort());
  protected dates = computed(() => [...new Set(this.rows().map((x) => x.day))].sort());
  protected base = computed(() =>
    this.rows().filter(
      (m) =>
        (!this.point() || this.point() === m.point) &&
        (!this.day() || this.day() === m.day) &&
        (m.title + ' ' + m.point + ' ' + m.district)
          .toLocaleLowerCase()
          .includes(this.query().trim().toLocaleLowerCase()),
    ),
  );
  protected filtered = computed(() =>
    this.base().filter((m) => this.type() === 'Toutes' || category(m.title) === this.type()),
  );
  protected pages = computed(() => Math.max(1, Math.ceil(this.filtered().length / 6)));
  protected current = computed(() => Math.min(this.page(), this.pages()));
  protected shown = computed(() =>
    this.filtered().slice((this.current() - 1) * 6, this.current() * 6),
  );
  protected detail = signal(0);
  protected confirm = signal(0);
  protected counts(t: string) {
    return this.base().filter((x) => t === 'Toutes' || category(x.title) === t).length;
  }
  constructor() {
    this.load();
    if (this.accounts.user()?.permissions?.includes('profile.read'))
      this.profiles
        .get()
        .subscribe({
          next: (p) =>
            this.availability.set(
              p.weekdays.length
                ? p.weekdays
                    .map((d) => ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'][d - 1])
                    .join(' · ')
                : 'Disponibilités non renseignées',
            ),
          error: () => this.availability.set('Disponibilités indisponibles'),
        });
    else this.availability.set('Accès restreint');
  }
  protected load() {
    this.status.set('loading');
    this.api.get().subscribe({
      next: (r) => {
        this.rows.set(r);
        this.status.set('ready');
      },
      error: () => this.status.set('error'),
    });
  }
  protected selectDay(v: string) {
    this.day.set(v);
    this.page.set(1);
  }
  protected reset() {
    this.day.set('');
    this.point.set('');
    this.type.set('Toutes');
    this.query.set('');
    this.page.set(1);
  }
  protected date(v: string) {
    return new Intl.DateTimeFormat('fr-FR', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date(v + 'T12:00:00Z'));
  }
  protected favorite(m: Mission) {
    if (this.busy()) return;
    this.busy.set(m.id);
    this.api.favorite(m).subscribe({
      next: () => {
        this.rows.update((rows) =>
          rows.map((r) => (r.id === m.id ? { ...r, favorite: !r.favorite } : r)),
        );
        this.busy.set(0);
      },
      error: () => {
        this.notice.set('Impossible de modifier ce favori.');
        this.busy.set(0);
      },
    });
  }
  protected book(m: Mission) {
    if (this.busy()) return;
    this.busy.set(m.id);
    this.api.book(m.id).subscribe({
      next: () => {
        this.rows.update((r) => r.filter((x) => x.id !== m.id));
        this.notice.set('Réservation confirmée : ' + m.title + '.');
        this.confirm.set(0);
        this.busy.set(0);
      },
      error: (e) => {
        this.notice.set(e.error?.detail || 'Réservation impossible.');
        this.confirm.set(0);
        this.busy.set(0);
        this.load();
      },
    });
  }
}
