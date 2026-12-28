#!/bin/bash
# Downloads the Grand Comics Database extracts and splits them for the phone. A week-old copy is kept if a download fails.
stamp="$(date +%G-%V)-$(sha256sum scripts/gcd.py | cut -c1-12)"
[ "$(cat data/gcd/week 2>/dev/null)" = "$stamp" ] && { echo "Library is from this week"; exit 0; }
t=$(mktemp -d) && mkdir $t/a $t/b $t/out
{ gh release download -R heisehis/paperbunkr-gcd-data -p '*.zip' -D $t/a && unzip -q $t/a/*.zip -d $t/a &&
  gh release download gcd-index -R GiuseppeLiscia/fumettario -p 'gcd_barcodes.db.gz' -p 'gcd-index.json' -D $t/b && gunzip $t/b/gcd_barcodes.db.gz &&
  [ "$(sha256sum $t/b/gcd_barcodes.db | cut -d' ' -f1)" = "$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['sha256'])" $t/b/gcd-index.json)" ] &&
  python3 scripts/gcd.py "$(find $t/a -name '*.sqlite' -o -name '*.db' | head -1)" $t/b/gcd_barcodes.db $t/out &&
  [ "$(python3 -c "import json,sys;print(len(json.load(open(sys.argv[1]))['rows']))" $t/out/gcd/series.json)" -gt 90000 ] &&
  rm -rf data/gcd && mv $t/out/gcd data/gcd && echo "$stamp" > data/gcd/week; } || echo "::warning::The big library could not be refreshed, the last copy stays"
exit 0
