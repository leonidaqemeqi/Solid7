from contextlib import closing
from datetime import datetime, timezone
from http.cookiejar import CookieJar
from pathlib import Path
import tempfile, os, unittest
from unittest.mock import patch
from urllib.request import build_opener, HTTPCookieProcessor
from tests import test_donations as http_tests
from app.db.connection import connect
from scripts.seed_volunteer import seed
from app.volunteers.bookings import can_cancel

class BookingTests(unittest.TestCase):
    request=http_tests.DonationApiTests.request
    def test_deadline(self):
        for month,utc_hour in [(1,8),(7,7)]:
            day=f"2030-{month:02d}-11"
            self.assertTrue(can_cancel(day,"09:00–12:00",datetime(2030,month,10,utc_hour,tzinfo=timezone.utc)))
            self.assertFalse(can_cancel(day,"09:00–12:00",datetime(2030,month,10,utc_hour,1,tzinfo=timezone.utc)))
    def test_private_history_and_release(self):
        tmp=self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.dict(os.environ,{"SOLID7_DB":str(Path(tmp)/"test.sqlite")}))
        self.url=self.enterContext(http_tests.local_api())
        self.client=build_opener(HTTPCookieProcessor(CookieJar()))
        path="/api/v1/volunteer/bookings"
        pw="Temporary bookings test"
        self.assertEqual(self.request(path)[0],401)
        with closing(connect()) as db: seed(db,pw)
        def login(i):
            self.assertEqual(self.request("/api/v1/auth/login",dict(email=f"demo.volunteer.{i}@example.test",password=pw))[0],200)
        login(1)
        rows=self.request(path)[1]
        self.assertEqual({r["status"] for r in rows},{"completed","cancelled","upcoming"})
        b=next(r for r in rows if r["can_cancel"])
        url=f"{path}/{b['id']}/cancel"
        login(2)
        self.assertNotIn(b["id"],[r["id"] for r in self.request(path)[1]])
        self.assertEqual(self.request(url,{})[0],404)
        login(1)
        from urllib.request import Request
        with self.client.open(Request(self.url+url,data=b"",method="POST")) as res: self.assertEqual(res.status,204)
        self.assertEqual(self.request(url,{})[0],404)
        self.assertEqual([r["status"] for r in self.request(path)[1] if r["id"]==b["id"]],["cancelled"])
        self.assertIn(b["id"],[r["id"] for r in self.request("/api/v1/volunteer/missions")[1]])

