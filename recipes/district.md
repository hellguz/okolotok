# 🏙️ Recipe: another district

How to build a new district from the generators we have, with as little human input as possible. Written 2026-12-27 against the scripts in `voykovsky/scripts`.

How sure each statement is:

| Mark | Meaning |
|---|---|
| ✅ | Read in our scripts or data files |
| 📐 | Proposal or reasoning, not built or tested |
| ❓ | Open question |

**In short** ✅: maps, heights, trees and textures are fetched and turned into a model by scripts. What makes this district look right (facades, ground, objects, bridges) was read from photos and written by hand. Automating that reading is the main work left.

## 🎯 Goal
- Same quality as here, for any area, without the user's involvement
- **One input:** a bounding box and a name 📐
- New places change data files, never generator code 📐

## 🧭 Steps

Run from `voykovsky`. Python means `.venv/Scripts/python`.

| # | Step | Script | Result |
|---|---|---|---|
| 1 | Set the area | By hand in many files, see [Before the first run](#-before-the-first-run) | |
| 2 | Map | `node scripts/fetch-osm.mjs --bbox S,W,N,E` | `data/raw/osm-pad.json` |
| 3 | Second map, to compare | `scripts/fetch-overture.py` | `data/raw/overture-*.json` |
| 4 | Tree heights | `scripts/fetch-canopy-v2.py` | `data/raw/canopy-v2.tif` |
| 5 | Terrain | `scripts/fetch-rasters.py terrain` | `data/raw/terrain.tif` |
| 6 | Textures (CC0, reusable as they are) | `node scripts/fetch-textures.mjs` | `public/textures/` |
| 7 | Floors and heights | `scripts/prepare-building-heights.py` | `building-heights.json` |
| 8 | Single trees | `scripts/prepare-trees.py` | `tree-candidates.json` |
| 9 | First bake, map only | `scripts/bake-area.py` | `public/data/area.json`, surface pictures |
| 10 | Street photos | `node scripts/fetch-street-level.mjs` | `data/raw/street/`, `data/sources/street-level.json` |
| 11 | Other open photos | `node scripts/fetch-open-photos.mjs [--survey]` | `data/raw/open-photos/`, `data/sources/open-photos.json` |
| 12 | Read the photos | **By hand today**, see [Photo reading](#-photo-reading) | `data/reference/*.json` |
| 13 | Heights again, then full bake | Steps 7 and 9 | |
| 14 | Parked cars (a seeded guess, not observed) | `scripts/bake-parked-cars.py` | `public/data/parked-cars.json` |
| 15 | Shop signs, always after a full bake | `scripts/bake-signs.py data/fonts`; reads `sign-designs.json`, `sign-posters.json` | `signs.json`, `glyphs.json`, sign entries in `area.json` |
| 16 | Small model for the loading screen | `scripts/bake-plate.py` | `public/data/plate` |
| 17 | Build and check | `npx tsc`, `npx vite build`, then [Quality checks](#-quality-checks) | `dist/` |

**Why this order** ✅
- Step 10 needs the first bake: it picks the best two photos, from different drives, for every 25 m of wall in `area.json`
- Step 7 reads `facades.json` and `facade-designs.json`, so floors counted in photos need a second run
- Step 14 reads the finished `area.json` and `surfaces.png`
- Step 15 adds to `area.json`, so a new bake without it loses the signs
- `sign-posters.json` also holds `windowPosters` (films on panes) and `windows` (display and films per wall sign id); displays show only with `"displays": true` in `place.json`. Boards with `fixed` hang on a house and keep their place; `look`, `photo` and `note` stay in the source

**Good to know** ✅
- Step 10 needs `MAPILLARY_TOKEN` in the root `.env`. Never print the tile address, it contains the token
- Step 11 downloads only the photos listed in `data/sources/open-photo-picks.json`, which were chosen by eye
- `fetch-street-photos.mjs` is the older version of `fetch-street-level.mjs`

## 🔧 Before the first run

**The area is written into the code** ✅

| What | Where |
|---|---|
| Bounding box | `geometry_area.py`, `bake-area.py`, `bake-parked-cars.py`, all `fetch-*` scripts except textures |
| Model size (840 x 760 m) | `geometry_area.py`, `bake-area.py`; backdrop reach also in `prepare-trees.py` and `bake-area.py` |
| Terrain tile (`N55 E037`) | `fetch-rasters.py` |
| Search area for trees | `fetch-open-photos.mjs` |
| Viewpoints 1-6, Moscow time | `src/config.ts` |

**First job** 📐: one `area.json`-like settings file (box, size, time zone, language, views) that every script and the app read.

**The bake expects these files** ✅ in `data/reference`: `facades`, `facade-designs`, `building-heights`, `street-objects`, `tree-candidates`, `finishes`. A new area needs empty versions with the same keys.

**Limits** ✅
- `fetch-canopy-v2.py` stops if the area spans more than one canopy tile
- Shop signs are translated into Russian words in `bake-area.py`
- Building styles include Stalin-era and panel housing; other cities need their own

## ✋ Made by hand for this area

All ✅, with the way out as a proposal 📐.

| What | Where today | Way out |
|---|---|---|
| Facade designs: bays, belts, balconies, shops | `write-facade-designs.py` → `facade-designs.json` (39 buildings) | Photo reading fills the same fields |
| Facade colours, material, floors, roof | `facades.json` (70 buildings) | Photo reading |
| Wall finishes, painted kerbs | `finishes.json` | Photo reading |
| Statues, shelters, kiosks, adverts, metro entrances | `street-objects.json` | OSM points first, then detection in photos |
| Which fence looks how | `barrier_kinds` in `street_objects.py`, by OSM id | Rules from OSM tags, photos win |
| Asphalt, paving and lawn the map lacks | `added_asphalt.py`, outlines in `bake-area.py` | Ground classes from photos, stored as data |
| Corrected paths, removed siding | OSM ids in `bake-area.py` | A corrections file per area |
| Overpass, tram bridge, stairs, bank | `street_bridges.py`, whole file | Generator from `bridge`, `layer` and `steps` tags |
| Traffic signs seen or missing | `street_details.py` | Detection in photos |
| Tree species, rows and single trees | Places in `bake-area.py` | Species per place from photos, stored as data |
| Special buildings: cinema, tram pavilion, shed | Ids in `src/world/create-buildings.ts` | Move ids to data, keep the parts reusable |
| Paving direction (-23° and -24°) | `create-ground-material.ts` | Work out from the nearest road |
| Striped boulevard path | `create-boulevard.ts` and `bake-area.py` | Path style as data |

**Already general** ✅: buildings, roofs, windows, balconies, roads, kerbs, markings, trees, lamps, tram masts and backdrop come from generators; track surfaces follow any mapped rails.

## 📸 Photo reading

**Rule:** photos decide surfaces, materials, details and functions. The map gives only the massing.

**Today** ✅: photos are looked at one by one; findings go into JSON with photo ids, and usually a confidence. Doubtful facades (`"confidence": "low"`) are ignored by the bake.

**Proposed pipeline** 📐

1. **Choose:** reuse the wall picks of `fetch-street-level.mjs`; prefer recent, sharp, summer photos
2. **Find the wall:** project each wall from `area.json` into the photo with its camera position and heading, then cut out and straighten it
3. **Correct the camera:** line up building corners and rooflines; reported positions are off by metres
4. **Read:** a vision model answers fixed questions per wall and fills the fields of `facades.json` and `facade-designs.json`: floors, bay pattern, balcony stacks, colours, base, cornice, shops
5. **Vote:** at least two photos from different drives must agree; otherwise lower the confidence and let the style rules decide
6. **Ground and objects:** the same for road, pavement and yard surfaces, lamps, fences, stops, signs and tree species
7. **Compare:** render the same view, list the differences, correct, repeat

**Test it here first** 📐: run it on this district and compare with the hand-made files. They are the answer key.

**Every reading keeps:** photo ids, date, confidence, and "not seen" instead of a guess.

## ✅ Quality checks

| Check | How | Pass |
|---|---|---|
| Types and build | `npx tsc`, `npx vite build` | No errors |
| Walking | `node scripts/check-walking.mjs` | `All checks passed`; over 95% of free ground reachable |
| Against photos | `node scripts/compare-with-photos.mjs <name>` | No difference that anyone would notice |
| Details per photo 📐 | Match the camera to the photo, overlay both, list every visible object; someone other than the builder checks the list | Every listed object is built, or named as missing |
| Fixed views | `node scripts/take-shots.mjs <name>` | Looked at, no visible faults |
| Bake report | Printed by `bake-area.py`: counts, styles, species, relief | Plausible for the place |
| Overview | `data/raw/overview.png` | Roads, houses and trees in the right places |

**To adapt per area** ✅
- `check-walking.mjs` has the overpass and its stairs built in
- `compare-with-photos.mjs` needs camera positions in `comparison-views.json`; the 31 here were lined up by hand

**Missing** 📐
- A score per view, so runs can be compared without a person
- Share of walls with a photo reading, and a list of those without
- Frame time on a fixed route

## 🗽 Lessons from "Building New York City with Agents"

[Paper](https://arxiv.org/abs/2612.07444) (Stanford and Google, December 2026, CC BY 4.0), [project page](https://kyleleey.github.io/city_agent_web). Agents rebuilt 3,788 buildings in Midtown Manhattan from OSM, Mapillary, aerial images and facts from the web. We read the web version of the paper, without its pictures, and found no published code.

**Worth copying** 📐

| Their method | For us |
|---|---|
| A strong model builds the first buildings; its best functions become 85 tested, reusable skills | Every generator gets a short description, its inputs and a test |
| A cheaper model builds the rest with those skills, about $1.8 instead of $20 per building | Perfect this district first, then let cheaper agents do the next ones |
| A written plan before any code | Facade, yard and shop data in JSON before geometry |
| Automatic checks: floating parts, number of floors | The same, plus doors at ground level and signs above shops |
| Render compared with photo by a critic; a fresh judge checks each fault | The agent that built something never approves it alone |
| A fault is fixed where it arises: plan, skill or building | Fix the generator or the data, not the single building |

**Not covered by the paper:** trees, light, weather, readable signs, realism at eye level, speed in a browser. Materials were not its focus. Our own recipes stay the source for these.

## ⚖️ Licence checks

| Source | Licence | Watch out |
|---|---|---|
| OpenStreetMap | ODbL 1.0 | A published derived database, such as `area.json`, is shared under ODbL |
| Overture | ODbL 1.0 here | Check the licence on the records of each area |
| Copernicus GLO-30 | Free, credit required | ❓ Full licence text not read |
| CHMv2 canopy | CC BY 4.0 on AWS | ❓ The paper names the DINOv3 licence; don't pass on the raw raster |
| Mapillary | CC BY-SA | ❓ The terms name no version; logo and link needed next to shown photos; never undo blurring |
| KartaView | CC BY-SA 4.0 | Credit Grab and the contributors |
| Commons, iNaturalist | Per photo | The script refuses NC, ND and unclear licences |
| GEDTM30 | CC BY 4.0 | Only checks the ground heights; credit it |
| Poly Haven, ambientCG | CC0 | None |
| MakeHuman, MPFB | Assets CC0 | The program is GPLv3: a tool only, none of its code in the app |
| Microsoft Rocketbox | MIT | Keep the notice in `licences.txt` |

- [ ] New source: read its licence, record it in `data/sources`, only then download
- [ ] No NC, no ND, no "all rights reserved"
- [ ] Every photo record has author, licence and page
- [ ] Photos only looked at, never used as textures
- [ ] Shop signs name the trade, adverts are invented, no real brands
- [ ] People and number plates in published photos are blurred
- [ ] All credits visible in the app

Exact credit texts: [Credits](../INSTRUCTIONS.md#%EF%B8%8F-credits).

## ⚠️ Open risks

- **Few or old photos:** this area had 65,206 Mapillary photos ✅; others may have almost none. Fall back to style rules and say so
- **Yards and back walls** are rarely photographed 📐
- **Old tree data:** the canopy picture here is from 2019-06-04 ✅; felled and new trees are wrong
- **Coarse terrain:** 30 m cells that include roofs and crowns ✅. Slopes, cuttings and embankments need another source or a rule
- **Compare the terrain with a second source and with photos** ✅: smoothing had flattened a real hill, and two houses stood 2.9 m too low. Solve neighbouring houses together from photos that show both; put the result in `data/reference/ground-lift.json`
- **After every ground change, list the houses whose base moves** ✅: a base follows the highest ground under the house, so one corner in a slope lifts all its doors. Long houses keep their street level through `bases` in the same file
- **Rules for one bank can wipe out another:** the limit for the avenue's bank flattened the tram's bank, so rails ended in a wall ✅. Look at both ends of every bridge after a bake
- **What a photo doesn't show isn't known:** a slope hidden behind the avenue's pavement was read as asphalt ✅. Check from the other side and against `landuse`
- **Uneven map data:** missing floors become guesses from the building type (9 for apartments) ✅
- **Bridges and tunnels:** no general generator yet ✅
- **Vision model errors:** confident but wrong readings; hence voting and the answer key 📐
- **Terms of a vision service:** check that photos may be sent to it ❓
- **Bigger areas:** loading, memory and frame rate are only known for 840 x 760 m ❓

## 🧱 Build order 📐

1. One settings file for the area
2. Empty reference files, and a first bake of a second area from maps only
3. Move everything in [Made by hand](#-made-by-hand-for-this-area) from code to data
4. Photo reading for facades, tested against this district
5. Photo reading for ground, objects and trees
6. Bridge generator
7. Automatic score and one command for all steps
