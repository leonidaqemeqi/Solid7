import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { IsActiveMatchOptions, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { navIcons } from '../../core/config/nav-icons';
import { linksFor } from '../../core/config/workspace-navigation';
import { AccountService } from '../../core/services/account.service';
import { PrimeIconComponent } from '../../shared/ui/prime-icon/prime-icon.component';
import { DashboardHeaderComponent } from './components/dashboard-header/dashboard-header.component';
import { tCore } from '../../core/i18n';

/** Below this width the menu slides over the page instead of sitting beside it. */
const OVERLAY = '(max-width: 991px)';
const COLLAPSED_KEY = 'buby.menu.collapsed';

@Component({
  selector: 'b-workspace-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, PrimeIconComponent, DashboardHeaderComponent],
  templateUrl: './workspace-layout.component.html',
  styleUrl: './workspace-layout.component.scss',
  host: { '(document:keydown.escape)': 'navOpen.set(false)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceLayoutComponent {
  protected readonly t = tCore;
  protected readonly icons = navIcons;
  protected readonly accounts = inject(AccountService);
  /** Phone and tablet: menu shown over the page. */
  protected readonly navOpen = signal(false);
  /** Desktop: menu folded away, remembered on this browser. */
  protected readonly collapsed = signal(localStorage.getItem(COLLAPSED_KEY) === '1');
  protected readonly links = computed(() => {
    const account = this.accounts.user();
    return account ? linksFor(account.role, account.permissions ?? []) : [];
  });
  /** Exact path, any query (an area page keeps its tab in ?vue=). */
  protected readonly activeOptions: IsActiveMatchOptions = { paths: 'exact', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored' };

  protected menuShown() {
    return matchMedia(OVERLAY).matches ? this.navOpen() : !this.collapsed();
  }

  protected toggleMenu() {
    if (matchMedia(OVERLAY).matches) {
      this.navOpen.update((open) => !open);
      return;
    }
    this.collapsed.update((c) => !c);
    localStorage.setItem(COLLAPSED_KEY, this.collapsed() ? '1' : '0');
  }
}
