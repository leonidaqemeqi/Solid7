"""Rewrite <feature>.i18n.ts from all its spec files without touching any source file."""
import sys
from pathlib import Path
import apply_i18n
feature = sys.argv[1]
empty = Path(__file__).with_name(f"{feature}-zz-rebuild.spec.txt")
empty.write_text(f"# feature: {feature}\n", encoding="utf-8")
try:
    apply_i18n.main(str(empty))
finally:
    empty.unlink()
