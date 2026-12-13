from contextlib import closing
from http.cookiejar import CookieJar
from pathlib import Path
import tempfile, os, unittest
from unittest.mock import patch
from urllib.request import build_opener, HTTPCookieProcessor
from tests import test_donations as http_tests
from app.db.connection import connect
from scripts.seed_volunteer import seed

class MissionTests(unittest.TestCase):
    request=http_tests.DonationApiTests.request
    def test_booking(self):
        tmp=self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.dict(os.environ,{"SOLID7_DB":str(Path(tmp)/"test.sqlite")}))
        self.url=self.enterContext(http_tests.local_api())
        self.client=build_opener(HTTPCookieProcessor(CookieJar()))
        path="/api/v1/volunteer/missions"
        pw="Temporary mission test"
        self.assertEqual(self.request(path)[0],401)
        with closing(connect()) as db: seed(db,pw)
        def register(role,name):
            self.assertEqual(self.request("/api/v1/auth/register",dict(name=name,role=role,email=name+"@example.test",password=pw))[0],201)
        register("donor","donor")
        self.assertEqual(self.request(path)[0],403)
        register("volunteer","one")
        status,rows=self.request(path)
        self.assertEqual(status,200)
        key=rows[0]["id"]
        url=f"{path}/{key}/booking"
        self.assertEqual(self.request(url,{})[0],201)
        self.assertEqual(self.request("/api/v1/volunteer/dashboard")[1]["bookings"][0]["id"],key)
        register("volunteer","two")
        self.assertEqual(self.request(url,{})[0],409)
        self.assertNotIn(key,[r["id"] for r in self.request(path)[1]])
        self.assertEqual(self.request("/api/v1/volunteer/dashboard")[1]["bookings"],[])

