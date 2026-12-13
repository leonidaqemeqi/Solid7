# Notifications

Backend: `backend/app/shared/notifications.py` (migration 11, table `notifications`).
- Each workflow writes one row per recipient inside its own transaction, so a notification exists only if the action succeeded.
- Nobody is notified of their own action.
- Tests: `backend/tests/test_notifications.py` and `backend/tests/test_chat.py`.

## Who hears what (checked 11 December 2026)

● = receives a notification, with the link shown in the last column.

| Event (endpoint) | Donor | Volunteer | Coordinator | Administrator | Links |
|---|:-:|:-:|:-:|:-:|---|
| **New account** (`POST /auth/register`) | | | ● new volunteers only | ● every account | /coordinator/volunteers · /admin/users |
| **Offer submitted** (`POST /donazioni`, `/donazioni/batch`) | | | ● all | ● all | /coordinator/donations · /admin/gestion/dons |
| Offer accepted (`POST /donazioni/{id}/accetta`) | ● | | | | /donor/donations/{id} |
| Offer refused (`POST /donazioni/{id}/rifiuta`) | ● | | | | /donor/donations/{id} |
| Offer assigned to a point (`PATCH /donazioni/{id}/assegna`) | ● | | | | /donor/donations/{id} |
| Donation received in stock (`POST /donazioni/{id}/ritira`) | ● | | | | /donor/donations/{id} |
| **Offer expired** before collection (at startup) | ● | | ● point (if it was planned) | ● | … · /admin/gestion/dons |
| Shortage or waste risk on a category (any stock change) | | | ● point | | /coordinator/stocks |
| Open shift created (`POST /turni` without volunteer) | | ● free that weekday | | | /volunteer/missions |
| Shift given to a volunteer | | ● | | | /volunteer/bookings |
| Volunteer books / cancels a mission | | | ● point | | /coordinator/volunteers |
| Hours validated (`PATCH /turni/{id}/completa`) | | ● | | | /volunteer/impact |
| Shift cancelled by a coordinator | | ● | | | /volunteer/bookings |
| **Chat message** from a donor or volunteer | | | ● all (+ e-mail if SMTP) | | /coordinator/chat?c={id} |
| **Chat answer** from the coordination | ● | ● | | | /donor/messaggi · /volunteer/messaggi |

*"point"* means the coordinators who follow that pickup point; when nobody follows it, every coordinator gets it.

**The administrator** follows the whole platform: new accounts, offers and expired offers. Day-to-day logistics (stock, shifts) stays with the coordinators, so the administrator's inbox doesn't fill up. A stock alert is sent only when the state changes, not again while it stays in shortage.

## In the browser

- **Bell** (every role): unread badge, refreshed every 20 s, also in a background tab; a panel with the latest 15; a click opens the link and marks the notification read.
- **Browser pop-ups**: in the bell panel, "Notifiche nel browser → Attiva" asks the browser for permission once. After that:
  - each new notification pops up when the platform is in another tab or window (up to 3 at once, then a summary);
  - a click brings the site forward and opens the link;
  - when the site is in front, the badge is enough;
  - if pop-ups were refused, the panel explains how to allow them again (padlock icon).
- The pop-ups use the browser's standard Notification API: they work **while a tab of the site is open**. No outside service is involved.
  - Getting them with the site fully closed would need Web Push (service worker + VAPID keys + a push library). That is a possible next step, not done.
  - The built-in browser pane of the Claude desktop app blocks pop-ups: test them in Chrome, Edge or Firefox.
- Code: `core/notifications/browser-notifications.ts`, and `layouts/workspace-layout/components/notification-bell`. The last id already handled is stored per account in `localStorage`, so a notification never pops up twice and old ones never pop up.

## API (every signed-in member, own notifications only)

- `GET /api/v1/notifications?limit=20&before={id}` → `{items:[{id,kind,title,body,link,created_at,read}], unread, more}`
- `GET /api/v1/notifications/count` → `{unread, latest}` (`latest` = newest unread id, used for the pop-ups)
- `POST /api/v1/notifications/{id}/read` → 204 (404 for someone else's)
- `POST /api/v1/notifications/read-all` → `{updated}`

## Known limits

- Titles and texts are stored in the language they were written in, so they don't follow the interface language:
  - donations and shifts are in French;
  - the chat is in Italian.
- No per-member preferences (choosing which events to receive).
