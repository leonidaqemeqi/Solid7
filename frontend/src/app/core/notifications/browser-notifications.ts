import { Injectable, signal } from '@angular/core';
import type { AppNotification } from './notifications.model';

type Permission = NotificationPermission | 'unsupported';
/** At most this many pop-ups at once; beyond it, one summary pop-up. */
const MAX_POPUPS = 3;

/**
 * Browser pop-ups (the Notification API) for new in-app notifications, while a tab of the site is open.
 * The person allows them once from the bell; nothing is sent to an outside push service.
 */
@Injectable({ providedIn: 'root' })
export class BrowserNotifications {
  readonly permission = signal<Permission>(BrowserNotifications.current());

  private static current(): Permission {
    return typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported';
  }

  /** Must run from a click: browsers refuse a permission prompt that the person did not ask for. */
  async enable() {
    if (this.permission() !== 'default') return;
    this.permission.set(await Notification.requestPermission());
  }

  /** The newest notification id already handled for this account: older ones never pop up again. */
  seen(account: number): number | null {
    const raw = localStorage.getItem(this.key(account));
    return raw === null ? null : Number(raw);
  }

  markSeen(account: number, id: number) {
    localStorage.setItem(this.key(account), String(id));
  }

  /** Shows the new notifications when the site is not in front (in front, the bell badge is enough). */
  show(items: readonly AppNotification[], open: (n: AppNotification) => void, summary: (count: number) => string) {
    if (this.permission() !== 'granted' || !items.length || (document.visibilityState === 'visible' && document.hasFocus())) return;
    const shown = items.length > MAX_POPUPS ? [] : items;
    for (const n of shown) this.popup(n.title, n.body, `buby-${n.id}`, () => open(n));
    if (!shown.length) this.popup(summary(items.length), items[0].title, 'buby-summary', () => open(items[0]));
  }

  private popup(title: string, body: string, tag: string, onClick: () => void) {
    try {
      const popup = new Notification(title, { body, tag, icon: 'brand.svg', lang: document.documentElement.lang || undefined });
      popup.onclick = () => {
        window.focus();
        popup.close();
        onClick();
      };
    } catch {
      // Some mobile browsers only allow notifications from a service worker: the bell still works.
    }
  }

  private key(account: number) {
    return `buby.notifications.seen.${account}`;
  }
}
