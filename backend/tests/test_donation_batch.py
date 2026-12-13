import uuid
from contextlib import closing
from tests import test_donations as legacy
from app.db.connection import connect

class BatchTests(legacy.unittest.TestCase):
    setUp = legacy.DonationApiTests.setUp
    request = legacy.DonationApiTests.request

    def test_batch(self):
        path = "/api/v1/donazioni/batch"
        self.jar.clear()
        item = self.offer | dict(quantity=4, unit="kg")
        milk = item | dict(quantity=2, unit="L", quantita_kg=2.1)
        body = dict(request_id=str(uuid.uuid4()), items=[item,milk], notes="Pickup AM")
        self.assertEqual(self.request(path, body)[0],401)
        self.assertEqual(self.request("/api/v1/auth/register",self.credentials | dict(name="Donor",email="donor@example.test",role="donor"))[0],201)
        self.assertEqual(self.request(path,body | dict(items=[item,milk | dict(quantity=1.5,unit="pcs")]))[0],422)
        first = self.request(path, body)
        self.assertEqual(first[0],201)
        self.assertEqual(len(first[1]["donation_ids"]),2)
        self.assertEqual(self.request(path,body),first)
        self.assertEqual(self.request(path,body | dict(notes="Changed"))[0],409)
        with closing(connect()) as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM donazioni").fetchone()[0],2)
            self.assertEqual([tuple(x) for x in db.execute("SELECT quantity,unit FROM donation_batch_items ORDER BY donation_id")],[(4,"kg"),(2,"L")])
            self.assertEqual(db.execute("SELECT notes FROM donation_batches").fetchone()[0],"Pickup AM")
