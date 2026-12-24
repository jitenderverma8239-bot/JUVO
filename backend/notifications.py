import html
import base64
import logging
from datetime import timedelta
from uuid import UUID
from email.utils import parseaddr
import httpx
from sqlalchemy import and_, or_, select
from .config import settings
from .db import session_factory
from .email.email_renderer import LOGO_CONTENT_ID, LOGO_PATH, render_enquiry_received
from .models import EmailAttempt, Enquiry, Notification, now
from .sms import send_enquiry_confirmation_sms

log = logging.getLogger("juvos.notifications")


def templates(lead: Enquiry, kind: str):
    if kind == "client":
        cfg = settings()
        sender_email = parseaddr(cfg.mail_from)[1]
        return render_enquiry_received(lead, sender_email)
    esc = lambda value: html.escape(str(value if value is not None else "Not provided"), quote=True)
    fields = [
        ("Enquiry ID", lead.id), ("Submitted", lead.created_at.isoformat()),
        ("Name", lead.full_name), ("Email", lead.email), ("Phone", lead.phone),
        ("Company", lead.company_name), ("Project", lead.project_type),
        ("Services", ", ".join(lead.services)), ("Budget", lead.budget),
        ("Timeline", lead.timeline), ("Description", lead.description),
        ("Problem", lead.problem), ("Reference", lead.reference_url), ("Source", lead.source_page)]
    rows = "".join(f"<tr><th style='text-align:left;padding:8px'>{esc(k)}</th><td style='padding:8px;white-space:pre-wrap'>{esc(v)}</td></tr>" for k, v in fields)
    title = "New project enquiry"
    body = f"<table style='border-collapse:collapse'>{rows}</table>"
    return f"JUVOS | {title}", f"<!doctype html><html><body style='font-family:Arial,sans-serif;color:#142b3b'><div style='max-width:640px;margin:auto;padding:24px'><h1 style='color:#1485b7'>JUVOS</h1><h2>{title}</h2>{body}</div></body></html>"


def send_notification(lead, notification):
    cfg = settings()
    if notification.kind == "sms":
        if not cfg.sms_ready:
            raise ValueError("Fast2SMS DLT configuration missing")
        return send_enquiry_confirmation_sms(lead, cfg)

    key = cfg.resend_api_key.get_secret_value()
    if not key or not cfg.mail_from or not cfg.lead_notification_email:
        raise ValueError("Email configuration missing")
    subject, body = templates(lead, notification.kind)
    recipients = [lead.email] if notification.kind == "client" else list(dict.fromkeys(
        [cfg.lead_notification_email] + [v.strip() for v in cfg.lead_notification_cc.split(",") if v.strip()]))
    payload = {"from": cfg.mail_from, "to": recipients, "subject": subject, "html": body}
    if notification.kind == "admin":
        payload["reply_to"] = lead.email
    elif notification.kind == "client":
        if not LOGO_PATH.is_file():
            raise FileNotFoundError("JUVO email logo asset is missing")
        payload["attachments"] = [{
            "filename": "juvo-logo.png",
            "content": base64.b64encode(LOGO_PATH.read_bytes()).decode("ascii"),
            "content_id": LOGO_CONTENT_ID,
            "content_type": "image/png",
        }]
    response = httpx.post("https://api.resend.com/emails", json=payload, timeout=10,
                          headers={"Authorization": "Bearer " + key, "Idempotency-Key": "juvos-" + str(notification.id)})
    response.raise_for_status()
    return str(response.json()["id"])[:200]


def process_notifications(enquiry_id: UUID | None = None, limit=10):
    factory = session_factory()
    with factory.begin() as db:
        query = select(Notification).where(
            or_(and_(Notification.status.in_(["pending", "failed"]), Notification.next_attempt_at <= now()),
                and_(Notification.status == "sending", Notification.lease_until <= now())))
        if enquiry_id:
            query = query.where(Notification.enquiry_id == enquiry_id)
        rows = db.scalars(query.order_by(Notification.created_at).limit(limit).with_for_update(skip_locked=True)).all()
        ids = []
        for row in rows:
            row.status = "sending"
            row.attempts += 1
            row.lease_until = now() + timedelta(seconds=90)
            ids.append(row.id)
    sent = failed = 0
    for notification_id in ids:
        with factory() as db:
            notification = db.get(Notification, notification_id)
            if not notification:
                continue
            lead = db.get(Enquiry, notification.enquiry_id)
            error, provider_id = None, None
            try:
                provider_id = send_notification(lead, notification)
                log.info("Email notification sent notification_id=%s kind=%s provider_id=%s",
                         notification.id, notification.kind, provider_id)
            except httpx.HTTPStatusError as exc:
                error = f"Provider HTTP {exc.response.status_code}"
            except Exception as exc:
                error = type(exc).__name__
            if error:
                log.warning("Email notification failed notification_id=%s kind=%s error=%s",
                            notification.id, notification.kind, error)
        with factory.begin() as db:
            row = db.get(Notification, notification_id, with_for_update=True)
            if not row:
                continue
            row.lease_until = None
            row.last_error = error
            row.provider_id = provider_id
            row.status = "failed" if error else "sent"
            if error:
                failed += 1
                row.next_attempt_at = now() + timedelta(seconds=min(3600, 30 * 2 ** min(row.attempts - 1, 7)))
            else:
                sent += 1
                row.sent_at = now()
            db.add(EmailAttempt(notification_id=row.id, success=not error, error=error))
    return {"sent": sent, "failed": failed}
