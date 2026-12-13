import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { NotificationPage } from './notifications.model';

/** The signed-in member's in-app notifications. */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/v1/notifications';

  page(before?: number) {
    const params: Record<string, string> = { limit: '15' };
    if (before) params['before'] = String(before);
    return this.http.get<NotificationPage>(this.base, { params });
  }

  count() {
    return this.http.get<{ unread: number; latest: number }>(`${this.base}/count`);
  }

  markRead(id: number) {
    return this.http.post<void>(`${this.base}/${id}/read`, {});
  }

  markAllRead() {
    return this.http.post<{ updated: number }>(`${this.base}/read-all`, {});
  }
}
