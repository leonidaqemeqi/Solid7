from contextlib import closing
from datetime import timedelta
from http.cookiejar import CookieJar
from pathlib import Path
import tempfile, os, unittest
from unittest.mock import patch
from urllib.request import build_opener, HTTPCookieProcessor
from tests import test_donations as http_tests
from app.db.connection import connect
from scripts.seed_volunteer import seed
from app.core.clock import turin_today

class VolunteerDashboardTests(unittest.TestCase):
    request=http_tests.DonationApiTests.request
    def test_seed_metrics_and_ownership(self):
        directory=self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.dict(os.environ,{"SOLID7_DB":str(Path(directory)/"test.sqlite")}))
        self.url=self.enterContext(http_tests.local_api())
        self.client=build_opener(HTTPCookieProcessor(CookieJar()))
        path="/api/v1/volunteer/dashboard"
        password="Local synthetic test pass"
        self.assertEqual(self.request(path)[0],401)
        with closing(connect()) as db:
            seed(db,password)
            seed(db,password)
            self.assertEqual(db.execute("SELECT COUNT(*) FROM turni").fetchone()[0],13)
            self.assertFalse(db.execute("PRAGMA foreign_key_check").fetchall())
            with db: db.execute("UPDATE volunteer_attendance SET hours=2.5 WHERE shift_id IN (SELECT entity_id FROM fixture_keys WHERE kind='shift' AND label LIKE '%-1-3')")
        for owner in (1,2):
            self.request("/api/v1/auth/login",dict(email=f"demo.volunteer.{owner}@example.test",password=password))
            status,data=self.request(path+"?volunteer_id=another")
            self.assertEqual(status,200)
            self.assertEqual((data["completed"],data["verified_hours"],data["upcoming"]),(1,2.5 if owner==1 else 3,3))
            with closing(connect()) as db:
                own={r[0] for r in db.execute("SELECT id_turno FROM turni JOIN accounts ON accounts.id=id_volontario WHERE email=?",(f"demo.volunteer.{owner}@example.test",))}
            self.assertTrue(all(isinstance(s["id"],int) and s["id"] in own for s in data["bookings"]))
            self.assertEqual(len(data["available"]),3)
            self.assertEqual(len(data["activity"]),5)
            self.assertIn("cancelled",{e["kind"] for e in data["activity"]})
        self.request("/api/v1/auth/register",dict(name="Empty",role="volunteer",email="empty@example.test",password=password))
        self.assertEqual(self.request(path)[1]["bookings"],[])
        with closing(connect()) as db,db:
            db.execute("DELETE FROM role_permissions WHERE permission_id=(SELECT id FROM permissions WHERE code='volunteer.dashboard.read')")
        self.assertEqual(self.request(path)[0],403)
        self.request("/api/v1/auth/register",dict(name="Donor",role="donor",email="donor@example.test",password=password))
        self.assertEqual(self.request(path)[0],403)

