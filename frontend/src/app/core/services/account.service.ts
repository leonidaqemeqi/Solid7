import { tCore } from '../i18n';
import { inject, Injectable, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of, tap, throwError } from 'rxjs';
import { accountPaths } from '../config/site-paths';
export type Role = 'administrator' | 'donor' | 'volunteer' | 'coordinator';
export interface Account {
  id: number;
  name: string;
  email: string;
  role: Role;
  permissions?: readonly string[];
  avatarUrl?: string | null;
  coverUrl?: string | null;
}
export const homes: Record<Role, string> = {
  administrator: accountPaths.admin,
  donor: accountPaths.donorDashboard,
  volunteer: accountPaths.volunteer,
  coordinator: accountPaths.coordinator,
};
/** Role names in the active language (getters: read when displayed). */
export const roleLabels: Record<Role, string> = Object.defineProperties({} as Record<Role, string>, {
  administrator: { get: () => tCore('roles.administrator'), enumerable: true },
  coordinator: { get: () => tCore('roles.coordinator'), enumerable: true },
  donor: { get: () => tCore('roles.donor'), enumerable: true },
  volunteer: { get: () => tCore('roles.volunteer'), enumerable: true },
});
@Injectable({ providedIn: 'root' })
export class AccountService {
  readonly user = signal<Account | null>(null);
  private readonly http = inject(HttpClient);
  current() {
    return this.http.get<Account>('/api/v1/auth/me').pipe(
      tap((a) => this.user.set(a)),
      catchError((e: HttpErrorResponse) => {
        this.user.set(null);
        return e.status === 401 ? of(null) : throwError(() => e);
      }),
    );
  }
  authenticate(register: boolean, body: object) {
    return this.http
      .post<Account>('/api/v1/auth/' + (register ? 'register' : 'login'), body)
      .pipe(tap((a) => this.user.set(a)));
  }
  logout() {
    return this.http.post('/api/v1/auth/logout', {}).pipe(tap(() => this.user.set(null)));
  }
}
export const roleGuard =
  (...allowed: Role[]): CanActivateFn =>
  (_route, state) => {
    const router = inject(Router);
    return inject(AccountService)
      .current()
      .pipe(
        map((a) =>
          a
            ? allowed.includes(a.role)
              ? true
              : router.parseUrl(homes[a.role])
            : router.createUrlTree([accountPaths.login], { queryParams: { returnUrl: state.url } }),
        ),
        catchError(() =>
          of(router.createUrlTree([accountPaths.login], { queryParams: { returnUrl: state.url } })),
        ),
      );
  };
