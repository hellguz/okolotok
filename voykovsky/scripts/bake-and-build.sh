#!/usr/bin/env bash
# Type check, all bakes in their order, then a build; stops at the first error. Do not change shared files while it runs.
# Run from the experiment folder: bash scripts/bake-and-build.sh <build folder> <python> <folder with the font packages>
set -euo pipefail
build=$1 python=$2 packages=$3
kept=$(mktemp -d)
trap 'rm -r "$kept"' EXIT
cp public/data/parked-cars.json "$kept/"
npx tsc --noEmit
node scripts/run-heavy.mjs "$python" -X utf8 scripts/bake-area.py | tail -3 | cut -c1-300
"$python" -X utf8 scripts/bake-parked-cars.py --keep "$(cygpath -m "$kept" 2>/dev/null || echo "$kept")/parked-cars.json"
node scripts/run-heavy.mjs "$python" -X utf8 scripts/bake-car-ways.py | sed -n 1,8p
node scripts/run-heavy.mjs "$python" -X utf8 scripts/bake-car-ways.py --tracks | sed -n 1,8p
"$python" -X utf8 scripts/bake-soil.py
node scripts/run-heavy.mjs "$python" -X utf8 scripts/bake-water.py public/data
# the second run places the signs that depend on the first
for _ in 1 2; do "$python" -X utf8 scripts/bake-signs.py data/fonts "$packages"; done
"$python" -X utf8 scripts/bake-plate.py
# after all bakes that write maps; the build refuses packed maps that are older than their PNG
"$python" -X utf8 scripts/pack-public.py public | tail -1
npx vite build --outDir "$build" --emptyOutDir | tail -3
echo BUILT "$build"
