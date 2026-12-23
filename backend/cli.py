import argparse
import getpass
import hashlib
import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID
from sqlalchemy import select
from .db import session_factory
from .models import Admin, AdminSession, Enquiry, StatusHistory
from .security import passwords


def create_admin(email, reset=False):
    email = email.strip().lower()
    if "@" not in email or len(email) > 254:
        raise SystemExit("Enter a valid email address.")
    password = getpass.getpass("Password (at least 12 characters): ")
    if len(password) < 12 or len(password) > 128 or password != getpass.getpass("Confirm password: "):
        raise SystemExit("Password requirements were not met.")
    with session_factory().begin() as db:
        admin = db.scalar(select(Admin).where(Admin.email == email))
        if admin and not reset:
            raise SystemExit("Admin already exists. Use --reset-password to rotate it.")
        if not admin:
            admin = Admin(email=email)
            db.add(admin)
        admin.password_hash = passwords.hash(password)
        admin.active = True
        db.flush()
        for session in db.scalars(select(AdminSession).where(AdminSession.admin_id == admin.id)):
            session.revoked = True
    print("Admin saved.")


def import_sqlite(path):
    source = Path(path).resolve()
    if not source.is_file():
        raise SystemExit("SQLite source does not exist.")
    connection = sqlite3.connect(source.as_uri() + "?mode=ro", uri=True)
    connection.row_factory = sqlite3.Row
    imported = skipped = 0
    try:
        with session_factory().begin() as db:
            for row in connection.execute("SELECT * FROM lead_enquiries"):
                if db.scalar(select(Enquiry.id).where(Enquiry.submission_id == UUID(row["submission_id"]))):
                    skipped += 1
                    continue
                status = {"new": "new", "contacted": "contacted", "qualified": "in_progress",
                          "won": "completed", "lost": "completed"}.get(row["status"])
                if not status:
                    raise ValueError("Unknown legacy status")
                created = datetime.fromisoformat(row["submitted_at"].replace("Z", "+00:00"))
                lead = Enquiry(id=UUID(row["id"]), submission_id=UUID(row["submission_id"]),
                    payload_hash=hashlib.sha256(("legacy:" + row["submission_id"]).encode()).hexdigest(),
                    full_name=row["full_name"], company_name=row["company_name"], email=row["email"],
                    phone=row["whatsapp_number"], project_type=row["project_type"],
                    services=json.loads(row["services_json"]), budget=row["estimated_budget"],
                    timeline=row["project_timeline"], description=row["project_description"],
                    problem=row["problem_to_solve"], reference_url=row["reference_url"],
                    consent=bool(row["consent_to_contact"]), source_page="/start-a-project",
                    status=status, created_at=created, updated_at=created)
                db.add(lead)
                db.flush()
                db.add(StatusHistory(enquiry_id=lead.id, old_status=row["status"], new_status=status, created_at=created))
                imported += 1
    finally:
        connection.close()
    print(f"Imported {imported}; skipped {skipped} existing submissions. No emails sent.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(dest="command", required=True)
    admin = commands.add_parser("create-admin")
    admin.add_argument("--email", required=True)
    admin.add_argument("--reset-password", action="store_true")
    legacy = commands.add_parser("import-sqlite")
    legacy.add_argument("--path", required=True)
    args = parser.parse_args()
    if args.command == "create-admin":
        create_admin(args.email, args.reset_password)
    else:
        import_sqlite(args.path)
