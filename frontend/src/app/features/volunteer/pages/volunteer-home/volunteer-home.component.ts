import { tVolunteer } from '../../volunteer.i18n';
import { ChangeDetectionStrategy, Component, input, signal, inject, computed } from '@angular/core';
import { VolunteerDashboardService } from '../../data-access/volunteer-dashboard.service';
import { ProfileService } from '../../../account/data-access/profile.service';
import { AccountService } from '../../../../core/services/account.service';
import { Subject, catchError, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { WelcomeComponent } from '../../sections/welcome/welcome.component';
import { MetricsComponent } from '../../sections/metrics/metrics.component';
import { ShiftListComponent } from '../../sections/shift-list/shift-list.component';
import { ActivityComponent } from '../../sections/activity/activity.component';
@Component({
  selector: 'b-volunteer-home',
  imports: [WelcomeComponent, MetricsComponent, ShiftListComponent, ActivityComponent],
  templateUrl: './volunteer-home.component.html',
  styleUrl: './volunteer-home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VolunteerHomeComponent {
  protected readonly tx = tVolunteer;
  private readonly api = inject(VolunteerDashboardService);
  private readonly profiles = inject(ProfileService);
  protected readonly user = inject(AccountService).user;
  protected readonly refresh = new Subject<void>();
  protected readonly state = toSignal(
    this.refresh.pipe(
      startWith(undefined),
      switchMap(() =>
        forkJoin({
          data: this.api.get(),
          profile: this.user()?.permissions?.includes('profile.read')
            ? this.profiles.get()
            : of(null),
        }).pipe(
          map((v) => ({ status: 'ready' as const, ...v })),
          catchError(() => of({ status: 'error' as const })),
          startWith({ status: 'loading' as const }),
        ),
      ),
    ),
  );
}
