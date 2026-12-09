# Buby Solidale delivery checklist

Working branch: `migration`. Start at the first open checkbox in the delivery queue. If an issue already has work on another branch, inspect that work before implementing it again. When its acceptance check passes, change `[ ]` to `[x]`, append the commit or test evidence, update the local status in the [issue tracker](SUIVI-ISSUES.md), then take the next open box. The tracker links all 52 GitHub issues and lists their owners. Local completion and GitHub closure are recorded separately.

## Status on 9 December 2026

**Done: 7 of 26 delivery tasks** (01, 02, 03, 06, 13, 14, 15) and the journey half of 04 (04a), plus the authenticated workspaces listed under [Workspaces delivered](#workspaces-delivered). **Partly done:** 04b, 05, 09, 11, 12, 19. **Not started:** 07, 08, 10, 16, 17, 18, 20–26.

Latest evidence (9 Dec): the backend HTTP suite passes (`python -m unittest test_donations test_donation_batch test_rbac test_profiles test_volunteer_dashboard test_missions test_bookings test_pickup_points test_distributions test_volunteer_planning test_reports test_settings` with `backend/.venv`), 37 frontend logic specs pass (`npx vitest run src/app/features src/app/core/config`), and `npx ng build` succeeds with budget warnings only. Two TestBed specs (`dialog.service.spec.ts`, `public-layout.component.spec.ts`) fail under plain vitest because they need `ng test`. Nothing from this session is committed yet.

## Working baseline

- [x] Public Angular routes for Home, About and Actions. Desktop, tablet and phone layouts previously verified.
- [x] FastAPI health check and SQLite donation creation. Invalid offers return 422 and create no record. #4, #25.
- [x] Donor history and coordinator search by status and destination. Empty results, reset and recovery from an API error verified. #24.
- [x] Accept donations once. Accepted kg update the matching homepage collection. Hygiene uses the entered unit count. Repeated acceptance preserves totals. Evidence: commit `a478151`, temporary SQLite tests.

## Delivery queue

### Finish the donation journey first

- [x] **01 · List pickup points · API #22.** Confirm the point fields and filters with the contract owner (#3). Implement GET /api/v1/punti-ritiro from SQLite, including stock grouped by category. Pass tests for multiple points, a point without stock and an empty database. *Evidence: `backend/pickup_points.py`, `test_pickup_points.py` (empty DB, with/without stock). Also returns free capacity, kg on the way, 7-day shifts, 30-day distributions and the point's coordinators. Contract in [pickup-assignment.md](pickup-assignment.md).*
- [x] **02 · Assign a donation · API #26.** Agree how the existing accepted state maps to the assignment contract. PATCH /api/v1/donazioni/{id}/assegna receives id_punto_destinazione. Save destination and transition atomically. Test missing IDs, invalid state and repeat requests. Assignment must preserve the quantity already counted on acceptance. *Evidence: `test_assignment_rules` covers 404, 422, not-accepted 409, capacity 409, collected 409, repeat-safe 200, and homepage total counted once. Accept and assign are both written to `audit_logs`.*
- [x] **03 · Add assignment to Suivi des dons · UI #36.** Populate a named pickup-point selector from task 01. Show Affecter on eligible rows. Keep the row unchanged on failure and show its saved destination after success and refresh. *Evidence: /coordinator/donations “Dons et collectes” with accept + assign panel and recommended point; checked in the browser.*
- [x] **04a · Verify the whole journey · #43.** With synthetic data submit 5 kg, accept, assign, reload both pages and compare the SQLite destination and homepage increment of exactly 5 kg. *Evidence (8 Dec 2026, copy of demo DB): offer nº 8 = 5 kg Frutta e Verdura, accepted (200), assigned to Pôle de Lingotto (`id_punto = 2`), homepage Frutta e Verdura 13 → 18 kg (card 368 / 500 kg). Fixed on the way: donor sees point name (`nome_punto`), French category/storage labels, acceptance audited, `start-dev.bat` uses `backend/.venv`.*
- [ ] **04b · Field-specific server validation · #14, #28.** The donation form keeps the input on failure but shows one generic message. Still to do: map 422 details to the matching fields.

### Establish shared contracts and demo navigation

- [ ] **05 · Reconcile scope and contracts · #2, #3, #6.** *Partly done: implemented APIs are documented in RBAC.md, profile-contract.md, donation-batch.md, volunteer-dashboard.md and pickup-assignment.md. Still to do: [contratto_dati.md](contratto_dati.md) lists `/turni`, `/turni/{id}/prenota`, `/turni/{id}/disdici`, while the code serves `/api/v1/volunteer/missions` and `/api/v1/volunteer/bookings`; agree one version.* Record the agreed endpoint list, payloads, errors, lifecycle states, role visibility and tables in the [data contract](contratto_dati.md). Resolve the board’s 10 endpoints versus the document’s 12. Record owners and demo scope.
- [x] **06 · Complete Angular setup acceptance · #5.** The app already builds with SCSS. Demonstrate the Tailwind utility required by the issue or record the team’s agreed change to that criterion. *Evidence: Tailwind 4 through `@tailwindcss/postcss` (`frontend/.postcssrc.json`); utilities such as `grid gap-3` are used in templates.*
- [ ] **07 · Add Espace démo · #9.** Show Donateur, Volontaire and Coordinateur entry points. Each opens its role view and keeps working after a direct-link refresh.

### Prepare data and build the coordinator dashboard

- [ ] **08 · Verify structured data inputs · #7, #10, #17, #18, #29.** Reuse the closed raw-data, formula and cleaning work. Check required columns, units, dates and foreign keys before import. Test a valid file and a deliberately invalid row.
- [ ] **09 · Make fixtures and import repeatable · #12, #19, #41.** *Partly done: `seed_volunteer.py` loads repeatable shifts; stock (`giacenze`), distributions, beneficiaries and coordinator↔point links still have no fixtures, so stock and impact panels are empty in the demo DB.* Load synthetic stock alerts, pending donations and covered/uncovered shifts. Run against a fresh SQLite file, check row counts and foreign keys, and prove that a bad batch rolls back.
- [x] **10 · Publish KPI and stock alerts · API #21.** Return the agreed KPI fields and alerts. Independently calculate expected values from the fixture, including the 48-hour expiry window. *Evidence (9 Dec): `backend/reports.py` (migration 9, `reports.read`): GET /api/v1/kpi?dal&al returns the contract's `kpi_impatto` and `alert_scorte`, plus the previous period, CO2e, breakdowns by category and point, and a weekly trend. `test_reports.py` checks every figure against hand-computed fixture values (accepted-only, period edges, previous period, 48 h/threshold alerts, 422 on a reversed period).*
- [x] **11 · Design and connect the dashboard · UI #13, #27, #45.** *Done 9 Dec: the four tiles, trends and stock alerts read `GET /api/v1/kpi` (point and period filters; `dashboard.logic.ts` + spec), the pending-donations table reads `/donazioni`; the mock `dashboard.data.ts` is deleted and the page is in French. Each panel has its own loading and error state.* Build KPI tiles, stock by point/category and the pending-donations table. Connect KPI, points and donation reads. Check critical/surplus labels, empty sections and failure of a single panel against fixture results.
- [ ] **12 · Deliver data documentation and charts · #38, #39.** *Partly done: cleaning notebook, cleaned data and `report_qualita.md` exist in `data-ai-engine/`.* Reproduce the dictionary, quality counts and labelled charts from clean data. Reconcile chart totals with task 10.

### Complete volunteer scheduling

- [x] **13 · List shifts · API #23.** GET /api/v1/turni returns point, date, time slot, duration and state. Verify filters and an empty date range. *Evidence: served as GET /api/v1/volunteer/missions (path differs from the contract, see 05); `test_missions.py`.*
- [x] **14 · Reserve and cancel · API #30, #31.** Persist bookings and cancellations. Test an available shift, competing bookings, and cancellation by the wrong demo volunteer. *Evidence: POST /api/v1/volunteer/missions/{id}/booking and POST /api/v1/volunteer/bookings/{id}/cancel; `test_missions.test_booking`, `test_bookings` (deadline, private history and release).*
- [x] **15 · Build the volunteer workspace · UI #15, #35, #44.** Show available shifts and my reservations. Reserve, refresh, cancel and refresh again. Only show confirmation after the API succeeds. *Evidence: /volunteer, /volunteer/missions, /volunteer/bookings, /volunteer/impact.*

### Complete the six public designs

Use the page inventory below for composition. Tasks 16–18 finish the remaining reference pages.

- [ ] **16 · Bénévoles.** Build the page from reference 04. Wire its main volunteer CTA to scheduling and verify mobile navigation.
- [ ] **17 · Actualités.** Build reference 05. Connect news and events to working detail views, reuse the homepage events and label demo dates accurately. Agree any editorial API separately.
- [ ] **18 · Contact.** Build reference 06. Use the existing organization details and verify email/phone actions. If the team chooses server-side message submission, agree its data contract and test delivery before showing a sent confirmation.

### Finish operational scope and AI

- [ ] **19 · Confirm operations covered by the v4 contract.** *Partly done: stock detail readable (stocks, points). **Done 9 Dec:** `backend/distributions.py` (migration 7): POST /donazioni/{id}/ritira puts an assigned donation into stock, POST /distribuzioni gives stock to an anonymous household (new or known), refuses more than the stock and computes 2 meals/kg, GET /distribuzioni and GET /beneficiari. Tests: `test_distributions.py` (3 tests). Page /coordinator/distributions checked in the browser on a DB copy: 4 donations received, 9 kg given, stock 10 → 1 kg, 18 meals; no overflow at 375/768 px. **Done 9 Dec:** `backend/volunteer_planning.py` (migration 8): GET /coordinatore/volontari, GET/POST /turni, PATCH /turni/{id}/assegna, /completa (verified hours), /annulla; `test_volunteer_planning.py`. Page /coordinator/volunteers checked in the browser on a DB copy: shift planned, Noé assigned, Camille's attendance validated (hours 6 → 9). Still missing: manual stock correction, refusing an offer.* With #3, settle scope for stock detail, anonymous beneficiary registration, distribution recording, shift creation and completion. For retained operations, implement the documented endpoint and matching coordinator control. Verify stock, equivalent meals and completed hours on SQLite fixtures. Record deferred operations explicitly.
- [ ] **20 · Prepare synthetic AI inputs · #8, #11, #16.** Agree labels and expected fields, build the test corpus and verify that anonymization masks the marked personal data.
- [ ] **21 · Implement and evaluate extraction · #20, #33, #40, #42.** Run the internal service on the corpus. Record measured results, ambiguous cases and review rules.
- [ ] **22 · Connect communications and analysis · API #32, #34.** List anonymized communications and persist analysis results. Verify failures and pending human review before applying any operational change.
- [ ] **23 · Build the coordinator review screen · #37, #46, #50.** Show source, proposed extraction and review state. Confirm the review actions against the agreed contract. Exercise an offer, a volunteer message and an operator note with synthetic data.

### Verify and hand over

- [ ] **24 · Verify all integrated screens · #47.** Exercise loading, empty, validation, failure, retry and success. Test keyboard operation, labelled inputs, mobile navigation, image loading and horizontal overflow. Compare changed public screens to references on phone, tablet and desktop; check wide-screen alignment.
- [ ] **25 · Validate delivery from a clean checkout · #48, #49.** Follow the setup docs for Angular, FastAPI and SQLite, run automated tests and the production build. Check tracked files for secrets and real personal data.
- [ ] **26 · Rehearse and deliver · #51, #52.** Run the full synthetic demo twice, record timings and classify remaining blockers. Link evidence and reviewed PRs in the tracker. Leave administrative test issue #1 to its owner.

## Page design inventory

| Page or workspace | Design to use or produce | Status / task |
|---|---|---|
| Accueil / | [01 homepage](../frontend/design-references/01-homepage.png). Hero collage, mission, impact, needs with progress, community and events. | Built; regression check 24 |
| À propos /a-propos | [02 about](../frontend/design-references/02-about.webp). Editorial hero, mission video, metrics, values and team. | Built |
| Nos actions /nos-actions | [03 actions](../frontend/design-references/03-actions.webp). Filters, initiative cards, engagement CTA, impact and process. | Built |
| Bénévoles | [04 volunteers](../frontend/design-references/04-volunteers.webp). Reproduce this public recruitment page and its path to scheduling. | 16 |
| Actualités | [05 news](../frontend/design-references/05-news.png). Public news listing and details. | 17 |
| Contact | [06 contact](../frontend/design-references/06-contact.webp). Contact information and actions. | 18 |
| Espace démo | Compact three-role entry using the existing shell. | 07 |
| Faire un don /donate | Multi-product offer form, confirmation and donor history. | Built; field-level server errors in 04b |
| Dons et collectes /coordinator/donations | Filterable list, status, quantity, acceptance, destination selector and assignment feedback. | Built ([design](../frontend/design-references/Coordinator%20designs/Dons%20et%20collectes.png)); 03 done |
| Coordinator dashboard /coordinator | KPI tiles, stock alerts and pending offers; adapt tables to mobile. | Built and connected to live data (9 Dec) |
| Stocks et péremptions /coordinator/stocks | [Design](../frontend/design-references/Coordinator%20designs/Stocks%20et%20p%C3%A9remptions.png). Stock by point, capacity, 48 h waste risk, shortages. | Built on live data; stock actions wait for 19 |
| Points de retrait /coordinator/points | [Design](../frontend/design-references/Coordinator%20designs/Points%20de%20retrait.png). Point cards with photo, capacity, incoming kg, shifts; detail with stock, incoming donations, 7-day shifts, 30-day activity. | Built on live data (9 Dec). Detail panel now shows per-point figures and refreshes on selection; browser re-check of that last change was interrupted |
| Donor workspace /donor, /donor/donations, /donor/impact | Donor designs. Dashboard, “Mes dons” with detail drawer and timeline, impact (2.5 kg CO2e/kg, 2 meals/kg). | Built |
| Volunteer workspace /volunteer… | Schedule and reservations, available/booked states, reserve and cancel controls. | Built; 15 done |
| Bénévoles /coordinator/volunteers | Shift planning by day (to fill / to validate / all), new-shift dialog, assign, validate attendance, cancel; team list with verified hours and offered weekdays. | Built on live data (9 Dec) |
| Paramètres /coordinator/settings | Sections: points (name, district, capacity ≥ stock + kg on the way, add a point), stock thresholds per category with live state, my points (referent), security (password change closes other sessions, close other sessions). Profile stays on « Mon profil ». | Built (9 Dec): `coordinator_settings.py` (migration 10), `account_security.py`, `test_settings.py`; checked in the browser on a DB copy |
| Rapport et impact /coordinator/reports | 7 d / 30 d / 90 d / 12 months; 6 KPI tiles vs previous period; weekly collected-vs-distributed chart with tooltip and data table; by category; by point; stock alerts; CSV export. | Built on live data (9 Dec) |
| Distributions /coordinator/distributions | Receive arrivals into stock, anonymous household distribution form, 30-day history and KPIs. | Built on live data (9 Dec); shift planning still in 19 |
| AI review | Communications list, anonymized text, extracted fields and human review actions. | 23 |

The operational views use the existing design tokens, illustrated icons and shared layout. Only the six public pages have supplied visual references.

### Volunteer dashboard (read-only)
- [x] Database-backed completed missions, verified hours, upcoming bookings, available shifts and recent activity.
- [x] Anonymous and unauthorized reads rejected; personal bookings, activity and totals scoped to the signed-in volunteer.
- [x] Synthetic development fixtures tested for same-day repeatability and valid foreign keys.
- [x] Production build passed. Chrome checked the seeded dashboard at 1440, 768 and 390 pixels, booking expansion, image loading and the profile route.
- [x] Booking creation and cancellation delivered separately in tasks 14 and 15.

## Workspaces delivered

- [x] Accounts: register, login, logout, eight-hour sessions, coordinator invitations (`invite_coordinator.py`), administrator bootstrap (`provision_admin.py`).
- [x] RBAC: roles, permissions and `audit_logs` checked on every route ([RBAC.md](RBAC.md)); startup migrations 1–6.
- [x] Profiles for every role ([profile-contract.md](profile-contract.md)).
- [x] Donor: dashboard, Faire un don (multi-product batch), Mes dons, Mon impact.
- [x] Volunteer: dashboard, missions and booking, bookings and cancellation, impact.
- [x] Coordinator: Dons et collectes, Stocks et péremptions, Points de retrait. Dashboard still static (11).

## Notifications (9 Dec)

- [x] In-app notifications for donors, volunteers and coordinators: `backend/notifications.py` (migration 11), hooks in every workflow, `test_notifications.py` (2 tests), header bell with panel. Checked in the browser on a DB copy (donation round trip, read, read all, phone). See [notifications.md](notifications.md).

- [x] Donor timeline « Suivi de mon don » from the offer to the families (first in, first out), `test_journey.py` (2 tests). See [donation-journey.md](donation-journey.md).

## Next steps, in order

1. Re-check the Points de retrait detail panel in the browser after the latest change, then commit this session's work.
2. 19: distributions and volunteer planning done; remaining are manual stock correction and refusing an offer. All eight sidebar pages exist and read live data.
3. 09: fixtures for stock, distributions, beneficiaries and coordinator↔point links so the demo shows non-empty figures.
4. ~~10 + 11: GET /api/v1/kpi and connect the coordinator dashboard.~~ Done 9 Dec.
5. 05 and 04b: reconcile the shift endpoints in the contract; field-level validation on Faire un don.
6. 07, 16–18: Espace démo and the three remaining public pages; then AI tasks 20–23 and hand-over 24–26.
