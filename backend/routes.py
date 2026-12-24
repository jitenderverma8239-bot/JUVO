import hashlib
import json
import logging
from datetime import date, datetime, time, timedelta, timezone
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from .db import get_db
from .config import settings
from .models import Admin, EmailAttempt, Enquiry, Note, Notification, StatusHistory
from .schemas import EnquiryCreate, Login, Status, Submission, Update
from .security import current_admin, issue_token, rate_limit, verify_password, passwords
from .sms import indian_mobile_number
import csv
import io

router = APIRouter()
log = logging.getLogger("juvos.api")


def fingerprint(data):
    payload = data.model_dump(mode="json", exclude={"submission_id", "website"})
    return hashlib.sha256(json.dumps(payload, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def submission(lead, duplicate=False):
    return Submission(id=lead.id, status=lead.status, submitted_at=lead.created_at, duplicate=duplicate)


@router.post("/api/enquiries", response_model=Submission, status_code=201)
@router.post("/api/leads", response_model=Submission, status_code=201, include_in_schema=False)
def create_enquiry(data: EnquiryCreate, request: Request, response: Response,
                   db: Session = Depends(get_db)):
    rate_limit(db, request, "enquiry", 10)
    digest = fingerprint(data)
    existing = db.scalar(select(Enquiry).where(Enquiry.submission_id == data.submission_id))
    if existing:
        if existing.payload_hash != digest:
            raise HTTPException(409, "This submission ID already belongs to a different enquiry.")
        response.status_code = 200
        return submission(existing, True)
    lead = Enquiry(submission_id=data.submission_id, payload_hash=digest, full_name=data.full_name,
                   company_name=data.company_name, email=str(data.email).lower(), phone=data.whatsapp_number,
                   project_type=data.project_type, services=data.services, budget=data.estimated_budget,
                   timeline=data.project_timeline, description=data.project_description,
                   problem=data.problem_to_solve, reference_url=data.reference_url, consent=True,
                   source_page=data.source_page)
    db.add(lead)
    try:
        db.flush()
        db.add(StatusHistory(enquiry_id=lead.id, old_status=None, new_status="new"))
        notifications = [Notification(enquiry_id=lead.id, kind="admin"),
                         Notification(enquiry_id=lead.id, kind="client")]
        if settings().sms_ready:
            if indian_mobile_number(lead.phone):
                notifications.append(Notification(enquiry_id=lead.id, kind="sms"))
            else:
                log.info("SMS not queued request_id=%s reason=unsupported_phone_format",
                         getattr(request.state, "request_id", "unavailable"))
        else:
            log.info("SMS not queued request_id=%s reason=fast2sms_dlt_configuration_incomplete",
                     getattr(request.state, "request_id", "unavailable"))
        db.add_all(notifications)
        db.commit()
    except IntegrityError:
        db.rollback()
        existing = db.scalar(select(Enquiry).where(Enquiry.submission_id == data.submission_id))
        if existing and existing.payload_hash == digest:
            response.status_code = 200
            return submission(existing, True)
        raise HTTPException(409, "Submission conflict. Please retry.")
    return submission(lead)


_dummy_hash = passwords.hash("not-a-real-admin-password")


@router.post("/api/admin/login")
def login(data: Login, request: Request, db: Session = Depends(get_db)):
    rate_limit(db, request, "login", 5)
    admin = db.scalar(select(Admin).where(Admin.email == str(data.email).lower()))
    valid = verify_password(data.password, admin.password_hash if admin else _dummy_hash)
    if not admin or not admin.active or not valid:
        raise HTTPException(401, "Invalid email or password.")
    return {"access_token": issue_token(db, admin), "token_type": "bearer"}


@router.post("/api/admin/logout", status_code=204)
def logout(auth=Depends(current_admin), db: Session = Depends(get_db)):
    _, session = auth
    session.revoked = True
    db.commit()
    return Response(status_code=204)


def filtered(q=None, status=None, date_from=None, date_to=None):
    query = select(Enquiry)
    if q:
        term = q.strip().lower()
        query = query.where(or_(*[func.lower(col).contains(term, autoescape=True)
                                  for col in (Enquiry.full_name, Enquiry.email, Enquiry.phone)]))
    if status:
        query = query.where(Enquiry.status == status)
    if date_from:
        query = query.where(Enquiry.created_at >= datetime.combine(date_from, time.min, timezone.utc))
    if date_to:
        query = query.where(Enquiry.created_at < datetime.combine(date_to + timedelta(days=1), time.min, timezone.utc))
    return query


def summary(lead):
    return {key: getattr(lead, key) for key in (
        "id", "full_name", "company_name", "email", "phone", "project_type", "services", "budget",
        "timeline", "description", "problem", "reference_url", "consent", "source_page", "status", "created_at", "updated_at")}


def find(db, id, lock=False):
    lead = db.get(Enquiry, id, with_for_update=lock)
    if not lead:
        raise HTTPException(404, "Enquiry not found.")
    return lead


@router.get("/api/admin/dashboard/stats")
def stats(_=Depends(current_admin), db: Session = Depends(get_db)):
    counts = dict(db.execute(select(Enquiry.status, func.count()).group_by(Enquiry.status)).all())
    return {"total": sum(counts.values()), "new": counts.get("new", 0), "completed": counts.get("completed", 0)}


@router.get("/api/admin/enquiries")
def list_enquiries(q: str | None = Query(None, max_length=120), status: Status | None = None,
                   date_from: date | None = None, date_to: date | None = None,
                   limit: int = Query(25, ge=1, le=100), offset: int = Query(0, ge=0),
                   _=Depends(current_admin), db: Session = Depends(get_db)):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(422, "Invalid date range.")
    query = filtered(q, status, date_from, date_to)
    total = db.scalar(select(func.count()).select_from(query.subquery()))
    rows = db.scalars(query.order_by(Enquiry.created_at.desc(), Enquiry.id).limit(limit).offset(offset)).all()
    return {"items": [summary(row) for row in rows], "total": total, "limit": limit, "offset": offset}


@router.get("/api/admin/enquiries/export")
def export(q: str | None = Query(None, max_length=120), status: Status | None = None,
           date_from: date | None = None, date_to: date | None = None, _=Depends(current_admin)):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(422, "Invalid date range.")
    query = filtered(q, status, date_from, date_to).order_by(Enquiry.created_at.desc())
    def safe(value):
        s = str(value if value is not None else "")
        return "'" + s if s.lstrip().startswith(("=", "+", "-", "@", "\t", "\r")) else s
    def stream():
        from .db import session_factory
        buffer = io.StringIO()
        writer = csv.writer(buffer)
        keys = ["id", "created_at", "full_name", "company_name", "email", "phone", "project_type", "services",
                "budget", "timeline", "description", "problem", "reference_url", "source_page", "status"]
        writer.writerow(keys)
        yield buffer.getvalue()
        with session_factory()() as db:
            for lead in db.scalars(query.execution_options(yield_per=100)):
                buffer.seek(0)
                buffer.truncate()
                writer.writerow([safe(", ".join(getattr(lead, k)) if k == "services" else getattr(lead, k)) for k in keys])
                yield buffer.getvalue()
    return StreamingResponse(stream(), media_type="text/csv", headers={"Content-Disposition": 'attachment; filename="juvos-enquiries.csv"', "Cache-Control": "no-store"})


@router.get("/api/admin/enquiries/{id}")
def detail(id: UUID, _=Depends(current_admin), db: Session = Depends(get_db)):
    lead = find(db, id)
    result = summary(lead)
    result["notes"] = [{"id": n.id, "text": n.text, "admin_id": n.admin_id, "created_at": n.created_at} for n in lead.notes]
    result["history"] = [{"old_status": h.old_status, "new_status": h.new_status, "created_at": h.created_at} for h in lead.history]
    result["notifications"] = [{
        "kind": n.kind, "status": n.status, "attempts": n.attempts, "sent_at": n.sent_at, "last_error": n.last_error,
        "logs": [{"success": a.success, "error": a.error, "created_at": a.created_at}
                 for a in db.scalars(select(EmailAttempt).where(EmailAttempt.notification_id == n.id).order_by(EmailAttempt.created_at))]
    } for n in lead.notifications]
    return result


@router.patch("/api/admin/enquiries/{id}")
def update(id: UUID, data: Update, auth=Depends(current_admin), db: Session = Depends(get_db)):
    admin, _ = auth
    if data.status is None and data.note is None:
        raise HTTPException(422, "Provide a status or note.")
    lead = find(db, id, lock=True)
    if data.status and data.status != lead.status:
        db.add(StatusHistory(enquiry_id=id, admin_id=admin.id, old_status=lead.status, new_status=data.status))
        lead.status = data.status
    if data.note:
        db.add(Note(enquiry_id=id, admin_id=admin.id, text=data.note))
    db.commit()
    return summary(lead)


@router.delete("/api/admin/enquiries/{id}", status_code=204)
def remove(id: UUID, confirm: bool = False, _=Depends(current_admin), db: Session = Depends(get_db)):
    if not confirm:
        raise HTTPException(400, "Explicit confirmation is required.")
    lead = find(db, id, lock=True)
    db.delete(lead)
    db.commit()
    return Response(status_code=204)

