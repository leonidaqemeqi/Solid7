"""Task 08: the real cleaned files pass, and one deliberately broken row is reported precisely."""
from pathlib import Path
import shutil
import tempfile
import unittest

from validate_inputs import validate

DATA = Path(__file__).parent / "processed_data"


class ValidateInputsTests(unittest.TestCase):
    def test_clean_files_pass(self):
        report = validate(DATA)
        self.assertEqual({name: errors for name, (_, errors) in report.items() if errors}, {})
        self.assertEqual(report["donazioni_clean.csv"][0], 200)

    def test_invalid_row_is_reported(self):
        with tempfile.TemporaryDirectory() as tmp:
            for f in DATA.glob("*.csv"):
                shutil.copy(f, tmp)
            path = Path(tmp) / "donazioni_clean.csv"
            lines = path.read_text(encoding="utf-8").splitlines()
            lines[1] = "D_0001,DON_06,Coop,GDO,PR_99,Caramelle,Lunga Conservazione,-3,2026-13-01,2027-04-29,Ritirata e Stoccata"
            path.write_text("\n".join(lines) + "\n", encoding="utf-8")
            errors = validate(tmp)["donazioni_clean.csv"][1]
        self.assertIn("donazioni_clean.csv:2: quantita_kg negativo (-3 kg)", errors)
        self.assertIn("donazioni_clean.csv:2: data_ricezione non è una data AAAA-MM-GG ('2026-13-01')", errors)
        self.assertIn("donazioni_clean.csv:2: categoria sconosciuta ('Caramelle')", errors)
        self.assertIn("donazioni_clean.csv:2: id_punto_ritiro 'PR_99' assente da giacenze_clean.csv", errors)
        self.assertEqual(len(errors), 4)

    def test_missing_column(self):
        with tempfile.TemporaryDirectory() as tmp:
            for f in DATA.glob("*.csv"):
                shutil.copy(f, tmp)
            path = Path(tmp) / "turni_clean.csv"
            text = path.read_text(encoding="utf-8").replace("mansione,", "compito,", 1)
            path.write_text(text, encoding="utf-8")
            self.assertEqual(validate(tmp)["turni_clean.csv"][1], ["turni_clean.csv: colonne mancanti ['mansione']"])


if __name__ == "__main__":
    unittest.main()
