import { tCore } from '../../../core/i18n';
import { apiMessage } from '../../../core/i18n/api-messages';
import { tDemo } from '../demo.i18n';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { Message } from 'primeng/message';
import { Skeleton } from 'primeng/skeleton';
import { accountPaths } from '../../../core/config/site-paths';
import { AccountService, homes, roleLabels } from '../../../core/services/account.service';
import { AppIconComponent } from '../../../shared/ui/app-icon/app-icon.component';
import { type DemoRole, demoCards } from '../data-access/demo.logic';
import { DemoService } from '../data-access/demo.service';

/** Espace démo (task 07): one card per role; each opens that role's workspace on a seeded demo account. */
@Component({
  selector: 'app-demo-page',
  imports: [RouterLink, ButtonDirective, Message, Skeleton, AppIconComponent],
  templateUrl: './demo-page.component.html',
  styleUrl: './demo-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoPageComponent {
  private readonly demo = inject(DemoService);
  private readonly router = inject(Router);
  protected readonly accounts = inject(AccountService);
  protected readonly login = accountPaths.login;
  protected readonly roleLabels = roleLabels;
  protected readonly t = tDemo;
  protected readonly tc = tCore;
  protected readonly list = rxResource({ stream: () => this.demo.list() });
  protected readonly cards = computed(() => demoCards(this.list.value()?.roles ?? []));
  protected readonly busy = signal<DemoRole | null>(null);
  protected readonly error = signal('');

  constructor() {
    this.accounts.current().subscribe({ error: () => undefined });
  }

  protected enter(role: DemoRole) {
    if (this.busy()) return;
    this.busy.set(role);
    this.error.set('');
    this.demo.enter(role).subscribe({
      next: () => void this.router.navigateByUrl(homes[role]),
      error: (e) => {
        this.busy.set(null);
        this.error.set(apiMessage(e?.error?.detail, tDemo('enterError')));
      },
    });
  }
}
