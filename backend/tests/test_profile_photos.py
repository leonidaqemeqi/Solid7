"""HTTP tests for profile photos. Synthetic data only."""
from urllib.error import HTTPError
from urllib.request import Request
import unittest

from tests import test_notifications as base

WEBP = b"RIFF\x1a\x00\x00\x00WEBPVP8 " + bytes(18)
PNG = b"\x89PNG\r\n\x1a\n" + bytes(24)


class ProfilePhotoTests(unittest.TestCase):
    request = base.NotificationTests.request
    setUp = base.NotificationTests.setUp
    call = base.NotificationTests.call
    member = base.NotificationTests.member

    def raw(self, client, method, path, data=b"", kind="image/webp"):
        req = Request(self.url + path, method=method, data=data, headers={"Content-Type": kind})
        try:
            response = client.open(req, timeout=5)
        except HTTPError as error:
            response = error
        with response:
            return response.status, response.read(), response.headers

    def test_upload_show_replace_and_remove(self):
        me, client = self.member("pia", "volunteer")
        _, other = self.member("ugo", "donor")
        self.assertEqual(self.call("GET", "/api/v1/auth/me", client=client)[1]["avatarUrl"], None)

        self.assertEqual(self.raw(client, "PUT", "/api/v1/profile/photo", b"not an image")[0], 415)
        self.assertEqual(self.raw(client, "PUT", "/api/v1/profile/photo", b"")[0], 422)
        self.assertEqual(self.raw(client, "PUT", "/api/v1/profile/photo", WEBP + bytes(600 * 1024))[0], 413)

        status, body, _ = self.raw(client, "PUT", "/api/v1/profile/photo", WEBP)
        self.assertEqual(status, 200)
        url = self.call("GET", "/api/v1/auth/me", client=client)[1]["avatarUrl"]
        self.assertRegex(url, rf"^/api/v1/photos/{me}\?v=\d+$")

        # Any signed-in person sees it; the version changes when the photo is replaced.
        status, data, headers = self.raw(other, "GET", url)
        self.assertEqual((status, data, headers["Content-Type"]), (200, WEBP, "image/webp"))
        self.assertEqual(self.raw(client, "PUT", "/api/v1/profile/photo", PNG, "image/png")[0], 200)
        second = self.call("GET", "/api/v1/auth/me", client=client)[1]["avatarUrl"]
        self.assertNotEqual(second, url)
        self.assertEqual(self.raw(other, "GET", f"/api/v1/photos/{me}")[2]["Content-Type"], "image/png")

        self.assertEqual(self.raw(client, "DELETE", "/api/v1/profile/photo")[0], 204)
        self.assertIsNone(self.call("GET", "/api/v1/auth/me", client=client)[1]["avatarUrl"])
        self.assertEqual(self.raw(other, "GET", f"/api/v1/photos/{me}")[0], 404)
        # A new photo after removal never reuses an earlier, cached URL.
        self.raw(client, "PUT", "/api/v1/profile/photo", WEBP)
        self.assertNotIn(self.call("GET", "/api/v1/auth/me", client=client)[1]["avatarUrl"], (url, second))

    def test_cover_and_member_card(self):
        me, client = self.member("lia", "volunteer")
        _, other = self.member("teo", "donor")
        self.assertEqual(self.raw(client, "PUT", "/api/v1/profile/cover", WEBP + bytes(700 * 1024))[0], 200)
        self.assertEqual(self.raw(client, "PUT", "/api/v1/profile/cover", WEBP + bytes(1100 * 1024))[0], 413)
        cover = self.call("GET", "/api/v1/auth/me", client=client)[1]["coverUrl"]
        self.assertRegex(cover, rf"^/api/v1/covers/{me}\?v=\d+$")
        self.raw(client, "PUT", "/api/v1/profile/photo", PNG, "image/png")
        photo = self.call("GET", "/api/v1/auth/me", client=client)[1]["avatarUrl"]

        status, card = self.call("GET", f"/api/v1/members/{me}", client=other)
        self.assertEqual(status, 200)
        self.assertEqual((card["nome"], card["role"], card["foto"], card["cover"], card["missions"]),
                         ("lia", "volunteer", photo, cover, 0))
        self.assertNotIn("email", card)
        self.assertEqual(self.call("GET", "/api/v1/members/999999", client=other)[0], 404)
        self.assertEqual(self.raw(client, "DELETE", "/api/v1/profile/cover")[0], 204)
        self.assertIsNone(self.call("GET", f"/api/v1/members/{me}", client=other)[1]["cover"])


if __name__ == "__main__":
    unittest.main()
