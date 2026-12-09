import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { linksFor } from '../../core/config/workspace-navigation';
import { AccountService } from '../../core/services/account.service';
import { AppIconComponent } from '../../shared/ui/app-icon/app-icon.component';
import { DashboardHeaderComponent } from './components/dashboard-header/dashboard-header.component';

@Component({
  selector: 'b-workspace-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AppIconComponent, DashboardHeaderComponent],
  templateUrl: './workspace-layout.component.html',
  styleUrl: './workspace-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceLayoutComponent {
  protected readonly accounts = inject(AccountService);
  protected readonly navOpen = signal(false);
  protected readonly links = computed(() => {
    const account = this.accounts.user();
    return account ? linksFor(account.role,account.permissions ?? []) : [];
  });
}
