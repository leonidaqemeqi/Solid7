# Anti-waste: forecasting and waste management checklist

Goal from the brief (case 2): *Prevedere fabbisogni ed eccedenze per ridurre gli sprechi*, i.e. forecast what
each point needs and where food will be left over, so that less food is thrown away. The working guide adds the
"qualcosa scade → scarto" event, forecasting from the history of events, operator notes as demand context, and
the data team's week-3 task *previsione di scadenze e squilibri*.

**Owner tags**
- `WSA`: web team work (backend, frontend, integration).
- `DATA-AI`: the data team's job according to the brief, **done by WSA** and then handed over and explained to
  the data team (see section E).
- `BOTH`: needs a decision with the data team or the professor.

**What already exists:** 48-hour expiry alerts and shortage alerts (`GET /api/v1/kpi`), write-offs with a reason
(`rettifiche_giacenze`, reason `perime`), automatic expiry of offers nobody accepted, and the first-in-first-out
trace of each donation (`app/donations/journey.py`).
**What is missing:** any forecast, the kg that *will* be wasted, transfers between points, and waste KPIs.

Note on the data: stock (`giacenze`) is one total per point and category, with no expiry date of its own.
Expiry dates live on the donations (`donazioni.data_scadenza`), so the kg at risk come from tracing the collected
donations first in, first out, as the donor timeline already does.

---

## A. Shared definitions (do first)

- [ ] **A1 · Agree the definitions** `BOTH`. *Draft written (10 Dec) in [data-ai-engine/anti_spreco.md](../data-ai-engine/anti_spreco.md), not in `data_dictionary.md`, whose checksum is in `manifest.json`. Still to do: confirm with the data team and the professor.*
  - *fabbisogno* (need): kg a point gives out per day, per category;
  - *eccedenza* (surplus): stock above the forecast need until the food expires;
  - *kg a rischio* (kg at risk): kg that will expire before the forecast need consumes them;
  - *giorni di copertura* (days of cover): stock ÷ daily need;
  - *kg sprecati* (kg wasted): write-offs with reason `perime` + offers that expired;
  - *taux de gaspillage* (waste rate): kg wasted ÷ kg collected over the period;
  - *kg salvati* (kg saved): kg at risk that were moved or given out before their date.

  *Done when:* the professor and the data team have read and accepted them.
- [ ] **A2 · Choose the forecast horizon and refresh** `BOTH`. Proposal: 7 days ahead, recomputed on each request. *Implemented that way, and the page offers 3, 7 or 14 days; to confirm.*

## B. Data analysis and forecast model

- [x] **B1 · Waste analysis** `DATA-AI`. *Done 10 Dec as a plain-Python script, `data-ai-engine/analisi_sprechi.py` (no Jupyter or pandas needed), writing `processed_data/report_sprechi.md`: shelf life per category, kg per weekday, days of cover, imbalances between points, and a check that the stock and movement files don't match (26,105 kg collected − 2,467 kg given ≠ 6,247 kg in stock). Charts are on the app page.* Originally planned as Create `data-ai-engine/analisi_sprechi.ipynb` on the cleaned data:
  - shelf life per category (`data_scadenza − data_ricezione`);
  - kg given out per day, by point, category and weekday;
  - `kg_in_scadenza_48h` and stock state per point;
  - surplus at one point while another point is short of the same category (*squilibri*).

  Add labelled charts.
  *Done when:* each figure is reproducible from `processed_data/` and summarised in `report_sprechi.md`.
- [x] **B2 · Demand forecast model** `DATA-AI`. *Done 10 Dec: backtest over 2,940 forecasts. The plain 28-day average has the lowest error (MAE 2.53 kg/day), ahead of the weekday-weighted version (2.60) and the naive one (2.73), so the app uses the plain average (`WEEKDAY_WEIGHT = 0`).* Start with a simple, explainable model:
  - average of the last 4 weeks per point and category;
  - multiplied by a weekday factor.

  Compare it with a naive forecast ("same as last week").
  *Done when:* a backtest (learn on Sept–Oct, test on Nov) reports MAE per category, and the chosen model beats
  the naive one, or the report says it doesn't.
- [ ] **B3 · Operator notes as a demand signal** `DATA-AI` (optional). Rule-based tags on `note_operatori`, such as
  "large families" or "shortage of X", that raise the forecast for a point and category. Document each rule.
- [ ] **B4 · Output in the data contract** `DATA-AI` + `WSA`. Settle the forecast format: one row per point,
  category and day, with kg and a confidence band. Add it to [contratto_dati.md](contratto_dati.md).
  *Done when:* the backend computes the same numbers as the notebook on the same data (see C6).

## C. Backend

- [x] **C1 · Forecast module** `WSA`. *Done: `backend/app/logistics/forecast.py`.* Create `backend/app/logistics/forecast.py` with pure functions (no HTTP),
  ported from B2: daily need per point and category, and days of cover.
