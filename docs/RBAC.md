# Authentication and RBAC contract (migration branch, phases 1–2)

## Existing contract
The runtime SQLite database is selected by SOLID7_DB and defaults to backend/demo.sqlite.
Read-only inspection found accounts(id, email, name, role, salt, password_hash), sessions(token, account, expires) and coordinator_invites(token, expires). Both token columns hold SHA-256 digests. Account passwords use salted scrypt. Operational tables use the same donor or volunteer identifiers as their accounts. No operational table needs a migration.

POST /api/v1/auth/register and /login set an eight-hour HttpOnly, SameSite=Strict cookie scoped to /api. GET /me reads it and POST /logout revokes it. Successful registration, login and /me return only id, name, email and role. Public registration permits donor and volunteer, with a single-use invitation required for coordinator. Donation reads in donor mode are scoped to the signed-in account. Aggregated progress and health are public.

## Proposed changes for backend owners
Retain accounts as the users table, coordinator_invites as the invitation store, and sessions unchanged. Introduce a versioned startup migration, accounts.active, roles, permissions, user_roles, role_permissions and audit_logs. Preserve one effective role per account for the existing API. Resolve it from user_roles on authenticated requests. Keep accounts.role synchronized for existing readers. Seed once so later permission edits survive restart. Do not equate administrator with coordinator or grant operational permissions implicitly.

Introduce the administrator role only via a local bootstrap command. Preserve existing HTTP URLs, response fields, status codes and invitation format. No new HTTP endpoints in these phases. Check current database permissions on each protected request, retain ownership filters and invalidate sessions on suspension. Future administrator write endpoints must authorize and journal each change in the same transaction. Administrator navigation and dashboards belong to later phases.

## Deployment
Back up the SQLite database using SQLite backup before upgrading. Stop older API workers and start the updated API to apply the atomic migration. From backend run the project Python interpreter with `scripts/provision_admin.py` in a trusted interactive terminal using the same SOLID7_DB. It prompts for name, email and a confirmed hidden password and refuses to replace an existing account or create a second initial administrator. Restrict filesystem access to operators. Restore from backup if rolling the schema back.
