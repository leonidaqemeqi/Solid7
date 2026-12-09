# Pickup points and donation assignment

Coordinator-only endpoints (migration 6 grants `points.read` and `donations.assign` to the coordinator role).

## GET /api/v1/punti-ritiro

Returns every pickup point, sorted by name:

| Field | Meaning |
|---|---|
| `id_punto`, `nome`, `quartiere`, `capacita_max_kg`, `famiglie_assistite` | From `punti_ritiro` |
| `stock_kg` | Sum of `giacenze.quantita_disponibile_kg` at the point |
| `in_arrivo_kg` | Kg of donations assigned to the point and not yet collected (`stato = IN_ATTESA`) |
| `capacita_libera_kg` | `capacita_max_kg − stock_kg − in_arrivo_kg`, never below 0 |
| `giacenze[]` | One line per category: `disponibile_kg`, `soglia_minima_kg`, `mancante_kg` (shortfall below the threshold), `in_scadenza_48h_kg`, `stato_scorte` |

A point with no stock rows returns `giacenze: []`. An empty database returns `[]`.

## PATCH /api/v1/donazioni/{id}/assegna

Body: `{"id_punto_destinazione": <int>}`. Saves the destination point; the donation stays accepted (`stato` shown as `ACCETTATA`) until it is collected.

| Status | When |
|---|---|
| 200 | Assigned, or already assigned to that point (repeat-safe) |
| 404 | Unknown donation |
| 422 | Unknown point or invalid body |
| 409 | Not accepted yet; already collected, distributed or expired; or not enough free capacity (the message gives the free kg) |
| 401 / 403 | Not signed in / not a coordinator |

Assignment never changes the quantities counted at acceptance. Each assignment is written to `audit_logs` as `donation.assign`.

`GET /api/v1/donazioni` now also returns `nome_donatore`.

The coordinator page ("Dons et collectes") recommends the point that has room and the largest shortfall in the donation's category; the coordinator always confirms.
