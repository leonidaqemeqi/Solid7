import { apiMessage } from '../../../core/i18n/api-messages';
import { tAccount } from '../account.i18n';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { accountPaths } from '../../../core/config/site-paths';
import { AccountService, homes, Role, roleLabels } from '../../../core/services/account.service';
@Component({
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './account-page.component.html',
  styleUrl: './account-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountPageComponent {
  protected readonly accounts = inject(AccountService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly register = this.route.snapshot.data['register'] === true;
  protected readonly returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
  protected readonly roles = roleLabels;
  protected readonly t = tAccount;
  protected readonly homes = homes;
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: '',
    email: '',
    password: '',
    role: 'donor' as Role,
    invitation: '',
  });
  constructor() {
    // An administrator's invitation link opens registration with the coordinator role and the code filled in.
    const invitation = this.route.snapshot.queryParamMap.get('invitation');
    if (this.register && invitation) this.form.patchValue({ role: 'coordinator', invitation });
    // « Devenir volontaire » on the public pages opens registration with the volunteer role chosen.
    const role = this.route.snapshot.queryParamMap.get('role');
    if (this.register && !invitation && (role === 'volunteer' || role === 'donor')) this.form.patchValue({ role });
    this.accounts
      .current()
      .subscribe({ error: () => this.error.set(tAccount('unavailable')) });
  }
  protected submit() {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    const v = this.form.getRawValue();
    this.accounts
      .authenticate(this.register, this.register ? v : { email: v.email, password: v.password })
      .subscribe({
        next: (a) => {
          this.busy.set(false);
          this.form.controls.password.reset();
          // Only honor a return URL that this role may open; otherwise use the role's workspace.
          const path = this.returnUrl?.split(/[?#]/)[0];
          const destinations =
            a.role === 'coordinator'
              ? [accountPaths.coordinator, accountPaths.coordinatorDonations, accountPaths.donor]
              : a.role === 'volunteer' ? [homes[a.role], accountPaths.missions, accountPaths.bookings, accountPaths.impact, accountPaths.profile] : a.role === 'donor' ? [homes.donor, accountPaths.donor, accountPaths.myDonations, accountPaths.profile] : [homes[a.role]];
          void this.router.navigateByUrl(
            path && destinations.includes(path) ? this.returnUrl! : homes[a.role],
          );
        },
        error: (e) => {
          this.busy.set(false);
          this.error.set(apiMessage(e.error?.detail, tAccount('checkFields')));
        },
      });
  }
  protected logout() {
    this.accounts
      .logout()
      .subscribe({
        next: () => this.router.navigateByUrl(accountPaths.login),
        error: () => this.error.set(tAccount('logoutError')),
      });
  }
}
