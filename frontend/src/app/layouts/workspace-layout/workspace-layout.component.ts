import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { IsActiveMatchOptions, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { linksFor } from '../../core/config/workspace-navigation';
import { AccountService } from '../../core/services/account.service';
import { AppIconComponent } from '../../shared/ui/app-icon/app-icon.component';
import { DashboardHeaderComponent } from './components/dashboard-header/dashboard-header.component';
import { tCore } from '../../core/i18n';

@Component({
  selector: 'b-workspace-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AppIconComponent, DashboardHeaderComponent],
  templateUrl: './workspace-layout.component.html',
  styleUrl: './workspace-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceLayoutComponent {
  protected readonly t = tCore;
  protected readonly accounts = inject(AccountService);
  protected readonly navOpen = signal(false);
  protected readonly links = computed(() => {
    const account = this.accounts.user();
    return account ? linksFor(account.role,account.permissions ?? []) : [];
  });
  protected readonly grouped = computed(() => this.links().some((l) => l.section));
  /** Exact path, any query (an area page keeps its tab in ?vue=). */
  protected readonly activeOptions: IsActiveMatchOptions = { paths: 'exact', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored' };
}
