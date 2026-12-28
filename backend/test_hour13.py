
import io
import base64
import unittest
from datetime import date

from app import app, get_db_connection


class BackToYouSecurityTests(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        app.config["TESTING"] = True
        cls.client = app.test_client()

    def test_01_health(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)

    def test_02_valid_lost_report(self):
        response = self.client.post("/api/reports", json={
            "report_type": "lost",
            "item_name": "TEST Hour13 Lost Wallet",
            "category": "Personal items",
            "description": "Black wallet with initials",
            "location": "Test Library",
            "date": date.today().isoformat()
        })
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.json["success"])

    def test_03_valid_found_report(self):
        response = self.client.post("/api/reports", json={
            "report_type": "found",
            "item_name": "TEST Hour13 Found Wallet",
            "category": "Personal items",
            "description": "Black wallet with initials",
            "location": "Test Library",
            "date": date.today().isoformat()
        })
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.json["success"])

    def test_04_missing_required_field(self):
        response = self.client.post("/api/reports", json={
            "report_type": "lost",
            "item_name": "TEST Missing Field"
        })
        self.assertEqual(response.status_code, 400)

    def test_05_invalid_date(self):
        response = self.client.post("/api/reports", json={
            "report_type": "lost",
            "item_name": "TEST Invalid Date",
            "category": "Other",
            "description": "Test description",
            "location": "Test location",
            "date": "28-12-2026"
        })
        self.assertEqual(response.status_code, 400)

    def test_06_overlong_report_field(self):
        response = self.client.post("/api/reports", json={
            "report_type": "lost",
            "item_name": "T" * 100,
            "category": "Other",
            "description": "Test",
            "location": "Test",
            "date": date.today().isoformat()
        })
        self.assertEqual(response.status_code, 400)

    def test_07_invalid_image_rejected(self):
        response = self.client.post(
            "/api/reports",
            data={
                "report_type": "found",
                "item_name": "TEST Invalid Image",
                "category": "Other",
                "description": "Testing invalid image",
                "location": "Test location",
                "date": date.today().isoformat(),
                "image": (io.BytesIO(b"not an image"), "fake.jpg")
            },
            content_type="multipart/form-data"
        )
        self.assertEqual(response.status_code, 400)

    def test_08_valid_png_upload(self):
        png_data = base64.b64decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/XioAAAAASUVORK5CYII="
        )

        response = self.client.post(
            "/api/reports",
            data={
                "report_type": "found",
                "item_name": "TEST Image Upload",
                "category": "Other",
                "description": "Testing valid PNG upload",
                "location": "Test location",
                "date": date.today().isoformat(),
                "image": (io.BytesIO(png_data), "test.png", "image/png")
            },
            content_type="multipart/form-data"
        )

        self.assertEqual(response.status_code, 201)
        self.assertIsNotNone(response.json["report"]["image_path"])

    def test_09_recovery_request_validation(self):
        response = self.client.post(
            "/api/recovery-requests",
            json={
                "report_id": 99999999,
                "requester_name": "Test User",
                "requester_email": "invalid-email",
                "message": "Testing validation"
            }
        )
        self.assertEqual(response.status_code, 400)

    def test_10_admin_api_requires_login(self):
        endpoints = [
            "/api/admin/summary",
            "/api/admin/recovery-requests"
        ]

        for endpoint in endpoints:
            response = self.client.get(endpoint)
            self.assertEqual(response.status_code, 401)

    def test_11_foreign_keys_enabled(self):
        connection = get_db_connection()
        try:
            result = connection.execute(
                "PRAGMA foreign_keys"
            ).fetchone()[0]
            self.assertEqual(result, 1)
        finally:
            connection.close()


if __name__ == "__main__":
    unittest.main(verbosity=2)
