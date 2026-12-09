import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { tap } from 'rxjs';
import { type Account, AccountService } from '../../../core/services/account.service';
import type { DemoAccount, DemoRole } from './demo.logic';

@Injectable({ providedIn: 'root' })
export class DemoService {
  private readonly http = inject(HttpClient);
  private readonly accounts = inject(AccountService);
  list() {
    return this.http.get<{ enabled: boolean; roles: DemoAccount[] }>('/api/v1/demo');
  }
  /** Opens a session on the demo account of this role (replaces the current one). */
  enter(role: DemoRole) {
    return this.http.post<Account>(`/api/v1/demo/${role}`, {}).pipe(tap((a) => this.accounts.user.set(a)));
  }
}
