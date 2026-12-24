import os
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from uuid import uuid4

_tmp = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = "sqlite:///" + str(Path(_tmp.name) / "test.sqlite").replace("\\", "/")
os.environ["JWT_SECRET_KEY"] = "test-only-secret-012345678901234567890"
os.environ["RESEND_API_KEY"] = ""

from fastapi.testclient import TestClient
from backend.app import app
from backend.db import engine, session_factory
from backend.models import Admin, AdminSession, Base, EmailAttempt, Enquiry, Notification
from backend.security import passwords
from backend.email.email_renderer import LOGO_CONTENT_ID, LOGO_PATH, render_enquiry_received
from backend.notifications import send_notification
from backend.sms import indian_mobile_number, send_enquiry_confirmation_sms
from sqlalchemy import select, func


class ApiTests(unittest.TestCase):
    def setUp(self):
        Base.metadata.drop_all(engine())
        Base.metadata.create_all(engine())
        with session_factory().begin() as db:
            db.add(Admin(email="admin@example.com", password_hash=passwords.hash("test-password-12345")))
        self.client = TestClient(app)
        self.payload = dict(submissionId=str(uuid4()), fullName="Test Client", companyName="Test Studio",
            email="client@example.com", whatsappNumber="+91 98765 43210", projectType="Landing Page",
            services=["Website Development"], estimatedBudget="Below ₹10,000", projectTimeline="Immediately",
            projectDescription="A landing page for our business.", problemToSolve="We need more enquiries.",
            referenceUrl="", consentToContact=True)

    def tearDown(self):
        self.client.close()

    def login(self):
        response = self.client.post("/api/admin/login", json={"email": "admin@example.com", "password": "test-password-12345"})
        self.assertEqual(response.status_code, 200)
        return {"Authorization": "Bearer " + response.json()["access_token"]}

    def test_lifecycle(self):
        with patch("backend.notifications.send_notification", return_value="provider-test"):
            response = self.client.post("/api/enquiries", json=self.payload)
            self.assertEqual(response.status_code, 201, response.text)
            id = response.json()["id"]
            duplicate = self.client.post("/api/enquiries", json=self.payload)
            self.assertEqual(duplicate.status_code, 200)
            self.assertEqual(duplicate.json()["id"], id)
            with session_factory()() as db:
                self.assertEqual(db.scalar(select(func.count()).select_from(Notification)), 2)
        self.assertEqual(self.client.get("/api/admin/enquiries").status_code, 401)
        headers = self.login()
        self.assertEqual(self.client.get("/api/admin/dashboard/stats", headers=headers).json()["total"], 1)
        self.assertEqual(self.client.get("/api/admin/enquiries?q=Client", headers=headers).json()["total"], 1)
        self.assertEqual(self.client.get("/api/admin/enquiries/export?date_from=2026-10-02&date_to=2026-10-01",
                                         headers=headers).status_code, 422)
        self.assertEqual(self.client.patch("/api/admin/enquiries/" + id, headers=headers,
            json={"status": "completed", "note": "Followed up"}).status_code, 200)
        detail = self.client.get("/api/admin/enquiries/" + id, headers=headers).json()
        self.assertEqual(detail["notes"][0]["text"], "Followed up")
        self.assertEqual(len(detail["notifications"]), 2)
        self.assertEqual(self.client.get("/api/admin/enquiries/export", headers=headers).status_code, 200)
        self.assertEqual(self.client.delete("/api/admin/enquiries/" + id, headers=headers).status_code, 400)
        self.assertEqual(self.client.delete("/api/admin/enquiries/" + id + "?confirm=true", headers=headers).status_code, 204)
        self.assertEqual(self.client.post("/api/admin/logout", headers=headers).status_code, 204)
        self.assertEqual(self.client.get("/api/admin/enquiries", headers=headers).status_code, 401)

    def test_invalid_and_failure(self):
        self.assertEqual(self.client.post("/api/enquiries", json={**self.payload, "email": "bad"}).status_code, 422)
        self.assertEqual(self.client.post("/api/enquiries", json=self.payload,
            headers={"Origin": "https://evil.example"}).status_code, 403)
        with patch("backend.notifications.send_notification", side_effect=RuntimeError("offline")):
            response = self.client.post("/api/enquiries", json=self.payload)
            from backend.notifications import process_notifications
            process_notifications()
        self.assertEqual(response.status_code, 201)
        with session_factory()() as db:
            self.assertEqual(db.scalar(select(func.count()).select_from(Enquiry)), 1)
            self.assertEqual(db.scalar(select(func.count()).select_from(Notification).where(Notification.status == "failed")), 2)
            self.assertEqual(db.scalar(select(func.count()).select_from(EmailAttempt)), 2)

    def test_database_failure(self):
        from sqlalchemy.exc import OperationalError
        with patch("backend.routes.rate_limit", side_effect=OperationalError("test", {}, Exception())):
            self.assertEqual(self.client.post("/api/enquiries", json=self.payload).status_code, 503)

    def test_request_correlation_and_body_limit(self):
        request_id = str(uuid4())
        health = self.client.get("/api/health", headers={"X-Request-ID": request_id})
        self.assertEqual(health.headers["x-request-id"], request_id)
        oversized = self.client.post("/api/admin/login", content=b" " * 33000,
                                     headers={"Content-Type": "application/json"})
        self.assertEqual(oversized.status_code, 413)
        self.assertTrue(oversized.headers.get("x-request-id"))

    def test_expired_admin_session_is_rejected(self):
        headers = self.login()
        with session_factory().begin() as db:
            session = db.scalar(select(AdminSession))
            session.expires_at = datetime.now(timezone.utc).replace(tzinfo=None)
        self.assertEqual(self.client.get("/api/admin/dashboard/stats", headers=headers).status_code, 401)

    def test_customer_email_renders_saved_fields_safely(self):
        lead = SimpleNamespace(
            created_at=datetime(2026, 10, 1, 12, 30, tzinfo=timezone.utc),
            submission_id=uuid4(), status="new", full_name="Asha <script>alert(1)</script>",
            email="asha@example.com", phone="+91 98765 43210", company_name="North & South",
            project_type="E-commerce Website", services=["Website Development", "SEO Setup"],
            budget="₹25,000 – ₹50,000", timeline="Within 1 Month", reference_url=None,
            consent=True, description="First line\nSecond line " + ("details " * 100),
            problem="Customers cannot find products.")
        subject, body = render_enquiry_received(lead, "studio@example.com")
        self.assertEqual(subject, "We've Received Your Enquiry | JUVO")
        self.assertIn("Website Development, SEO Setup", body)
        self.assertIn("North &amp; South", body)
        self.assertIn("&lt;script&gt;alert(1)&lt;/script&gt;", body)
        self.assertNotIn("<script>alert(1)</script>", body)
        self.assertIn("First line\nSecond line", body)
        self.assertIn("studio@example.com", body)
        self.assertIn('name=\"viewport\"', body)
        self.assertIn('src=\"cid:juvo-logo\"', body)
        self.assertNotIn("None</td>", body)

    def test_customer_email_uses_inline_logo_attachment(self):
        lead = SimpleNamespace(
            id=uuid4(), submission_id=uuid4(), created_at=datetime.now(timezone.utc), status="new",
            full_name="Asha Mehta", email="asha@example.com", phone="+91 98765 43210",
            company_name=None, project_type="Landing Page", services=["UI/UX Design"], budget="Below ₹10,000",
            timeline="Immediately", reference_url=None, consent=True,
            description="A clear landing page for our business.", problem="We need more enquiries.")
        notification = SimpleNamespace(id=uuid4(), kind="client")
        config = SimpleNamespace(resend_api_key=SimpleNamespace(get_secret_value=lambda: "re_test"),
                                 mail_from="JUVO <studio@example.com>",
                                 lead_notification_email="team@example.com", lead_notification_cc="")
        response = SimpleNamespace(raise_for_status=lambda: None, json=lambda: {"id": "email_test"})
        with patch("backend.notifications.settings", return_value=config), \
                patch("backend.notifications.httpx.post", return_value=response) as post:
            provider_id = send_notification(lead, notification)
        self.assertEqual(provider_id, "email_test")
        payload = post.call_args.kwargs["json"]
        self.assertIn("src=\"cid:" + LOGO_CONTENT_ID + "\"", payload["html"])
        self.assertEqual(payload["attachments"][0]["content_id"], LOGO_CONTENT_ID)
        self.assertTrue(payload["attachments"][0]["content"])
        self.assertEqual(payload["attachments"][0]["content_type"], "image/png")
        self.assertTrue(LOGO_PATH.is_file())

    def test_fast2sms_dlt_payload_and_response(self):
        lead = SimpleNamespace(phone="+91 98765 43210", full_name="Asha | Mehta")
        config = SimpleNamespace(fast2sms_api_key=SimpleNamespace(get_secret_value=lambda: "f2s_test"),
                                 fast2sms_sender_id="JUVOST", fast2sms_message_id="123456")
        response = SimpleNamespace(raise_for_status=lambda: None,
                                   json=lambda: {"return": True, "request_id": "S2KX7QPLM4A9ZTB"})
        with patch("backend.sms.httpx.post", return_value=response) as post:
            result = send_enquiry_confirmation_sms(lead, config)
        self.assertEqual(result, "S2KX7QPLM4A9ZTB")
        self.assertEqual(post.call_args.args[0], "https://www.fast2sms.com/dev/bulkV2")
        payload = post.call_args.kwargs["json"]
        self.assertEqual(payload["route"], "dlt")
        self.assertEqual(payload["numbers"], "9876543210")
        self.assertEqual(payload["sender_id"], "JUVOST")
        self.assertEqual(payload["message"], "123456")
        self.assertNotIn("|", payload["variables_values"])
        self.assertEqual(post.call_args.kwargs["headers"]["authorization"], "f2s_test")
        self.assertEqual(indian_mobile_number("09876543210"), "9876543210")
        self.assertIsNone(indian_mobile_number("1234567"))

    def test_enquiry_queues_sms_only_with_dlt_configuration(self):
        with patch("backend.routes.settings", return_value=SimpleNamespace(sms_ready=True)):
            response = self.client.post("/api/enquiries", json=self.payload)
        self.assertEqual(response.status_code, 201, response.text)
        with session_factory()() as db:
            kinds = set(db.scalars(select(Notification.kind)).all())
        self.assertEqual(kinds, {"admin", "client", "sms"})


if __name__ == "__main__":
    unittest.main()

def tearDownModule():
    engine().dispose()
    _tmp.cleanup()
