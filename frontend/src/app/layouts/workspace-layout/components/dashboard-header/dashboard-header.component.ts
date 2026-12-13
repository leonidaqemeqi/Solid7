import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { accountPaths, sitePaths } from '../../../../core/config/site-paths';
import { spaceLabels } from '../../../../core/config/workspace-navigation';
import {
  Account,
  AccountService,
  homes,
  roleLabels,
} from '../../../../core/services/account.service';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { UserAvatarComponent } from '../../../../shared/ui/user-avatar/user-avatar.component';
import { NotificationBellComponent } from '../notification-bell/notification-bell.component';
import { LanguageSwitcherComponent } from '../../../../shared/ui/language-switcher/language-switcher.component';
import { tCore } from '../../../../core/i18n';

@Component({
  selector: 'b-dashboard-header',
  imports: [RouterLink, AppIconComponent, UserAvatarComponent, NotificationBellComponent, LanguageSwitcherComponent],
  templateUrl: './dashboard-header.component.html',
  styleUrl: './dashboard-header.component.scss',
  host: {
    '(document:click)': 'outsideClick($event)',
    '(document:keydown.escape)': 'escape()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardHeaderComponent {
  readonly account = input.required<Account>();
  readonly navOpen = input(false);
  readonly navToggle = output<void>();

  protected readonly t = tCore;
  private readonly accounts = inject(AccountService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');
  private readonly menu = viewChild<ElementRef<HTMLElement>>('menu');

  protected readonly paths = { profile: accountPaths.profile, site: sitePaths.home };
  protected readonly roleLabel = computed(() => roleLabels[this.account().role]);
  protected readonly spaceLabel = computed(() => spaceLabels[this.account().role]);
  protected readonly home = computed(() => homes[this.account().role]);
  protected readonly open = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected toggle() {
    if (this.open()) this.close();
    else this.show();
  }

  protected openFromKeyboard(event: Event) {
    event.preventDefault();
    if (!this.open()) this.show();
  }

  protected close() {
    this.open.set(false);
    this.error.set('');
  }

  protected escape() {
    if (!this.open()) return;
    this.close();
    this.trigger()?.nativeElement.focus();
  }

  protected outsideClick(event: Event) {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.close();
  }

  protected menuKey(event: KeyboardEvent) {
    const items = this.items();
    const index = items.indexOf(document.activeElement as HTMLElement);
    const moves: Record<string, number> = {
      ArrowDown: (index + 1) % items.length,
      ArrowUp: (index - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    };
    if (event.key in moves) {
      event.preventDefault();
      items[moves[event.key]]?.focus();
    } else if (event.key === 'Tab') {
      this.close();
    }
  }

  protected logout() {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.accounts.logout().subscribe({
      next: () => {
        this.busy.set(false);
        this.open.set(false);
        void this.router.navigateByUrl(accountPaths.login);
      },
      error: () => {
        this.busy.set(false);
        this.error.set(tCore('header.logoutError'));
      },
    });
  }

  private show() {
    this.open.set(true);
    afterNextRender(() => this.items()[0]?.focus(), { injector: this.injector });
  }

  private items() {
    const root = this.menu()?.nativeElement;
    return root ? Array.from(root.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])')) : [];
  }
}
