"""Replace hard-coded 'fr-FR' formats with the active locale() from core/i18n (idempotent)."""
import os, re
from pathlib import Path
APP = Path(__file__).resolve().parents[2] / "src" / "app"
I18N = APP / "core" / "i18n"
for p in APP.rglob("*.ts"):
    if p.name.endswith(".spec.ts") or I18N in p.parents:
        continue
    t = p.read_text(encoding="utf-8")
    if "'fr-FR'" not in t:
        continue
    t = t.replace("'fr-FR'", "locale()")
    if not re.search(r"import \{[^}]*\blocale\b[^}]*\} from '[./]*core/i18n';", t):
        rel = os.path.relpath(I18N, p.parent).replace(os.sep, "/")
        t = f"import {{ locale }} from '{rel}';\n" + t
    p.write_text(t, encoding="utf-8")
    print(p.relative_to(APP))
