"""HTTP profile checks against isolated SQLite data."""
from contextlib import closing
from http.cookiejar import CookieJar
from pathlib import Path
import tempfile, os, json, unittest
from unittest.mock import patch
from urllib.request import build_opener, HTTPCookieProcessor, Request
from urllib.error import HTTPError
from tests import test_donations as http_tests
from app.db.connection import connect


class ProfileTests(unittest.TestCase):
    request = http_tests.DonationApiTests.request

    def put(self, data):
        req=Request(self.url+"/api/v1/profile",data=json.dumps(data).encode(),method="PUT",
                    headers={"Content-Type":"application/json"})
        try:
            res=self.client.open(req)
        except HTTPError as exc:
            res=exc
        with res:
            return res.status,json.load(res)

    def test_self_service(self):
        tmp=self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.dict(os.environ,{"SOLID7_DB":str(Path(tmp)/"profiles.sqlite")}))
        self.url=self.enterContext(http_tests.local_api())
        self.client=build_opener(HTTPCookieProcessor(CookieJar()))
        self.assertEqual(self.request("/api/v1/profile")[0],401)
        for role in ("donor","volunteer"):
            reg=dict(email=role+"@example.test",name=role,password="Synthetic profile phrase",role=role)
            self.assertEqual(self.request("/api/v1/auth/register",reg)[0],201)
            before=self.request("/api/v1/profile")[1]
            self.assertEqual(before["display_name"],role)
            self.assertTrue(before["joined_at"])
            data=dict(display_name="Updated "+role,avatar="forest",reminder_emails=True)
            data.update(dict(donor_kind="corporate",company_name="Test company") if role=="donor" else dict(weekdays=[2,5]))
            self.assertEqual(self.put(data)[0],200)
            self.assertEqual(self.put(data|{"account_id":"other"})[0],422)
            self.assertEqual(self.put(data|{"role":"administrator"})[0],422)
            me=self.request("/api/v1/auth/me")[1]
            self.assertEqual(me["name"],data["display_name"])
            self.assertIn("profile.edit",me["permissions"])
            self.assertTrue(me["avatarUrl"].startswith("/images/"))
            self.assertEqual(self.request("/api/v1/profile")[1]["reminder_emails"],True)
            with closing(connect()) as db,db:
                db.execute("DELETE FROM role_permissions WHERE role_id=(SELECT id FROM roles WHERE code=?) AND permission_id=(SELECT id FROM permissions WHERE code='profile.edit')",(role,))
            self.assertEqual(self.put(data)[0],403)
            self.request("/api/v1/auth/logout",{})

