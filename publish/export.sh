# Usage: bash publish/export.sh <place>=<its build folder> ... (every place of the page) - commit first.
# Copies everything git keeps into voykovsky/.work/okolotok and the page into voykovsky/.work/okolotok-page. Uploads nothing.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); root=$(dirname "$here"); work=$root/voykovsky/.work
code=$work/okolotok; page=$work/okolotok-page
cd "$root"
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "Commit first"; exit 1; }
for folder in "$code" "$page"; do
  mkdir -p "$folder"
  find "$folder" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -r {} +
done
# the sources of places with private homes stay here: map data and coordinates lead to addresses
git ls-files -z -- . ':!kubinka*' ':!pihlajamaki' ':!voykovsky/scripts/landmarks/garrison_*' ':!voykovsky/scripts/landmarks/hki_*' ':!voykovsky/scripts/landmarks/village_*' ':!voykovsky/scripts/landmarks/green_house.py' | tar --null -T - -cf - | tar -xf - -C "$code"
for pair in "$@"; do
  place=${pair%%=*}; build=${pair#*=}
  mkdir -p "$page/$place"
  cp -r "$root/$build/." "$page/$place/"
  cp "$here/$place.jpg" "$page/"
  [ -f "$here/cards/$place-800.webp" ] || { echo "No card picture of $place: run publish/make-cards.py"; exit 1; }
  # picture and title that messengers show beside a link to the place; the stamp makes them fetch a new picture
  stamp=$(md5sum "$here/$place.jpg" | cut -c1-8); title=$(sed -n 's|.*<title>\(.*\)</title>.*|\1|p' "$page/$place/index.html" | head -1)
  sed -i "s|</title>|</title><meta property=\"og:title\" content=\"$title\" /><meta property=\"og:description\" content=\"A real place to walk through in 3D\" /><meta property=\"og:type\" content=\"website\" /><meta property=\"og:image\" content=\"https://hellguz.github.io/okolotok/$place.jpg?$stamp\" /><meta property=\"og:image:width\" content=\"1600\" /><meta property=\"og:image:height\" content=\"900\" /><meta name=\"twitter:card\" content=\"summary_large_image\" />|" "$page/$place/index.html"
done
# the built pages of places with private homes must hold nothing that leads to an address
guarded=(); for folder in "$page"/kubinka*; do [ -d "$folder" ] && guarded+=("$folder"); done
[ ${#guarded[@]} -eq 0 ] || bash "$here/find-addresses.sh" "${guarded[@]}"
cp "$here/index.html" "$page/"
# the cards show small copies of the pictures, made by make-cards.py
cp -r "$here/cards" "$page/"
touch "$page/.nojekyll"
found=$(LC_ALL=C.UTF-8 grep -rIliE 'mozha[i]sk|можай[с]к|maas[aä]l' "$code" --exclude-dir=.git || true)
if [ -n "$found" ]; then echo "ADDRESSES IN:"; echo "$found"; exit 1; fi
found=$(grep -rIlaiE 'gmail[.]|neo[b]im|gavri[l]ov|192[.]168[.]|C:[/\\]+User[s]|MLY[|][0-9]' "$code" "$page" --exclude-dir=.git || true)
if [ -n "$found" ]; then echo "PRIVATE WORDS IN:"; echo "$found"; exit 1; fi
while IFS='=' read -r _ value; do
  value=$(printf %s "$value" | tr -d '\r"'"'")
  if [ ${#value} -gt 8 ] && grep -rqaF --exclude-dir=.git -e "$value" "$code" "$page"; then echo "A KEY IS IN THE COPY"; exit 1; fi
done < "$root/.env"
du -sm "$code" "$page"
