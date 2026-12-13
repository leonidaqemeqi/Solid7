"""Anti-waste trends over the next months: model choice, learned trend, interval maths and month periods."""
from datetime import date
import unittest

from app.logistics import trends
from tests import test_pickup_points as base


class ModelTests(unittest.TestCase):
    def test_a_clear_trend_is_learned_and_beats_the_mean(self):
        y = [10 + 2 * t for t in range(42)]                      # +2 kg every day, last value 92
        forecast, variance, summary = trends.learn(y, 7)
        self.assertEqual(summary["modello"], "holt")
        self.assertLess(summary["mae_holt"], summary["mae_media"])
        self.assertAlmostEqual(forecast[0], 94, delta=1.5)          # the trend continues (slightly damped)
        self.assertGreater(forecast[6], forecast[0])

    def test_a_flat_series_keeps_the_mean(self):
        forecast, variance, summary = trends.learn([5.0] * 42, 30)
        self.assertEqual(summary["modello"], "media")                # no gain from a trend: the simpler model
        self.assertEqual(forecast, [5.0] * 30)
        self.assertEqual(variance(range(7)), 0)

    def test_short_history_falls_back_to_the_mean(self):
        forecast, _, summary = trends.learn([1.0, 3.0], 3)
        self.assertEqual((forecast, summary["motivo"]), ([2.0, 2.0, 2.0], "storico troppo corto"))

    def test_interval_variances(self):
        # Mean model: 7 days of noise (σ² each) + the shared error of a 28-day mean: σ²·(7 + 49/28).
        self.assertAlmostEqual(trends.mean_variance(2.0, 28)(range(7)), 4 * (7 + 49 / 28))
        # Holt without trend learning (β = 0): c_j = α. Two days: the first innovation reaches both days.
        v = trends.holt_variance((0.5, 0.0, 0.9), 1.0)
        self.assertAlmostEqual(v([0]), 1.0)
        self.assertAlmostEqual(v([0, 1]), (1 + 0.5) ** 2 + 1)
        self.assertGreater(v(range(60, 67)), v(range(0, 7)))       # wider further ahead

    def test_months_after_the_reference_day(self):
        periods = trends.months_after(date(2026, 11, 12), 3)
        self.assertEqual([(a.isoformat(), b.isoformat(), p) for a, b, p in periods], [
            ("2026-11-13", "2026-11-30", True), ("2026-12-01", "2026-12-31", False),
            ("2027-01-01", "2027-01-31", False), ("2027-02-01", "2027-02-28", False)])
        self.assertEqual([p[0].month for p in trends.months_after(date(2026, 11, 30), 3)], [12, 1, 2])


class ApiTests(unittest.TestCase):
    request = base.PickupPointTests.request
    setUp = base.PickupPointTests.setUp

    def test_empty_database_and_unknown_category(self):
        status, body = self.request("/api/v1/anti-gaspillage/tendenze?mesi=3&data=2026-11-12")
        self.assertEqual(status, 200)
        self.assertEqual((body["mesi"], body["fabbisogno"]), ([], None))
        self.assertEqual(self.request("/api/v1/anti-gaspillage/tendenze?categoria=Caviar")[0], 422)
        self.assertEqual(self.request("/api/v1/anti-gaspillage/tendenze?mesi=12")[0], 422)


if __name__ == "__main__":
    unittest.main()
