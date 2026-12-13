"""Checklist task 16: public volunteering figures. Synthetic data only."""
from contextlib import closing
from datetime import timedelta
import unittest

from app.db.connection import connect
from app.core.clock import turin_today
from tests import test_notifications as base


class PublicSiteTests(unittest.TestCase):
    request = base.NotificationTests.request
    setUp = base.NotificationTests.setUp
    call = base.NotificationTests.call
    member = base.NotificationTests.member
    add_points = base.NotificationTests.add_points

    def test_figures_come_from_the_database_without_login(self):
        empty = self.call("GET", "/api/v1/public/benevolat", client=self.anonymous())[1]
        self.assertEqual((empty["volontari_attivi"], empty["ore_ultimo_mese"], empty["mansioni"]), (0, 0, []))
        self.add_points()
        volunteer, _ = self.member("vera", "volunteer")
        today = turin_today()
        with closing(connect()) as db, db:
            past = db.execute("""INSERT INTO turni(id_punto,id_volontario,data_turno,fascia_oraria,ore_durata,mansione,stato)
                VALUES (802,?,?,'09:00–12:00',3,'Tri des produits','COMPLETATO')""", (volunteer, (today - timedelta(days=3)).isoformat())).lastrowid
            db.execute("INSERT INTO volunteer_attendance(shift_id,hours,verified_by) VALUES (?,2.5,?)", (past, volunteer))
            db.execute("""INSERT INTO turni(id_punto,data_turno,fascia_oraria,ore_durata,mansione)
                VALUES (802,?,'14:00–17:00',4,'Tri des produits')""", ((today + timedelta(days=2)).isoformat(),))
        body = self.call("GET", "/api/v1/public/benevolat", client=self.anonymous())[1]
        self.assertEqual((body["volontari_attivi"], body["ore_ultimo_mese"]), (1, 2.5))
        self.assertEqual(body["mansioni"], [{"mansione": "Tri des produits", "ore_medie": 3.5, "turni_aperti": 1}])
        self.assertNotIn("vera", str(body))

    def anonymous(self):
        from http.cookiejar import CookieJar
        from urllib.request import HTTPCookieProcessor, build_opener
        return build_opener(HTTPCookieProcessor(CookieJar()))


if __name__ == "__main__":
    unittest.main()
