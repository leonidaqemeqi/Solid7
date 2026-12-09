# In-app notifications

Backend: `backend/notifications.py` (migration 11, table `notifications`). Each workflow writes one row per
recipient inside its own transaction, so a notification exists only if the action succeeded.
Nobody is notified of their own action. Tests: `backend/test_notifications.py`.

## Who hears what

| Event (endpoint) | Recipients | Title | Link |
|---|---|---|---|
| Donor submits an offer (`POST /donazioni`, `/donazioni/batch`) | all active coordinators | Nouvelle offre de don | /coordinator/donations |
| Offer accepted (`POST /donazioni/{id}/accetta`) | the donor | Votre don a été accepté | /donor/donations/{id} |
| Offer assigned to a point (`PATCH /donazioni/{id}/assegna`) | the donor | Point de dépôt choisi | /donor/donations/{id} |
| Donation received in stock (`POST /donazioni/{id}/ritira`) | the donor | Votre don est arrivé | /donor/donations/{id} |
| A category enters a shortage or a waste risk (any stock change) | coordinators following the point (all if none) | Stock bas / Risque de gaspillage : … | /coordinator/stocks |
| Open shift created (`POST /turni` without volunteer) | volunteers offering that weekday, or with no preferred days | Nouvelle mission disponible | /volunteer/missions |
| Shift given to a volunteer (`POST /turni` with volunteer, `PATCH /turni/{id}/assegna`) | the volunteer | Une mission vous est confiée | /volunteer/bookings |
| Volunteer books a mission | coordinators following the point | X s’est inscrit·e | /coordinator/volunteers |
| Volunteer cancels a booking | coordinators following the point | X s’est désinscrit·e | /coordinator/volunteers |
| Hours validated (`PATCH /turni/{id}/completa`) | the volunteer | Heures validées | /volunteer/impact |
| Shift cancelled by a coordinator (`PATCH /turni/{id}/annulla`) | the assigned volunteer | Mission annulée | /volunteer/bookings |

A stock alert is sent only when the state changes, not again while it stays in shortage.

## API (every signed-in member, own notifications only)

- `GET /api/v1/notifications?limit=20&before={id}` → `{items:[{id,kind,title,body,link,created_at,read}], unread, more}`
- `GET /api/v1/notifications/count` → `{unread}`
- `POST /api/v1/notifications/{id}/read` → 204 (404 for someone else's)
- `POST /api/v1/notifications/read-all` → `{updated}`

## Frontend

`layouts/workspace-layout/components/notification-bell`: badge (polled every 30 s while the tab is visible),
panel with the latest 15, "Voir plus", "Tout marquer comme lu"; a click marks it read and opens its link.
Pure helpers and spec: `core/notifications/notifications.logic.ts`.

Not included: e-mail or push delivery, per-member preferences.
