# Donation journey (donor timeline)

`GET /api/v1/donazioni/{id}/percorso`: a donor gets their own donations (404 otherwise), coordinators any.
Backend `backend/app/donations/journey.py`, tests `backend/tests/test_journey.py`. Page `/donor/donations/{id}`
(« Suivi de mon don »), opened from the Mes dons drawer and from the donor's notifications.

Steps: offered → accepted → assigned to a point → in stock → given to families (or expired).
Times come from `audit_logs`; when an action was not logged (seeded history) the acceptance date stands in
and the step shows a date without a time (`approx`).

Families: distributions are stored per point and category, not per donation, so the donation is traced
first in, first out: at a point, the oldest kg collected leave first. The page shows anonymous households
(size, district, kg, date), never an identifier, plus kg given, families, people and meals (2 per kg).
