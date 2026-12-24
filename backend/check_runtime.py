"""Check database, migration and email configuration without sending mail."""

from pathlib import Path

from alembic.config import Config
from alembic.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import text

from .config import settings
from .db import engine


def main() -> int:
    ok = True
    try:
        cfg = settings()
        expected = set(ScriptDirectory.from_config(Config(str(Path(__file__).with_name("alembic.ini")))).get_heads())
        with engine().connect() as connection:
            connection.execute(text("SELECT 1"))
            actual = set(MigrationContext.configure(connection).get_current_heads())
        print("Database: connected")
        print("Migrations:", "current" if actual == expected else "pending or different")
        ok = actual == expected
        mail_ready = bool(cfg.resend_api_key.get_secret_value() and cfg.mail_from and cfg.lead_notification_email)
        print("Email configuration:", "present" if mail_ready else "incomplete")
        print("Email delivery: requires a real delivery test")
        ok = ok and mail_ready
    except Exception as exc:
        print("Runtime check failed:", type(exc).__name__)
        ok = False
    finally:
        if engine.cache_info().currsize:
            engine().dispose()
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
