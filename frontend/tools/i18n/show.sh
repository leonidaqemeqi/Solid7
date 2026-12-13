#!/bin/sh
# Print a feature's templates (no blank or svg path lines) and its French-looking string literals in code.
cd "$(dirname "$0")/../../src/app/features/$1" || exit 1
for f in $(find . -name "*.html" | sort); do echo "=== $f"; grep -v '^\s*$' "$f" | grep -v '^\s*<path\|^\s*d="' ; done
for f in $(find . -name "*.ts" ! -name "*.spec.ts" ! -name "*.i18n.ts" | sort); do
  m=$(grep -n "'[^'/]*[a-zà-ÿ][ .,:?!’…][^']*'\|\`[^\`]*[a-zà-ÿ] [^\`]*\`" "$f" | grep -v "^\s*[0-9]*:import\|selector:\|templateUrl\|styleUrl\|@import" )
  [ -n "$m" ] && echo "=== $f" && echo "$m"
done
