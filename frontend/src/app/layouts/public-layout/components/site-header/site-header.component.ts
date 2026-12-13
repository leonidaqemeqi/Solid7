import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { DialogService } from '../../../../core/services/dialog.service';
import { navigation } from '../../../../core/config/site-navigation';
import { sitePaths } from '../../../../core/config/site-paths';
import type { NavItem } from '../../../../core/models/site-navigation.model';
import { BrandComponent } from '../brand/brand.component';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import { LanguageSwitcherComponent } from '../../../../shared/ui/language-switcher/language-switcher.component';
import { tCore } from '../../../../core/i18n';
import { SiteLinkComponent } from '../site-link/site-link.component';
import { SearchDialogComponent } from '../search-dialog/search-dialog.component';

@Component({
  selector: 'b-site-header',
  imports: [RouterLink,BrandComponent, AppIconComponent, SiteLinkComponent, SearchDialogComponent, LanguageSwitcherComponent],
  templateUrl: './site-header.component.html',
  styleUrl: './site-header.component.scss',
  host: { '(document:click)': 'outsideClick($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteHeaderComponent {
  protected readonly t = tCore;
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly router = inject(Router);
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment, { initialValue: null });
  private readonly currentPath = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects.split(/[?#]/, 1)[0]),
    ),
    { initialValue: sitePaths.home },
  );
  protected readonly dialogs = inject(DialogService);
  protected readonly navigation = navigation;
  protected readonly menuOpen = signal(false);
  protected readonly dropdown = signal('');
  protected readonly menuTrigger = viewChild.required<ElementRef<HTMLButtonElement>>('menuTrigger');

  protected isCurrent(item: NavItem): boolean {
    const fragment = this.fragment();
    const path = this.currentPath();
    if (item.path === sitePaths.home) {
      return path === sitePaths.home && (!fragment || fragment === 'home');
    }
    if (item.path) return path === item.path;

    return (
      path === sitePaths.home &&
      !!item.section &&
      (item.section === fragment || (item.section === 'impact' && fragment === 'needs'))
    );
  }

  protected closeNavigation(): void {
    this.menuOpen.set(false);
    this.dropdown.set('');
  }

  protected selectNavigation(): void {
    if (this.menuOpen()) this.menuTrigger().nativeElement.focus();
    this.closeNavigation();
  }

  protected toggleDropdown(label: string): void {
    this.dropdown.update((current) => (current === label ? '' : label));
  }

  protected escape(): void {
    const open = this.dropdown();
    if (open) {
      this.dropdown.set('');
      this.host.nativeElement
        .querySelector<HTMLButtonElement>('.nav-reveal[aria-expanded="true"]')
        ?.focus();
    } else if (this.menuOpen()) {
      this.closeNavigation();
      this.menuTrigger().nativeElement.focus();
    }
  }

  protected outsideClick(event: Event): void {
    if (event.target instanceof Node && !this.host.nativeElement.contains(event.target))
      this.closeNavigation();
  }
}
