import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { filter, interval, startWith, switchMap } from 'rxjs';
import { badge, timeAgo, tone } from '../../../../core/notifications/notifications.logic';
import type { AppNotification } from '../../../../core/notifications/notifications.model';
import { NotificationsService } from '../../../../core/notifications/notifications.service';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';

const POLL_MS = 30_000;

/** Header bell: unread badge, and a panel with the latest notifications. */
@Component({
  selector: 'b-notification-bell',
  imports: [AppIconComponent],
  templateUrl: './notification-bell.component.html',
  styleUrl: './notification-bell.component.scss',
  host: {
    '(document:click)': 'outside($event)',
    '(document:keydown.escape)': 'escape()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationBellComponent {
  private readonly api = inject(NotificationsService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly open = signal(false);
  protected readonly unread = signal(0);
  protected readonly items = signal<readonly AppNotification[]>([]);
  protected readonly more = signal(false);
  protected readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  protected readonly badge = badge;
  protected readonly ago = timeAgo;
  protected readonly tone = tone;

  constructor() {
    // Keep the badge current while the tab is visible.
    interval(POLL_MS)
      .pipe(
        startWith(0),
        filter(() => document.visibilityState === 'visible' && !this.open()),
        switchMap(() => this.api.count()),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe({ next: (c) => this.unread.set(c.unread), error: () => undefined });
  }

  protected toggle() {
    if (this.open()) return this.open.set(false);
    this.open.set(true);
    this.load();
  }

  protected load(before?: number) {
    this.state.set('loading');
    this.api.page(before).subscribe({
      next: (p) => {
        this.items.update((list) => (before ? [...list, ...p.items] : p.items));
        this.unread.set(p.unread);
        this.more.set(p.more);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  protected loadMore() {
    const last = this.items().at(-1);
    if (last) this.load(last.id);
  }

  protected pick(n: AppNotification) {
    if (!n.read) {
      this.markLocal(n.id);
      this.api.markRead(n.id).subscribe({ error: () => undefined });
    }
    this.open.set(false);
    if (n.link) void this.router.navigateByUrl(n.link);
  }

  protected readAll() {
    this.items.update((list) => list.map((n) => ({ ...n, read: true })));
    this.unread.set(0);
    this.api.markAllRead().subscribe({ error: () => this.load() });
  }

  protected outside(event: Event) {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }

  protected escape() {
    if (!this.open()) return;
    this.open.set(false);
    this.host.nativeElement.querySelector<HTMLButtonElement>('.bell')?.focus();
  }

  private markLocal(id: number) {
    this.items.update((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
    this.unread.update((u) => Math.max(0, u - 1));
  }
}
