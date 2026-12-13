# Administrator back office

Pages under `/admin` (role `administrator`), grouped in the menu as Pilotage, Personnes, Activité and Système; the API lives in `backend/app/admin/backoffice.py` (migration 14), tests in
`backend/tests/test_admin.py`. Every route checks a permission server-side.

| Page | Path | What it does |
|---|---|---|
| Vue d’ensemble | `/admin` | Accounts by role, donations by state, stock, distributions, recent activity, shortcuts |
| Utilisateurs | `/admin/users` | Search and filter accounts; side panel: rename, change role, suspend or reactivate, close sessions, points followed by a coordinator, last actions. Coordinator invitation links (single use, 7 days) |
| Rôles et permissions | `/admin/roles` | Grant or remove a permission per role; the permissions the back office needs cannot be removed from administrators |
| Donateurs, Bénévoles, Foyers aidés, Dons, Stocks et points, Distributions | `/admin/gestion/:area` | One page per area with its 1–4 tables as tabs (`?vue=`), French column names; a reference opens the linked row in its own area. Defined in `AREAS` (`admin.logic.ts`) |
| Base de données | `/admin/data/:table` | Advanced: every table: search, sort, filter on a column, follow references, add, edit and delete where the table allows it |
| Journal d’audit | `/admin/audit` | Every recorded action, filtered by type or by account; read-only |

## Safety rules

- Secrets are never sent: password hashes and salts, session and invitation tokens, volunteer access codes.
- Each table in `admin.TABLES` says whether rows can be added, edited or deleted. Accounts are changed only from
  the users page; roles, permissions, the audit log and history tables are read-only in the explorer.
- The database still enforces its own rules (foreign keys, CHECK constraints, triggers): a refused change returns
  a French error and nothing is written. A pickup point that still has stock cannot be deleted, for example.
- An administrator cannot suspend themself or change their own role, and the last active administrator is kept.
- Every change is written to `admin_changes` (before and after values, immutable) and to `audit_logs`.
- Editing stock rows directly does not recompute the stock status: use « Corriger » on Stocks et péremptions for that.

## Demo account

`SEED_PASSWORD=… python -m scripts.seed_admin` adds `admin@bubby.test` to a local demo database.
