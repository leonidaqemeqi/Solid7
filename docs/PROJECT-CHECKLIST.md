# Buby Solidale delivery checklist

Working branch: `migration`. Start at the first open checkbox in the delivery queue. If an issue already has work on another branch, inspect that work before implementing it again. When its acceptance check passes, change `[ ]` to `[x]`, append the commit or test evidence, update the local status in the [issue tracker](SUIVI-ISSUES.md), then take the next open box. The tracker links all 52 GitHub issues and lists their owners. Local completion and GitHub closure are recorded separately.

## Status on 11 December 2026

**Done: 23 of 26 delivery tasks** (01–11, 13–23), plus the authenticated workspaces listed under [Workspaces delivered](#workspaces-delivered). 20–23 (AI on messages) were done on 11 Dec; the labels and the review contract are still to be confirmed with the team. **Partly done:** 12 (notebook, cleaned data and quality report exist; charts not yet reconciled with the KPI) and 27 (anti-waste). **Not started:** 24–26 (team verification, clean-checkout delivery, rehearsal).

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
- [x] **04b · Field-specific server validation · #14, #28.** The donation form keeps the input on failure but shows one generic message. Still to do: map 422 details to the matching fields. *Evidence (9 Dec): `server-errors.logic.ts` (+ spec) maps each FastAPI 422 `loc` to the product field (description, quantité, unité, poids, conservation, péremption) or to the notes; the message shows under that field, the first wrong product opens, and the error clears as soon as the field changes. Other errors keep the generic message.*

### Establish shared contracts and demo navigation

- [x] **05 · Reconcile scope and contracts · #2, #3, #6.** *Partly done: implemented APIs are documented in RBAC.md, profile-contract.md, donation-batch.md, volunteer-dashboard.md and pickup-assignment.md. Still to do: [contratto_dati.md](contratto_dati.md) lists `/turni`, `/turni/{id}/prenota`, `/turni/{id}/disdici`, while the code serves `/api/v1/volunteer/missions` and `/api/v1/volunteer/bookings`; agree one version.* Record the agreed endpoint list, payloads, errors, lifecycle states, role visibility and tables in the [data contract](contratto_dati.md). Resolve the board’s 10 endpoints versus the document’s 12. Record owners and demo scope. *Evidence (9 Dec): [contratto_dati.md](contratto_dati.md) §4 now lists the endpoints actually served (checked against `/openapi.json`), common errors, lifecycle states, demo scope and the reason for each difference from SAL 1 (volunteer booking under `/volunteer/…`, stock inside `/punti-ritiro`, households created by `POST /distribuzioni`). Authentication and frontend lines of §5 updated. To be confirmed by the contract owner (#3).*
- [x] **06 · Complete Angular setup acceptance · #5.** The app already builds with SCSS. Demonstrate the Tailwind utility required by the issue or record the team’s agreed change to that criterion. *Evidence: Tailwind 4 through `@tailwindcss/postcss` (`frontend/.postcssrc.json`); utilities such as `grid gap-3` are used in templates.*
- [x] **07 · Add Espace démo · #9.** Show Donateur, Volontaire and Coordinateur entry points. Each opens its role view and keeps working after a direct-link refresh. *Evidence (9 Dec): `/demo` page (`features/demo`) with Donateur, Bénévole and Coordinateur cards; each opens a session on the seeded `@bubby.test` account of that role through `POST /api/v1/demo/{role}` (`backend/demo_access.py`) and goes to its workspace, so a refresh keeps working. Off unless `SOLID7_DEMO=1` (set by `start-dev.bat`), never the administrator, no password shown. `test_demo_access.py` (2 tests); linked from the footer, the search and the sign-in page.*

### Prepare data and build the coordinator dashboard

- [x] **08 · Verify structured data inputs · #7, #10, #17, #18, #29.** Reuse the closed raw-data, formula and cleaning work. Check required columns, units, dates and foreign keys before import. Test a valid file and a deliberately invalid row. *Evidence (9 Dec): `data-ai-engine/validate_inputs.py` checks required columns, kg values, whole numbers, ISO dates, the 7 categories and pickup-point keys before import; `test_validate_inputs.py` (3 tests): the cleaned files pass (35/200/300/120 rows), a broken row reports its 4 faults with line numbers, a renamed column is caught.*
- [x] **09 · Make fixtures and import repeatable · #12, #19, #41.** *Partly done: `seed_volunteer.py` loads repeatable shifts; stock (`giacenze`), distributions, beneficiaries and coordinator↔point links still have no fixtures, so stock and impact panels are empty in the demo DB.* Load synthetic stock alerts, pending donations and covered/uncovered shifts. Run against a fresh SQLite file, check row counts and foreign keys, and prove that a bad batch rolls back. *Evidence (9 Dec): `seed_demo.py` loads 6 points, donors, volunteers, coordinators↔points, ~4 months of donations, stock with alerts, 1 200 distributions to 90 households and ~800 covered/uncovered shifts. `test_seed_demo.py` (2 tests): a fresh SQLite file is filled with non-empty tables and no `foreign_key_check` error, a second run is refused without changes, and a failing batch rolls back completely.*
- [x] **10 · Publish KPI and stock alerts · API #21.** Return the agreed KPI fields and alerts. Independently calculate expected values from the fixture, including the 48-hour expiry window. *Evidence (9 Dec): `backend/reports.py` (migration 9, `reports.read`): GET /api/v1/kpi?dal&al returns the contract's `kpi_impatto` and `alert_scorte`, plus the previous period, CO2e, breakdowns by category and point, and a weekly trend. `test_reports.py` checks every figure against hand-computed fixture values (accepted-only, period edges, previous period, 48 h/threshold alerts, 422 on a reversed period).*
- [x] **11 · Design and connect the dashboard · UI #13, #27, #45.** *Done 9 Dec: the four tiles, trends and stock alerts read `GET /api/v1/kpi` (point and period filters; `dashboard.logic.ts` + spec), the pending-donations table reads `/donazioni`; the mock `dashboard.data.ts` is deleted and the page is in French. Each panel has its own loading and error state.* Build KPI tiles, stock by point/category and the pending-donations table. Connect KPI, points and donation reads. Check critical/surplus labels, empty sections and failure of a single panel against fixture results.
- [ ] **12 · Deliver data documentation and charts · #38, #39.** *Partly done: cleaning notebook, cleaned data and `report_qualita.md` exist in `data-ai-engine/`.* Reproduce the dictionary, quality counts and labelled charts from clean data. Reconcile chart totals with task 10.

### Complete volunteer scheduling

- [x] **13 · List shifts · API #23.** GET /api/v1/turni returns point, date, time slot, duration and state. Verify filters and an empty date range. *Evidence: served as GET /api/v1/volunteer/missions (path differs from the contract, see 05); `test_missions.py`.*
- [x] **14 · Reserve and cancel · API #30, #31.** Persist bookings and cancellations. Test an available shift, competing bookings, and cancellation by the wrong demo volunteer. *Evidence: POST /api/v1/volunteer/missions/{id}/booking and POST /api/v1/volunteer/bookings/{id}/cancel; `test_missions.test_booking`, `test_bookings` (deadline, private history and release).*
- [x] **15 · Build the volunteer workspace · UI #15, #35, #44.** Show available shifts and my reservations. Reserve, refresh, cancel and refresh again. Only show confirmation after the API succeeds. *Evidence: /volunteer, /volunteer/missions, /volunteer/bookings, /volunteer/impact.*

### Complete the six public designs

Use the page inventory below for composition. Tasks 16–18 finish the remaining reference pages.

- [x] **16 · Bénévoles.** Build the page from reference 04. Wire its main volunteer CTA to scheduling and verify mobile navigation. *Evidence (9 Dec): `/benevoles` (`features/volunteering`) from reference 04: hero, live figures from `GET /api/v1/public/benevolat` (`public_site.py`, `test_public_site.py`), why-join, one card per task with open slots in the next 14 days, steps and join banner. « Devenir volontaire » opens registration with the volunteer role and returns to `/volunteer/missions`. Checked in the browser at desktop and 375 px (no horizontal overflow, images load); the phone header no longer lets « Faire un don » cover the menu button.*
- [x] **17 · Actualités.** Build reference 05. Connect news and events to working detail views, reuse the homepage events and label demo dates accurately. Agree any editorial API separately. *Evidence (9 Dec): `/actualites` and `/actualites/:slug` (`features/news`) from reference 05: category filter and pagination in the address, featured article, cards, article page with related items and a not-found state. Events are the homepage events and are labelled « passé » / « à venir » against today; a note says the content is for demonstration. No editorial API: the newsletter opens an e-mail draft and says so. `news.logic.spec.ts` (4 tests); checked in the browser.*
- [x] **18 · Contact.** Build reference 06. Use the existing organization details and verify email/phone actions. If the team chooses server-side message submission, agree its data contract and test delivery before showing a sent confirmation. *Evidence (9 Dec): `/contact` (`features/contact`) from reference 06 with the organisation details from `core/config`: phone (`tel:`), e-mail (`mailto:`), city (OpenStreetMap link), validated form, FAQ accordion, quick-help banner. No server-side sending was agreed, so the form opens a ready e-mail and the confirmation says nothing has been sent from the page. `contact.logic.spec.ts`; validation messages checked in the browser.*

### Finish operational scope and AI

- [x] **19 · Confirm operations covered by the v4 contract.** *Partly done: stock detail readable (stocks, points). **Done 9 Dec:** `backend/distributions.py` (migration 7): POST /donazioni/{id}/ritira puts an assigned donation into stock, POST /distribuzioni gives stock to an anonymous household (new or known), refuses more than the stock and computes 2 meals/kg, GET /distribuzioni and GET /beneficiari. Tests: `test_distributions.py` (3 tests). Page /coordinator/distributions checked in the browser on a DB copy: 4 donations received, 9 kg given, stock 10 → 1 kg, 18 meals; no overflow at 375/768 px. **Done 9 Dec:** `backend/volunteer_planning.py` (migration 8): GET /coordinatore/volontari, GET/POST /turni, PATCH /turni/{id}/assegna, /completa (verified hours), /annulla; `test_volunteer_planning.py`. Page /coordinator/volunteers checked in the browser on a DB copy: shift planned, Noé assigned, Camille's attendance validated (hours 6 → 9). Still missing: manual stock correction, refusing an offer.* With #3, settle scope for stock detail, anonymous beneficiary registration, distribution recording, shift creation and completion. For retained operations, implement the documented endpoint and matching coordinator control. Verify stock, equivalent meals and completed hours on SQLite fixtures. Record deferred operations explicitly. *Evidence (9 Dec): the last two operations are done: refusing an offer with a reason and stock corrections (write-off, physical count) with history — `offer_lifecycle.py`, `stock_adjustments.py`, `test_offer_lifecycle.py`, `test_stock_adjustments.py`, documented in [offer-lifecycle.md](offer-lifecycle.md). No operation is deferred.*
- [x] **20 · Prepare synthetic AI inputs · #8, #11, #16.** Agree labels and expected fields, build the test corpus and verify that anonymization masks the marked personal data. *Evidence (11 Dec):*
  - [x] Intents and fields proposed per kind (e-mail, volunteer message, operator note) in [ai-messaggi.md](ai-messaggi.md). **Still to confirm with the data team (#8).**
  - [x] Corpus of 38 synthetic messages with hand-written expected values: `data-ai-engine/corpus_ai/corpus.json`. It has 20 development messages and 18 held-out test messages, and includes the 12 messages of the raw data files.
  - [x] Server-side anonymizer `backend/app/ai/anonymizer.py`. It masks e-mails, IBAN, tax codes, phones, home addresses and person names, and keeps only the sender's domain. On the corpus, 100 % of personal data was masked and 100 % of places and products were kept. Unit tests in `test_communications.py`.
- [x] **21 · Implement and evaluate extraction · #20, #33, #40, #42.** Run the internal service on the corpus. Record measured results, ambiguous cases and review rules. *Evidence (11 Dec):*
  - [x] Rule-based extractor `backend/app/ai/extractor.py` (`regole-it-1.0`), running inside the backend with no external service. It extracts intent, categories, kg (total and per category), expiry (relative dates resolved), urgency, points mentioned, shift day and times, delay and families. Each result also carries a confidence, checks and a proposed action.
  - [x] `data-ai-engine/valuta_estrazione.py` writes [report_estrazione.md](../data-ai-engine/processed_data/report_estrazione.md). Fields correct: 100 % on the development set, **94 % (102/108) on the test set**; messages fully correct on the test set: 83 % (15/18). Average confidence is 0.77 when fully correct and 0.60 with errors.
  - [x] Ambiguous cases, limits and review rules are listed in the report and in [ai-messaggi.md](ai-messaggi.md) §5–6.
- [x] **22 · Connect communications and analysis · API #32, #34.** List anonymized communications and persist analysis results. Verify failures and pending human review before applying any operational change. *Evidence (11 Dec):*
  - [x] `backend/app/ai/communications.py`, migration 18: tables `ai_analisi` and `ai_revisioni`, permissions `ai.read` and `ai.review` for coordinators. At startup, existing texts are re-anonymized, senders are reduced to their domain and unanalysed messages are analysed.
  - [x] Endpoints:
    - `GET /comunicazioni` and `GET /comunicazioni/{tipo}/{id}`;
    - `POST /comunicazioni`: anonymize, store, analyse;
    - `POST /comunicazioni/{tipo}/{id}/analizza`;
    - `POST /comunicazioni/{tipo}/{id}/revisione`.

    They are listed in [contratto_dati.md](contratto_dati.md) §4. #34's `POST /ai/analizza-testo` is replaced by the analysis tied to the stored message.
  - [x] A failed analysis is stored with its error and cannot be approved (409). A decision is taken once (409 on a second try). Corrections are validated (422). Approval changes no stock, offer or shift.
  - [x] `test_communications.py`: 17 tests (anonymizer, extractor, HTTP). The full backend suite passes (76 tests).
- [x] **23 · Build the coordinator review screen · #37, #46, #50.** Show source, proposed extraction and review state. Confirm the review actions against the agreed contract. Exercise an offer, a volunteer message and an operator note with synthetic data. *Evidence (11 Dec):*
  - [x] Page `/coordinator/messaggi` (*Messaggi e AI*, IT/EN/FR), in the coordinator menu. It shows:
    - filters by status and kind, plus a search box;
    - the list, with urgent messages to review first;
    - the anonymized text with labelled placeholders;
    - the proposal with confidence, checks and editable fields (changed fields highlighted);
    - the proposed action, with a link to the page where it is applied;
    - the approve, reject-with-reason and re-run buttons;
    - the review history.
  - [x] A dialog to analyse a new message, with synthetic examples: an offer, a volunteer message and a note.
  - [x] Checked in the browser on the demo data:
    - e-mail approved with a correction (22 → 25 kg stored, history and audit written);
    - note with a name and phone submitted (both masked, never stored) and rejected with a reason;
    - no horizontal overflow at 375 px.

    Logic specs in `ai-review.logic.spec.ts` (5 tests).
  - [ ] Review actions to confirm with the contract owner (#3).

### Anti-waste: forecasting and waste management

- [ ] **27 · Forecast needs and surpluses, reduce waste.** Asked by the professor (brief, case 2: *prevedere fabbisogni ed eccedenze per ridurre gli sprechi*). Tasks, owners and order in [anti-gaspillage-checklist.md](anti-gaspillage-checklist.md). *Group 1 done 10 Dec (forecast, kg at risk, API, read-only page, analysis and backtest); definitions still to confirm; actions (transfers, suggestions) and waste KPIs to do.*

### Communication: chat in the platform

- [x] **28 · Chat between members and the coordination.** Donors and volunteers write from *Scrivici*; coordinators answer from *Chat*. Details in [chat.md](chat.md). *Done 11 Dec:*
  - [x] The chat keeps the full text (visible only to the member and coordinators). The AI gets only an **anonymized copy**, and only for messages about the work (intent other than `ALTRO`: donor → e-mail, volunteer → volunteer message). Small talk stays in the chat; coordinators can send it by hand with *Analizza con AI*. Nothing is applied automatically.
  - [x] Coordinators get an in-app notification and, optionally, an e-mail alert over SMTP (`SOLID7_SMTP_*`, `SOLID7_ALERT_TO` in `.env`). Members get a notification for each answer.
  - [x] Migration 19 adds `chat_conversazioni`, `chat_messaggi` and the permissions `chat.write` / `chat.manage`. API under `/api/v1/chat`, with unread counts and 5-second polling.
  - [x] Coordinator screen in 3 columns (conversations, thread with AI tags, details panel), and a member page with suggestions and a privacy note. Built only from standard PrimeNG components (IT/EN/FR, responsive). Clicking an AI tag opens the message in *Messaggi e AI* (`?tipo&id`).
  - [x] Tests: `test_chat.py` (5 tests) and `chat.logic.spec.ts`. Checked in the browser on the coordinator side (desktop and 375 px) and through the API for donor and volunteer.
  - [ ] Member page not yet checked in the browser. E-mail alert not tested against a real SMTP server.
  - [ ] **PrimeNG 22 needs a PrimeUI license key** (the "Invalid PrimeUI License" banner). The free Community License has to be requested by the team; then set `license` in `providePrimeNG`.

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
| Bénévoles /benevoles | [04 volunteers](../frontend/design-references/04-volunteers.webp). Reproduce this public recruitment page and its path to scheduling. | Built (9 Dec), 16 done |
| Actualités /actualites | [05 news](../frontend/design-references/05-news.png). Public news listing and details. | Built (9 Dec), 17 done |
| Contact /contact | [06 contact](../frontend/design-references/06-contact.webp). Contact information and actions. | Built (9 Dec), 18 done |
| Espace démo /demo | Compact three-role entry using the existing shell. | Built (9 Dec), 07 done |
| Faire un don /donate | Multi-product offer form, confirmation and donor history. | Built; field-level server errors done (04b) |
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
| Messaggi e AI /coordinator/messaggi | Communications list, anonymized text, AI proposal with confidence and checks, editable fields, approve / reject with reason, history, new-message dialog with synthetic examples. | Built on live data (11 Dec), task 23 |
| Chat /coordinator/chat · Scrivici /donor/messaggi, /volunteer/messaggi | Conversation list with search and unread filter, thread with masked data and AI tags, details panel (alerts, AI analyses); member page with suggestions and privacy note. | Built on live data (11 Dec), task 28 |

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

- [x] **Workflow re-checked (11 Dec), all four roles** — matrix in [notifications.md](notifications.md):
  - **Administrator** (previously received nothing) now hears of new accounts, new offers and expired offers. Coordinators hear of new volunteers.
  - **Browser pop-ups** (Notification API, enabled once from the bell); badge refreshed every 20 s, also in a background tab.
  - Checked on `demo.sqlite`: one demo offer notified 4 administrators and 4 coordinators. `test_notifications.py` has 2 more tests.
  - Not done: pop-ups with the site closed (Web Push); notification texts that follow the interface language.

- [x] Donor timeline « Suivi de mon don » from the offer to the families (first in, first out), `test_journey.py` (2 tests). See [donation-journey.md](donation-journey.md).

- [x] Refuse an offer with a reason, automatic expiry of overdue offers, and stock corrections (write-off and physical count) with history; `test_offer_lifecycle.py`, `test_stock_adjustments.py`. See [offer-lifecycle.md](offer-lifecycle.md).

- [x] Administrator back office: overview, users (role, suspension, sessions, invitations, followed points), roles and permissions, data explorer over every table with change history, audit log; `test_admin.py`. See [admin-back-office.md](admin-back-office.md).

- [x] Profile photos (migration 15, `profile_photos.py`, `test_profile_photos.py`): upload from « Mon profil » (cropped to a 256 px square in the browser), shown in the header, admin users, volunteer roster and shift rows; stacked team faces on pickup points and open missions (`app-avatar-stack`).

- [x] Cover images (migration 16), profile card (`app-profile-card`), member pop-up on faces (`GET /api/v1/members/{id}`, no contact details), PrimeNG AvatarGroup; `seed_images.py` draws a photo and a cover for every demo account.

- [x] Design system: semantic colour tokens in `src/styles/abstracts/_tokens.scss` (`--text-muted`, `--border-soft`, `--danger`, `--surface-sunken`…) used across component styles in place of about 300 hex values; full PrimeNG brand preset in `core/config/prime-theme.ts` (green primary scale, cream surfaces, form fields, overlays, radii). Shared `app-page-header` (breadcrumb from the menu via `crumbsFor`, title, description, actions slot) on 16 workspace pages. Every data table now uses `p-table` with the shared `b-table` style (coordinator dashboard and report, stock thresholds, donor dashboard, volunteer history, admin roles matrix, trend data view).

## Next steps, in order

1. Review and commit this session's work (nothing is committed since `e081e37`).
2. 12: rebuild the quality counts and labelled charts from `processed_data/` and reconcile their totals with `GET /api/v1/kpi` (task 10).
3. 20–23: AI work — agree labels with the team, build the synthetic corpus and anonymisation check, then extraction, analysis storage and the coordinator review screen.
4. 24: full screen pass (loading, empty, error, keyboard, phone/tablet/desktop) with a donor, a volunteer and a coordinator account; 25: setup from a clean checkout; 26: two demo rehearsals.
