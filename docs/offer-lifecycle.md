# End of an offer, and stock corrections

## Refusing an offer (migration 12, `backend/app/donations/lifecycle.py`)

`POST /api/v1/donazioni/{id}/rifiuta` `{motivo, nota}`: permission `donations.refuse` (coordinators).
Possible while the food has not reached a point: pending, accepted or assigned. The acceptance and the point are
removed, so the kg no longer reserve room. Reasons: `non_conforme`, `peremption`, `quantite`, `capacite`,
`injoignable`, `autre` (note required). The row stays `IN_ATTESA` in `donazioni` (the schema's CHECK has no
refused value) and `donazioni_rifiutate` marks it; every listing reports `RIFIUTATA` with `motivo_rifiuto` and
`nota_rifiuto`. The donor gets a notification and a « Offre non retenue » step on the timeline.

## Automatic expiry

Pending offers (accepted or not) whose expiry date is before today become `SCADUTA`. It runs at start-up and
whenever offers, the KPI report or a donation journey are read, so no scheduler is needed. The donor is notified,
and the point's coordinators too when a collection was planned. Expired kg no longer count as collected.

## Stock corrections (migration 13, `backend/app/logistics/stock_adjustments.py`)

`POST /api/v1/giacenze/rettifiche` `{id_punto, categoria, tipo, kg, motivo, nota}`: permission `stock.adjust`.
- `tipo: "sortie"`: kg leave the stock (`avarie`, `perime`, `perte`, `autre`).
- `tipo: "inventaire"`: kg is the quantity counted on the shelves (`inventaire`, `autre`).

Each correction keeps the stock before and after, who and why (`GET /api/v1/giacenze/rettifiche?id_punto=`).
The stock status and alerts are recomputed. On the donor timeline a write-off uses the oldest kg first, like a
distribution, and shows as lost (`impatto.kg_perdus`), never as food given to a family.
Page: Stocks et péremptions → « Corriger » on a line, and « Corrections récentes » under the table.
