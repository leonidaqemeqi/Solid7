import type { IconData } from '@primeicons/core/types';
import { arrowLeft } from '@primeicons/core/arrow-left';
import { building } from '@primeicons/core/building';
import { calendar } from '@primeicons/core/calendar';
import { chartBar } from '@primeicons/core/chart-bar';
import { chartLine } from '@primeicons/core/chart-line';
import { cog } from '@primeicons/core/cog';
import { comments } from '@primeicons/core/comments';
import { database } from '@primeicons/core/database';
import { gift } from '@primeicons/core/gift';
import { heart } from '@primeicons/core/heart';
import { history } from '@primeicons/core/history';
import { home } from '@primeicons/core/home';
import { idCard } from '@primeicons/core/id-card';
import { inbox } from '@primeicons/core/inbox';
import { listCheck } from '@primeicons/core/list-check';
import { mapMarker } from '@primeicons/core/map-marker';
import { plusCircle } from '@primeicons/core/plus-circle';
import { shield } from '@primeicons/core/shield';
import { sparkles } from '@primeicons/core/sparkles';
import { thLarge } from '@primeicons/core/th-large';
import { truck } from '@primeicons/core/truck';
import { user } from '@primeicons/core/user';
import { users } from '@primeicons/core/users';
import { warehouse } from '@primeicons/core/warehouse';

/** Workspace menu icons (PrimeIcons, the icon set shipped with PrimeNG). */
export const navIcons = {
  dashboard: thLarge, donations: inbox, stock: warehouse, points: mapMarker, distributions: truck,
  volunteers: users, reports: chartBar, waste: chartLine, chat: comments, ai: sparkles, settings: cog,
  add: plusCircle, profile: user, impact: heart, missions: listCheck, bookings: calendar, people: idCard,
  donors: gift, households: home, partners: building, roles: shield, audit: history, database, back: arrowLeft,
} satisfies Record<string, IconData>;

export type NavIcon = keyof typeof navIcons;
