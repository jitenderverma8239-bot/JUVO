import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

_tmp = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = "sqlite:///" + str(Path(_tmp.name) / "test.sqlite").replace("\\", "/")
os.environ["JWT_SECRET_KEY"] = "test-only-secret-012345678901234567890"
os.environ["RESEND_API_KEY"] = ""

from fastapi.testclient import TestClient
from backend.app import app
from backend.db import engine, session_factory
from backend.models import Admin, Base, EmailAttempt, Enquiry, Notification
from backend.security import passwords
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
        self.assertEqual(self.client.get("/api/admin/enquiries").status_code, 401)
        headers = self.login()
        self.assertEqual(self.client.get("/api/admin/dashboard/stats", headers=headers).json()["total"], 1)
        self.assertEqual(self.client.get("/api/admin/enquiries?q=Client", headers=headers).json()["total"], 1)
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


if __name__ == "__main__":
    unittest.main()

def tearDownModule():
    engine().dispose()
    _tmp.cleanup()
