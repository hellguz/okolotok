# Corrections of a place: `<place>/data/reference`

`python -I -X utf8 scripts/place/bake-place.py <place folder>` makes `public/data` and `data/baked` from `place.json`, `data/raw` and these files. Change the files here, never the output. Every file is optional. Numbers are local metres, x east and z south from `centre`; `heading` is a compass direction in degrees; houses go by OpenStreetMap id. Keys such as `about`, `source` and `sure` are notes for people.

| File | What it says |
|---|---|
| `osm-changes.json` | `remove`: ids that do not exist; `tags`: tags to add or change, null deletes; `points`: new position or line |
| `added-areas.json` | paving, asphalt, lawn and soil that the map lacks: `kind`, `surface`, `points`; `footfall` 0-1 where so many walk that snow stays thin and dirty |
| `added-objects.json` | `objects`, `lamps`, `benches`, `signs`, `trees`, `barriers`, `hedges`, `ways` (new ways with map tags); `remove`: `what`, `x`, `z`, `radius` |
| `rules.json` | overrides `scripts/place/rules/common.json` and those of the language: default paving, numbers of the pavings, guessed trees |
| `area-keys.json` | laid over the finished area.json, for a key nothing else reaches |
| `facades.json` | wall and trim colours |
| `facade-designs.json` | whole fronts; with a `town-styles.json` only the number of levels is taken from it |
| `roofs.json` | form, slope, colour, skin |
| `building-heights.json` | height in metres as a plain number; longer records are ignored |
| `houses-measured.json` | made by `prepare-thuringia.py` from survey data, not by hand |
| `town-styles.json`, `house-readings.json` | old town kit: rules per style and street; what was read of single houses (wins) |
| `landmarks.json` | made by `scripts/landmarks/write.py`; replaces the houses it names |
| `sign-posters.json` | boards in exact letters; for places whose landmarks have signs made by `scripts/landmarks/write.py` from `Front.add_sign`, else by hand |
| `village.json` | village kit: private houses, yards, fences, stalls, wires, gas pipes. `fruitKinds` (`{"apple": 3, "bird-cherry": 1}`, also per yard) mixes the fruit trees; without it all are bird-cherry |
| `station-hall.json` | railway kit: the station building. Trains are under `railway` in place.json |
| `street-level.json` | the ground as photos show it: soundness and tone of asphalt, patches, sand, trodden paths, tall grass, painted kerbs, covers and gates; needs `ground.wearMap` (and `ground.kerbPaint`) in place.json, and `bake-soil.py` after the bake; fields: `scripts/street_level.py` |
| `sports-grounds.json`, `far-buildings.json`, `ground-lift.json` | sports fields, houses beyond the edge, humps of the ground |

Read by other scripts, not by this bake: `parked-cars`, `photo-cars`, `shop-signs`, `sign-designs`. Read by nothing yet: `ground-pattern`, `finishes`, `assignment`.

`surfaces` and `moreTrees` in place.json are completed by the bake from what area.json uses.

New place: `cut-osm.py` makes `data/raw/osm.json`; `prepare-thuringia.py` makes heights in Thuringia, `fetch-canopy.py` fetches crowns elsewhere; `draw-plan.py <place> <picture> [x z half]` draws the result.
