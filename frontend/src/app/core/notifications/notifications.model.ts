/** One in-app notification (GET /api/v1/notifications). */
export interface AppNotification {
  readonly id: number;
  readonly kind: string;
  readonly title: string;
  readonly body: string;
  readonly link: string | null;
  /** UTC, "YYYY-MM-DD HH:MM:SS". */
  readonly created_at: string;
  readonly read: boolean;
}

export interface NotificationPage {
  readonly items: readonly AppNotification[];
  readonly unread: number;
  readonly more: boolean;
}