- [x] **C2 · Kg at risk** `WSA`. *Done: the stock is rebuilt from the newest collected donations (first in, first out), then served day by day, earliest expiry first. Food already past its date is reported separately.* In the same domain, trace the collected donations of each point first in, first out
  (reuse `journey.allocate`). Then project the forecast need day by day: what is left at a lot's expiry date is at
  risk. Return the date, kg, point, category and the donations concerned.
- [ ] **C3 · Suggestions to save the food** `WSA`. For each lot at risk, suggest one of:
  1. **transfer** to a point that needs that category more and has the room (capacity, days of cover);
  2. **give out first** at the same point;
  3. **pause intake**: stop accepting or assigning that category to a point that already has a surplus at risk.
- [ ] **C4 · Transfers between points** `WSA`. Add `POST /api/v1/trasferimenti`. It moves kg between two points
  in one transaction, updates both stocks and the alerts, and writes the audit log and the notifications. This is
  also the "hub → punto" event from the guide.
- [x] **C5 · API** `WSA`. *Done: `GET /api/v1/anti-gaspillage?orizzonte&punto&data`, permission `waste.read` (migration 17); `tests/test_forecast.py` (8 tests, hand-computed). Suggestions and waste KPIs come in C3 and C6.* Add `GET /api/v1/anti-gaspillage?orizzonte=7&punto=` returning: the forecast, kg at risk,
  suggestions and the waste KPIs. Add a new permission `waste.read` (coordinator), with a migration.
- [ ] **C6 · Waste KPIs** `WSA`. Add kg wasted, waste rate and kg saved to `GET /api/v1/kpi`, with the previous
  period for comparison.
- [ ] **C7 · Tests** `WSA`. Write `tests/test_forecast.py` with hand-computed fixtures:
  - a forecast on a known history;
  - a lot that expires before the need consumes it (at risk) and one that doesn't (safe);
  - a transfer suggestion that respects capacity;
  - a transfer that moves the stock exactly once;
  - rejection of a transfer for more than the stock (409);
  - waste KPIs equal to the sums in the CSV files.
- [ ] **C8 · Docs** `WSA`. Add the endpoints to [contratto_dati.md](contratto_dati.md) and the new module to the
  architecture document.

## D. Frontend

- [x] **D1 · "Anti-gaspillage" coordinator page** `WSA`. *Done (read only, without action buttons): `/coordinator/anti-gaspillage` with 4 tiles, lots at risk (savable first, then expired), need and stock per point with bars, filters for horizon and point, and a historical-data notice. Checked in the browser on the cleaned data at desktop and 375 px; `anti-waste.logic.spec.ts` (4 tests). Action buttons come with C3/C4.* Planned:
  - tiles: kg at risk (7 days), waste rate, kg saved;
  - a table of lots at risk, sorted by expiry date;
  - forecast need against stock, per category (chart);
  - one action button per suggestion (transfer, give out first).

  Include loading, empty and error states, phone layout and French labels.
- [ ] **D2 · Transfer form** `WSA`. Prefilled from a suggestion. Shows the destination's room and days of cover
  before confirming.
- [ ] **D3 · Hints where decisions are made** `WSA`:
  - when accepting or assigning an offer, warn if that point already has a surplus at risk in that category;
  - the recommended point uses the forecast.
- [ ] **D4 · Dashboard and notifications** `WSA`. Add a dashboard tile that links to the page, and a notification
  to the point's coordinators when new kg become at risk.

- [x] **D5 · Forecast for the next months** `WSA` + `DATA-AI` *(asked 10 Dec)*. *Done:*
  - learned model per series (damped Holt against the 28-day mean, chosen on the last 14 days);
  - `GET /api/v1/anti-gaspillage/tendenze`;
  - weekly charts of need and supply, observed then forecast with an 80 % band, with hover and a data table;
  - monthly table of forecast surplus with what to do;
  - tests: `tests/test_trends.py` (6) and `trends.logic.spec.ts` (3).

  *Limit: 6 weeks of history, so no seasonality can be learned.*

## E. Handover to the data team and demo

- [ ] **E1 · Explain the work** `BOTH`. Hold a short session with the data team:
  - walk through the notebook (B1–B3), the definitions (A1) and the backtest results;
  - show how the backend uses the same formulas (C1–C2).

  They should be able to rerun and present it.
- [ ] **E2 · Report** `DATA-AI`. Write `report_sprechi.md` with the method, results, limits and responsible use:
  - the forecast is a decision aid; the coordinator decides;
  - no personal data is used.
- [ ] **E3 · Demo scenario** `BOTH`, on the cleaned data:
  1. bread at risk at one point;
  2. the suggestion to transfer it to another point;
  3. the transfer;
  4. kg saved goes up and the risk goes away.

  Rehearse it twice before 18 December.

## Order if time is short

1. A1, B1, C1–C2, C5, D1 (read only): the forecast and kg at risk are visible.
2. C3, C4, D2: you can act on the risk.
3. B2 backtest, C6, D3–D4, B3: measurement and polish.
