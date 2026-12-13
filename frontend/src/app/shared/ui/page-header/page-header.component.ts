import { tCore } from '../../../core/i18n';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import type { MenuItem } from 'primeng/api';
import { Breadcrumb } from 'primeng/breadcrumb';
import { filter, map } from 'rxjs';
import { type Crumb, crumbsFor, linksFor } from '../../../core/config/workspace-navigation';
import { AccountService } from '../../../core/services/account.service';

/**
 * The top of every workspace page: breadcrumb (from the menu), title with the yellow mark, short description,
 * actions on the right (projected content) and the Turin skyline drawing.
 */
@Component({
  selector: 'app-page-header',
  imports: [Breadcrumb],
  templateUrl: './page-header.component.html',
  styleUrl: './page-header.component.scss',
  host: { '[class.with-art]': 'art()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHeaderComponent {
  protected readonly tCore = tCore;
  private readonly router = inject(Router);
  private readonly accounts = inject(AccountService);
  readonly title = input.required<string>();
  readonly description = input('');
  /** Deeper levels after the page itself, e.g. one donation. */
  readonly crumbs = input<readonly Crumb[]>([]);
  /** Show the skyline drawing on the right. */
  readonly art = input(true);
  /** Show the yellow mark after the title. */
  readonly mark = input(true);

  private readonly url = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url)),
    { initialValue: this.router.url },
  );
  protected readonly items = computed<MenuItem[]>(() => {
    const account = this.accounts.user();
    if (!account) return [];
    return crumbsFor(this.url(), account.role, linksFor(account.role, account.permissions ?? []), this.crumbs()).map((c) => ({
      label: c.label,
      routerLink: c.url,
      styleClass: c.url ? undefined : 'current',
    }));
  });
}
