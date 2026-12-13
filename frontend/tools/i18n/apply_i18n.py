"""Apply a translation spec to one feature: replace French strings, write <feature>.i18n.ts, wire imports.

Spec format (one feature per file):
  # feature: coordinator            → features/coordinator/coordinator.i18n.ts, translator tCoordinator
  @ pages/x/x.component.html        → following lines apply to this file (path relative to the feature)
  T key | fr | it | en              → text node `fr` (between tags/bindings) becomes {{ tx('key') }}
  A attr key | fr | it | en         → attr="fr" becomes [attr]="tx('key')" ([attr.aria-x] for aria-*)
  S key | fr | it | en              → string literal 'fr' becomes tx('key') in html, tFeature('key') in ts
  L key | fr | it | en              → in code, label: 'fr' becomes a getter reading the dictionary
  K key | fr | it | en              → dictionary entry only (used by R lines)
  R old >>> new                     → raw replacement (may span lines); write TX( for the translator, it becomes tx( or tFeature(
Keys may be dotted (groups). {name} marks a parameter in all three languages.
"""
import re, sys
from pathlib import Path

APP = Path(__file__).resolve().parents[2] / "src" / "app"

def ts_literal(s):
    return "'" + s.replace("\\", "\\\\").replace("'", "\'") + "'"

