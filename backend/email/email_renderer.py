"""Render customer enquiry confirmations from the persisted enquiry record."""
from datetime import timezone
from email.utils import parseaddr
from hashlib import sha256
from html import escape
from pathlib import Path
from string import Template

TEMPLATE_PATH = Path(__file__).parent / "templates" / "enquiry_received.html"
LOGO_CONTENT_ID = "juvo-logo"
LOGO_PATH = Path(__file__).parent / "assets" / "juvo-logo.png"


def _value(value):
    if value is None:
        return ""
    if isinstance(value, (list, tuple, set)):
        return ", ".join(str(item).strip() for item in value if str(item).strip())
    return str(value).strip()


def _row(label, value):
    display = _value(value)
    if not display:
        return ""
    return ("<tr><td style=\"padding:10px 14px;border-bottom:1px solid #e5edf1;color:#647785;font-size:13px;vertical-align:top;width:36%;\">"
            + escape(label) + "</td><td style=\"padding:10px 14px;border-bottom:1px solid #e5edf1;color:#193446;font-size:13px;line-height:1.6;vertical-align:top;white-space:pre-wrap;word-break:break-word;\">"
            + escape(display) + "</td></tr>")


def _table(rows):
    content = "".join(rows)
    if not content:
        return "<p style=\"margin:0;color:#647785;font-size:13px;\">No additional details were provided.</p>"
    return "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"border:1px solid #e2e9ed;border-radius:8px;border-collapse:separate;\">" + content + "</table>"


def _description_block(description, problem):
    sections = []
    for label, value in (("Project description", description), ("Problem to solve", problem)):
        display = _value(value)
        if display:
            sections.append("<p style=\"margin:0 0 7px;color:#1593B8;font-size:12px;font-weight:bold;\">" + escape(label) +
                            "</p><div style=\"margin:0 0 16px;padding:16px;background:#f4f8fa;border:1px solid #e2e9ed;border-radius:8px;color:#344e5d;font-size:14px;line-height:1.75;white-space:pre-wrap;word-break:break-word;\">" + escape(display) + "</div>")
    return "".join(sections) or "<p style=\"margin:0;color:#647785;font-size:13px;\">No description was provided.</p>"


def render_enquiry_received(lead, contact_email=""):
    """Return (subject, HTML) for a saved Enquiry ORM record."""
    submitted = lead.created_at
    if submitted.tzinfo is None:
        submitted = submitted.replace(tzinfo=timezone.utc)
    submitted = submitted.astimezone(timezone.utc)
    reference = "JUVO-" + submitted.strftime("%Y%m%d") + "-" + sha256(str(lead.submission_id).encode()).hexdigest()[:16].upper()
    customer_rows = _table([
        _row("Name", lead.full_name), _row("Email address", lead.email),
        _row("Phone / WhatsApp", lead.phone), _row("Company", lead.company_name),
    ])
    reference_card = _table([
        _row("Enquiry reference", reference),
        _row("Submitted", submitted.strftime("%d %B %Y at %H:%M UTC")),
        _row("Status", "Received" if lead.status == "new" else lead.status.replace("_", " ").title()),
    ])
    project_rows = _table([
        _row("Project type", lead.project_type), _row("Services selected", lead.services),
        _row("Estimated budget", lead.budget), _row("Project timeline", lead.timeline),
        _row("Reference website", lead.reference_url),
        _row("Contact consent", "Yes" if lead.consent else "No"),
    ])
    address = parseaddr(contact_email)[1]
    contact = (" &nbsp;·&nbsp; <a href=\"mailto:" + escape(address, quote=True) + "\" style=\"color:#8ed8ed;text-decoration:none;\">" + escape(address) + "</a>") if address else ""
    template = Template(TEMPLATE_PATH.read_text(encoding="utf-8"))
    body = template.safe_substitute({
        "logo_url": "cid:" + escape(LOGO_CONTENT_ID, quote=True),
        "customer_name": escape(_value(lead.full_name) or "there"),
        "reference_card": reference_card,
        "customer_rows": customer_rows,
        "project_rows": project_rows,
        "description_block": _description_block(lead.description, lead.problem),
        "contact_email": contact,
        "year": submitted.strftime("%Y"),
    })
    return "We've Received Your Enquiry | JUVO", body
