# Buby Solidale delivery checklist

Working branch: `migration`. Start at the first open checkbox in the delivery queue. If an issue already has work on another branch, inspect that work before implementing it again. When its acceptance check passes, change `[ ]` to `[x]`, append the commit or test evidence, update the local status in the [issue tracker](SUIVI-ISSUES.md), then take the next open box. The tracker links all 52 GitHub issues and lists their owners. Local completion and GitHub closure are recorded separately.

## Working baseline

- [x] Public Angular routes for Home, About and Actions. Desktop, tablet and phone layouts previously verified.
- [x] FastAPI health check and SQLite donation creation. Invalid offers return 422 and create no record. #4, #25.
- [x] Donor history and coordinator search by status and destination. Empty results, reset and recovery from an API error verified. #24.
- [x] Accept donations once. Accepted kg update the matching homepage collection. Hygiene uses the entered unit count. Repeated acceptance preserves totals. Evidence: commit `a478151`, temporary SQLite tests.

## Delivery queue

### Finish the donation journey first

- [ ] **01 · List pickup points · API #22.** Confirm the point fields and filters with the contract owner (#3). Implement GET /api/v1/punti-ritiro from SQLite, including stock grouped by category. Pass tests for multiple points, a point without stock and an empty database.
- [ ] **02 · Assign a donation · API #26.** Agree how the existing accepted state maps to the assignment contract. PATCH /api/v1/donazioni/{id}/assegna receives id_punto_destinazione. Save destination and transition atomically. Test missing IDs, invalid state and repeat requests. Assignment must preserve the quantity already counted on acceptance.
- [ ] **03 · Add assignment to Suivi des dons · UI #36.** Populate a named pickup-point selector from task 01. Show Affecter on eligible rows. Keep the row unchanged on failure and show its saved destination after success and refresh.
- [ ] **04 · Finish donor validation and verify the whole journey · #14, #28, #43.** Display field-specific server validation while retaining input. With synthetic data submit 5 kg, accept, assign, reload both pages and compare the SQLite destination and homepage increment of exactly 5 kg.

### Establish shared contracts and demo navigation

- [ ] **05 · Reconcile scope and contracts · #2, #3, #6.** Record the agreed endpoint list, payloads, errors, lifecycle states, role visibility and tables in the [data contract](contratto_dati.md). Resolve the board’s 10 endpoints versus the document’s 12. Record owners and demo scope.
- [ ] **06 · Complete Angular setup acceptance · #5.** The app already builds with SCSS. Demonstrate the Tailwind utility required by the issue or record the team’s agreed change to that criterion.
- [ ] **07 · Add Espace démo · #9.** Show Donateur, Volontaire and Coordinateur entry points. Each opens its role view and keeps working after a direct-link refresh.

### Prepare data and build the coordinator dashboard

- [ ] **08 · Verify structured data inputs · #7, #10, #17, #18, #29.** Reuse the closed raw-data, formula and cleaning work. Check required columns, units, dates and foreign keys before import. Test a valid file and a deliberately invalid row.
- [ ] **09 · Make fixtures and import repeatable · #12, #19, #41.** Load synthetic stock alerts, pending donations and covered/uncovered shifts. Run against a fresh SQLite file, check row counts and foreign keys, and prove that a bad batch rolls back.
- [ ] **10 · Publish KPI and stock alerts · API #21.** Return the agreed KPI fields and alerts. Independently calculate expected values from the fixture, including the 48-hour expiry window.
- [ ] **11 · Design and connect the dashboard · UI #13, #27, #45.** Build KPI tiles, stock by point/category and the pending-donations table. Connect KPI, points and donation reads. Check critical/surplus labels, empty sections and failure of a single panel against fixture results.
- [ ] **12 · Deliver data documentation and charts · #38, #39.** Reproduce the dictionary, quality counts and labelled charts from clean data. Reconcile chart totals with task 10.

### Complete volunteer scheduling

- [ ] **13 · List shifts · API #23.** GET /api/v1/turni returns point, date, time slot, duration and state. Verify filters and an empty date range.
- [ ] **14 · Reserve and cancel · API #30, #31.** Persist bookings and cancellations. Test an available shift, competing bookings, and cancellation by the wrong demo volunteer.
- [ ] **15 · Build the volunteer workspace · UI #15, #35, #44.** Show available shifts and my reservations. Reserve, refresh, cancel and refresh again. Only show confirmation after the API succeeds.

### Complete the six public designs

Use the page inventory below for composition. Tasks 16–18 finish the remaining reference pages.

- [ ] **16 · Bénévoles.** Build the page from reference 04. Wire its main volunteer CTA to scheduling and verify mobile navigation.
- [ ] **17 · Actualités.** Build reference 05. Connect news and events to working detail views, reuse the homepage events and label demo dates accurately. Agree any editorial API separately.
- [ ] **18 · Contact.** Build reference 06. Use the existing organization details and verify email/phone actions. If the team chooses server-side message submission, agree its data contract and test delivery before showing a sent confirmation.

### Finish operational scope and AI

- [ ] **19 · Confirm operations covered by the v4 contract.** With #3, settle scope for stock detail, anonymous beneficiary registration, distribution recording, shift creation and completion. For retained operations, implement the documented endpoint and matching coordinator control. Verify stock, equivalent meals and completed hours on SQLite fixtures. Record deferred operations explicitly.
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
| Faire un don /faire-un-don | Five-field offer form, confirmation and donor history. | Built; finish validation in 04 |
| Suivi des dons /coordinateur/dons | Filterable list, status, quantity, acceptance, destination selector and assignment feedback. | Built through acceptance; 03 |
| Coordinator dashboard | KPI tiles, stock alerts and pending offers; adapt tables to mobile. | Dashboard built at /coordinateur; KPI and stock fixtures, live donation read. API integration remains in 11. |
| Volunteer workspace | Schedule and reservations, available/booked states, reserve and cancel controls. | 15 |
| Coordinator operations | Anonymous beneficiary and distribution form; shift planning and completion controls. | Scope decision in 19 |
| AI review | Communications list, anonymized text, extracted fields and human review actions. | 23 |

The operational views use the existing design tokens, illustrated icons and shared layout. Only the six public pages have supplied visual references.
