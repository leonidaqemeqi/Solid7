"""Runtime settings, read from environment variables.

Values are read on each call, not at import, so tests can patch the environment per test.

| Variable              | Default               | Effect                                              |
|-----------------------|-----------------------|-----------------------------------------------------|
| SOLID7_DB             | backend/demo.sqlite   | path of the SQLite database                         |
| SOLID7_DEMO           | (off)                 | "1" opens the /demo one-click sign-in (local only)  |
| SOLID7_SECURE_COOKIE  | (off)                 | "1" forces the Secure flag on the session cookie    |
| SOLID7_TURSO_URL      | (off)                 | shared Turso database (libsql://…) used instead of SOLID7_DB (Vercel) |
| SOLID7_TURSO_TOKEN    | (none)                | Turso access token for SOLID7_TURSO_URL             |
| SOLID7_SKIP_MIGRATE   | (off)                 | "1" skips the startup migrations (Vercel + Turso)   |
| SOLID7_SESSION_SECRET | (off)                 | signs the session cookie so every server instance accepts it (Vercel) |
| SEED_PASSWORD         | (asked)               | password given to the seeded demo accounts          |
| SOLID7_SMTP_HOST      | (off)                 | SMTP server for the chat e-mail alert (app.shared.mailer) |
| SOLID7_SMTP_PORT      | 587                   | 465 = SSL, otherwise STARTTLS                       |
| SOLID7_SMTP_USER / _PASSWORD | (none)         | SMTP sign-in                                        |
| SOLID7_SMTP_FROM      | SOLID7_SMTP_USER      | sender address of the alerts                        |
| SOLID7_ALERT_TO       | (none)                | comma-separated addresses that receive chat alerts  |
| SOLID7_PUBLIC_URL     | http://localhost:7840 | site address used in the links of the alerts        |

Mail settings are also read from the repository's .env file when the variable is not set, so a local run
(without Docker) uses the same file; the .env file is never committed.
"""
import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[2]
REPO_ROOT = BACKEND_DIR.parent
SCHEMA_FILE = REPO_ROOT / "database" / "buby_solidale.sql"
DEFAULT_DB = BACKEND_DIR / "demo.sqlite"


def database_path():
    return os.getenv("SOLID7_DB", str(DEFAULT_DB))


def demo_enabled():
    return os.getenv("SOLID7_DEMO") == "1"


def secure_cookie():
    return os.getenv("SOLID7_SECURE_COOKIE") == "1"


def turso():
    """(url, token) of the shared Turso database, or None to use the local SQLite file."""
    url, token = os.getenv("SOLID7_TURSO_URL", ""), os.getenv("SOLID7_TURSO_TOKEN", "")
    if url.startswith("libsql://") and not token:
        return None  # a hosted database without its token: stay on the local file rather than fail
    return (url, token) if url else None


def skip_migrate():
    return os.getenv("SOLID7_SKIP_MIGRATE") == "1"


def session_secret():
    return os.getenv("SOLID7_SESSION_SECRET", "").encode()


def _dotenv():
    values = {}
    path = REPO_ROOT / ".env"
    if path.is_file():
        for line in path.read_text(encoding="utf-8").splitlines():
            name, sep, value = line.strip().partition("=")
            if sep and name and not name.startswith("#"):
                values[name.strip()] = value.strip().strip('"').strip("'")
    return values


def setting(name, default=None):
    """An environment variable, else the same name in the repository's .env file, else `default`."""
    value = os.getenv(name)
    if value is None:
        value = _dotenv().get(name)
    return value if value not in (None, "") else default
