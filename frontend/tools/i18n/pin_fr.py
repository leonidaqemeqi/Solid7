"""Pin spec files whose assertions were written in French to the French language (idempotent)."""
import os, re, sys
from pathlib import Path

APP = Path(__file__).resolve().parents[2] / "src" / "app"
for name in sys.argv[1:]:
    p = Path(name).resolve()
    t = p.read_text(encoding="utf-8")
    if "activeLang.set('fr')" in t:
        continue
    rel = os.path.relpath(APP / "core" / "i18n", p.parent).replace(os.sep, "/")
    t = re.sub(r"import \{([^}]*)\} from 'vitest';", lambda m: "import {" + m.group(1).rstrip() + ", afterEach, beforeEach } from 'vitest';", t, count=1) \
        if "beforeEach" not in t.split("from 'vitest'")[0] else t
    t = t.replace("from 'vitest';\n", f"from 'vitest';\nimport {{ activeLang }} from '{rel}';\n", 1)
    t += "\n// Assertions written in French; the platform's main language is Italian.\nbeforeEach(() => activeLang.set('fr'));\nafterEach(() => activeLang.set('it'));\n"
    p.write_text(t, encoding="utf-8")
    print("pinned", p.name)