def main(spec_path):
    lines = []
    raw_lines = Path(spec_path).read_text(encoding="utf-8").splitlines()
    starts = lambda s: bool(re.match(r"^([TASKRL@] |# )", s))
    for i, l in enumerate(raw_lines):
        # a line that does not start a command continues the previous one (multi-line R);
        # an empty line belongs to it too when the next non-empty line is still a continuation
        if not l.strip():
            nxt = next((x for x in raw_lines[i + 1:] if x.strip()), "")
            if lines and lines[-1].startswith("R ") and nxt and not starts(nxt):
                lines[-1] += chr(10)
            else:
                lines.append(l)
        elif lines and not starts(l):
            lines[-1] += chr(10) + l
        else:
            lines.append(l)
    feature = next(l.split(":", 1)[1].strip() for l in lines if l.startswith("# feature:"))
    root = APP / "features" / feature
    fn = "t" + "".join(p.capitalize() for p in re.split(r"[-_]", feature))
    dict_name = re.sub(r"-(\w)", lambda m: m.group(1).upper(), feature) + "Text"
    # The dictionary is rebuilt from every spec of this feature (contact.spec.txt, coordinator-1.spec.txt, …),
    # so earlier specs keep their keys after their strings were replaced.
    entries = {}
    for other in sorted(Path(spec_path).resolve().parent.glob(f"{feature}*.spec.txt")):
        if not re.fullmatch(rf"{re.escape(feature)}(-\d+)?\.spec\.txt", other.name):
            continue
        if other.resolve() == Path(spec_path).resolve():
            continue
        for l in other.read_text(encoding="utf-8").splitlines():
            if l[:2] in ("T ", "A ", "S ", "K ", "L ") and l.count(" | ") == 3:
                head, fr, it, en = [x.strip() for x in l[2:].split(" | ")]
                entries[head.split()[-1]] = (it, en, fr)
    before = dict(entries)
    files = {}              # path -> text
    used = set()            # files whose code now uses the translator
    current = None
    errors = []

    def entry(key, fr, it, en):
        if key in entries and entries[key] != (it, en, fr):
            errors.append(f"key {key} defined twice with different text")
        entries[key] = (it, en, fr)

    for n, raw in enumerate(lines, 1):
        line = raw.rstrip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("@ "):
            current = root / line[2:].strip()
            if current not in files:
                files[current] = current.read_text(encoding="utf-8")
            continue
        kind, rest = line[0], line[2:]
        text = files[current]
        is_html = current.suffix == ".html"
        call = "tx" if is_html else fn
        if kind == "R":
            old, new = re.split(r" >>> ?", rest, maxsplit=1)
            new = new.replace("TX(", call + "(")
            if old not in text:
                errors.append(f"line {n}: R not found in {current.name}: {old[:60]}")
                continue
            files[current] = text.replace(old, new); used.add(current); continue
        head, fr, it, en = [p.strip() for p in rest.split(" | ")]
        if kind == "A":
            attr, key = head.split()
        else:
            key = head
        entry(key, fr, it, en)
        if kind == "K":
            continue
        if kind == "T":
            pat = re.compile(r"(?<=[>}])(\s*)" + re.escape(fr) + r"(?=\s*[<{])")
            new, c = pat.subn(lambda m: m.group(1) + "{{ tx('" + key + "') }}", text)
        elif kind == "A":
            target = f"[attr.{attr}]" if attr.startswith("aria-") else f"[{attr}]"
            new, c = re.subn(r'(?<![\w\[.-])' + re.escape(attr) + r'="' + re.escape(fr) + '"', lambda m: f"{target}=\"tx('{key}')\"", text)
        elif kind == "L":   # label: 'fr' → get label() { return tFeature('key'); }  (static objects follow the language)
            lit = "label: " + ts_literal(fr)
            new, c = text.replace(lit, f"get label() {{ return {fn}('{key}'); }}"), text.count(lit)
        elif kind == "S":
            lit = ts_literal(fr)
            new, c = text.replace(lit, f"{call}('{key}')"), text.count(lit)
            if c == 0 and not is_html:
                lit2 = '"' + fr + '"'
                new, c = text.replace(lit2, f"{call}('{key}')"), text.count(lit2)
        else:
            errors.append(f"line {n}: unknown kind {kind}"); continue
        if c == 0:
            errors.append(f"line {n}: {kind} not found in {current.name}: {fr[:60]}")
        files[current] = new; used.add(current)

    if errors:
        print("\n".join(errors)); sys.exit(1)

    # dictionary file
    def tree(lang):
        t = {}
        for key, (it, en, fr) in entries.items():
            node = t
            parts = key.split(".")
            for p in parts[:-1]:
                node = node.setdefault(p, {})
            node[parts[-1]] = {"it": it, "en": en, "fr": fr}[lang]
        return t
    def render(t, ind):
        out = []
        for k, v in t.items():
            kk = k if re.fullmatch(r"[A-Za-z_]\w*", k) else ts_literal(k)
            if isinstance(v, dict):
                out.append(f"{ind}{kk}: {{\n{render(v, ind + '  ')}{ind}}},\n")
            else:
                out.append(f"{ind}{kk}: {ts_literal(v)},\n")
        return "".join(out)
    dict_file = root / f"{feature}.i18n.ts"
    rel_core = "../../core/i18n"
    dict_file.write_text(
        f"import {{ defineDictionary, translator }} from '{rel_core}';\n\n"
        f"/** Text of the {feature} feature. Italian first (main language); generated from tools/i18n/{Path(spec_path).name}, edit freely. */\n"
        f"export const {dict_name} = defineDictionary(\n  {{\n{render(tree('it'), '    ')}  }},\n  {{\n"
        f"    en: {{\n{render(tree('en'), '      ')}    }},\n    fr: {{\n{render(tree('fr'), '      ')}    }},\n  }},\n);\n\n"
        f"export const {fn} = translator({dict_name});\n", encoding="utf-8")

    # wiring
    for path, text in list(files.items()):
        if path in used and path.suffix == ".html":
            comp = path.with_suffix(".ts")
            ct = files.get(comp) or comp.read_text(encoding="utf-8")
            if "protected readonly tx = " not in ct:
                ct, c = re.subn(r"(export class \w+[^{]*\{\n)", r"\1  protected readonly tx = " + fn + ";\n", ct, count=1)
                if not c: print("no class in", comp)
            files[comp] = ct; used.add(comp)
    for path in list(files):
        if path.suffix == ".ts" and path in used:
            t = files[path]
            rel = Path(*[".."] * (len(path.relative_to(root).parts) - 1)) / f"{feature}.i18n"
            imp = f"import {{ {fn} }} from '{rel.as_posix() if str(rel).startswith('..') else './' + rel.as_posix()}';\n"
            if f"{{ {fn} }}" not in t:
                t = imp + t
            files[path] = t
    for path, text in files.items():
        path.write_text(text, encoding="utf-8")
    print(f"{feature}: {len(entries)} keys, {len([p for p in files if p in used])} files")

if __name__ == "__main__":
    main(sys.argv[1])
