# ❄️ Recipe: winter and weather

Plan for later work, not built yet. Written 2026-12-27 against `voykovsky` (three.js 0.188, WebGPU, TSL).

How sure each statement is:

| Mark | Meaning |
|---|---|
| ✅ | Read in the linked source, or measured/seen by us |
| 🔎 | Only seen in a search result, page not read |
| 📐 | Estimate: textbook knowledge or reasoning, no source checked |
| ❓ | Guess, tune by eye |

All frame-time budgets are 📐 until measured.

> **Outdated since 2026-12-28, [engine.md](engine.md) wins:** lamps use the existing grid, not clustered lights; reflections are screen-space or planar, then local probes, then sky; TRAA becomes TAAU; the trail map gets four channels; `create-lighting.ts` is now `lighting.ts`, `create-sky-visibility.ts` is now `surroundings.ts`.

**How to build the hard parts** (glints, thickness, footprints, bare trees, haze): [snow-techniques.md](snow-techniques.md).

## 🎯 Goal

**Wanted by the user**
- Explore the district in winter
- Choose a date and weather conditions; precipitation, snow and puddles follow realistically from them
- Snow that differs by climate and time: slushy, bulky and covering everything, or thin over ground, trees and roofs
- Snow falling right now, in big flakes or very fine ones
- **Many very different types of snow**, not odd clouds of snow lying on the road
- Should feel roughly like the [night winter game](https://t.me/mamongamedev/52): super realistic
- Realistic and beautiful; sparkle and reflected light are super important
- Further future: the city reacts (where snow is shovelled to, where it stays, where piles grow, where salt melts it)
- Reusable for other districts and cities

**Added by us**
- The game is seen from a driving camera; ours is a walker's eye at 1.7 m, so close detail matters more (see [Close range](#-close-range-17-m))
- Rules read data (surface kind, roof shape, tree species, weather file); nothing is placed by hand

## 🖼️ References

### Leading reference: the night winter game

Frames: `voykovsky/pictures/reference/winter-game-video/` (start with `close-ups.jpg` and `sheet.jpg`).

> **All rights reserved** ([licence](https://github.com/imperatoranton/severny-les/blob/main/LICENSE)): the code may be viewed, not reused. Only the reading agent of a [clean room](../INSTRUCTIONS.md#-sources) opens it; builders never do. Never use its pixels or assets.

What makes it work ✅ (seen in the frames):
- **The scene is dark.** Most of it is deep blue; only lit places are bright. Snow in shade stays dark, never grey-white
- **Roads differ from each other.** The main road is wet dark asphalt with readable markings and thin whitish streaks along the driving direction. The side street is packed grey-white snow with long ruts and curved tyre bands
- **Edges are broken.** Kerb ridges have chunky pieces that cast shadows; softer drift lies behind them
- **Caps have thickness.** Parked cars and roofs carry thick smooth rounded caps; driving cars are clear; railings and benches have thin caps
- **Spruces stay dark,** with separate clumps of snow on the branches
- **Light touches the snow.** Headlights rake ridges, trees throw shadows over snow, tail lights glow red on it, lamps make warm pools, coloured windows and fireworks tint whole slopes
- **Air is visible only in light:** blown snow shows in headlight beams and under lamps

River glitter in the video is an idea for other places; there is no river here.

### More references from the user (2026-12-28)

Look only, all rights with the authors. Seen as still frames, without sound; how they are built is our reading of the picture.

**[Snow in a northern city](https://www.instagram.com/reel/Dg8dKTtA2BY/)**, ksantgames99. The best model for the **shape** of snow:

| Seen | Take |
|---|---|
| Uneven ploughed banks along the road | Kerb banks with random height, lumps and gaps |
| Wind dunes, about 42 cm on its diagram | Drifts that follow the wind |
| Snow raised around trunks and walls, 34 cm on its diagram | Mounds and hollows around trunks, poles and walls |
| Narrow trodden paths | Paths pressed in along real walking lines |
| Two deep ruts, shallower between them, raised edges | Rut profile, not two flat stripes |
| Several snow textures in one view; heavy snow on branches | Loose, packed, driven and crusted snow side by side |
| Headlights draw a long bright glint on the packed road | Low lamps on packed snow: night and glint test |

Weak there: daytime is one even blue and white, and there is little dirt. A Moscow street needs grey slush, sand, salt and wet asphalt.

**[Evening snow with a car](https://www.instagram.com/reel/Dfrvph_TOM3/)**, still.the.game. The best model for **mood**: long tree shadows across blue snow, soft pools of light, drifting haze, fine flakes, snow on car roofs, grass poking through. Seen from above, so it says little about eye level.

### Techniques

| Source | Shows | Take | Cost | Code licence |
|---|---|---|---|---|
| [three.js compute snow](https://threejs.org/examples/webgpu_compute_particles_snow.html) ✅ | 100,000 flakes on the GPU that land on objects using a height picture from above | Flakes and height map; add recycling around the walker and wind | Measure | MIT, usable |
| [Batman: Arkham Origins, GDC 2014](https://www.slideshare.net/colinbb/gdc2014-deformable-snow-rendering-in-batman-arkham-origins) ✅ | Footprints: objects drawn from below into a small height map that blurs, builds banks and refills while it snows | The whole method for footprints | Under 1 ms on PS3/Xbox 360, 2-4 MB ✅ | Talk, no code |
| [Rise of the Tomb Raider, SIGGRAPH 2015](https://history.siggraph.org/wp-content/uploads/2022/10/2015-Talks-Michels_Labs-R_D-Rendering-Techniques-in-Rise-of-the-Tomb-Raider.pdf) ✅ | Deep trails independent of the snow mesh, by compute and tessellation | Keep the trail map separate from the mesh. WebGPU has no tessellation, so use a dense patch around the walker | Not given | Talk, no code |
| [Wang & Bowles 2016, sparkle](https://diglib.eg.org/bitstream/handle/10.2312/sre20161209/049-054.pdf) ✅ | Stable sparkles from a jittered 3D grid, down to 1-2 px | **Our sparkle method** | 0.0047 ms per computation at 1080p on a GTX 980 ✅ | Sample code has no licence: write our own from the description |
| [Lagarde, wet surfaces](https://seblagarde.wordpress.com/2013/04/14/water-drop-3b-physically-based-wet-surfaces/) and [rain effects](https://seblagarde.wordpress.com/2013/01/03/water-drop-2b-dynamic-rain-and-its-effects/) ✅ | Wet darkening, puddles filling from the low spots, ripples | **Our wetness and puddle method** | Small, shader only 📐 | Formulas; write our own code |

Also useful:
- three.js examples (MIT): `webgpu_compute_particles_rain`, `webgpu_reflection_roughness`, `webgpu_lights_clustered`, `webgpu_volume_lighting`
- [Deliot & Belcour 2023, glints](https://arxiv.org/abs/2306.05051) ✅: more exact but costlier; code licence not stated
- ["Snow Day" on the three.js forum](https://discourse.threejs.org/t/a-playable-snow-scene-built-in-threejs-webgpu-tsl/94896) ✅: a walkable WebGPU snow scene, no source or licence, look only
- [Fearing 2000](https://www.cs.ubc.ca/labs/imager/th/2000/Fearing2000/) 🔎: how fallen snow piles up and bridges; idea for cap shapes
- The Division 🔎: snow builds up, turns to slush, then water, and puddles freeze. No technical source found
- Horizon: The Frozen Wilds 🔎: snow trails. No technical source found

### Openly licensed photos

15 photos of Moscow in `voykovsky/pictures/reference/winter/`; author, licence and page of each are in `credits.json`.

| Topic | Files |
|---|---|
| Roads | `road-day-two-tracks`, `ridge-close-slush-road`, `yard-packed-road` |
| Ridges and piles | `kerb-ridge-and-stop`, `pavement-between-ridges`, `dirty-thaw-pile` |
| Caps | `bus-stop-cap`, `box-roof-cap`, `fence-caps` |
| Branches | `branches-loaded`, `branches-in-lamp-light`, `branch-backlit` |
| Other | `street-night-snowfall`, `park-footprints-sun`, `tram-loop-light-snow` |

**This district and next to it in winter** ✅ (`voykovsky/data/raw/open-photos/`, credits in `data/sources/open-photos.json`):

| Photos | Licence | Shows |
|---|---|---|
| 141772923, 141792297, 141772834 (Artyom Svetlov, 3 Dec 2023) | CC BY-SA 4.0 | **Best local night reference:** tram loop in deep snow under orange lamps, blue headlights and green LEDs |
| 154779410 (Artyom Svetlov, 27 Feb 2010) | CC BY 4.0 | Long lumpy grey-brown ridge with a whiter top beside wet tram slabs |
| 195713439 (Artyom Svetlov, 3 Jan 2006) | CC BY 4.0 | Worn grey ice film on tram slabs, bare rails |
| 176549269, 70, 71, 73 (Sergey A., 29 Dec 2018) | CC BY 4.0 | Trodden beige snow, shining rails |
| 60510924, 60532726 (Georgy Vinogradov, 29 Jan 2020) | CC BY 4.0 | Birch, spruce and pine in winter, about 1 km west of the area |
| 176544894 to 96 (3 Mar 2020), 177622134 and 35 (19 Nov 2018), all Sergey A. | CC BY 4.0 | Leafless trees with little or no snow |

⚠️ Files dated February/March 2015 by Qweasdqwe (407698xx, 407709xx, 41400255) show **summer**: the date is the upload date. Never pick season photos by date alone.

## 🌡️ Weather model

**Approach:** a small CPU model runs hour by hour from 1 October to the chosen moment and hands the renderer a few numbers per surface class. It is cheap: about 5,000 hours × 20 classes takes milliseconds 📐, so any date can be jumped to.

### Inputs
- **Real date:** hourly temperature, humidity, precipitation, wind speed and direction, cloud, weather code
- **Invented weather:** the same fields from a few sliders (temperature, snowfall per hour, hours, wind). Everything after this step is identical, so debug settings and history share one path
- Sun position from date, time and coordinates

### State, one set per surface class

A class is surface kind × exposure (open, under crown, under roof) × sun (sunny, shaded).

| Field | Unit | Drives |
|---|---|---|
| New snow water and depth | mm, m | Fluffy top layer, softness, sparkle |
| Old snow water and depth | mm, m | Body, caps, piles |
| Liquid water in the snow | 0-1 | Slush, darkening |
| Ice | mm | Ice film, slippery patches |
| Free water | mm | Wetness, puddles |
| Hours since snowfall | h | Ageing, tracks, dirt |
| Dirt | 0-1 | Grey-brown tone |

### Steps for each hour

**1. Rain or snow** 📐, range fitted by us
```
snowShare = clamp((1 - T) / 2, 0, 1)      // all snow below -1 °C, all rain above +1 °C
```

**2. Density of new snow**, kg/m³ ✅ [Crocus, Vionnet et al. 2012](https://gmd.copernicus.org/articles/5/773/2012/)
```
density = max(50, 109 + 6 * T + 26 * sqrt(wind))      // T in °C, wind in m/s
depth in mm = water in mm * 1000 / density
```
Calm and -10 °C gives 50, so 10 mm of water becomes 20 cm of fluff. At 0 °C with 4 m/s it gives 161, about 6 cm.

**3. Settling:** density moves towards a maximum
```
density = 350 - (350 - density) * exp(-k * days)      // k = 0.24 per day, three times faster above 0 °C
```
The form is known from weather models, but we could not read the original paper. The numbers are our fit, see the check below.

**4. Melt**, mm of water per hour
```
melt = 4 * max(0, T) / 24 + 0.0125 * rain * max(0, T)
```
The factor 4 mm/(°C·day) is our fit; [published values](https://hess.copernicus.org/articles/30/2613/2026/) are commonly 2-6 ✅. The rain term is physics: the heat rain brings, divided by the melting heat of ice 📐. Use more in sun and less in shade: ×1.3 and ×0.7 ❓.

**5. Slush:** snow holds about 5-10% of its mass as water 📐. Above that it is slush and water runs off to free water.

**6. Refreezing** 📐, upper limit for still, bare water (Stefan's law)
```
ice in cm = 3.5 * sqrt(degree-days below zero)        // real ice is thinner under snow; use about half ❓
```

**7. Salted surfaces:** melt as if warmer by up to 10 °C while reagent lasts ❓. Below about -15 °C the effect fades ❓.

**8. Brightness of snow:** Crocus lowers it with grain size and age, at most 0.92 in visible light ✅. Use 0.85-0.9 fresh, 0.6-0.7 old, 0.3-0.5 dirty 📐. Water itself changes the look of clean snow little; grain growth and dirt do the work 🔎 ([Wiscombe & Warren 1980](https://ui.adsabs.harvard.edu/abs/1980JAtS...37.2712W/abstract)).

**9. Icicles** ❓: grow at eaves of heated pitched roofs when snow lies on the roof, the air is between -10 and 0 °C and the sun or attic melts it. Length up to 1 cm per suitable hour, capped at 1 m; they drop or are removed in thaws.

### Check against real measurements ✅

Run with daily data of the Moscow VDNKh station for three winters (2016/17 to 2018/19, 396 days with measured depth):
- Settings above: typical error **9 cm** (RMSE), average 1 cm too low
- Fitted on the same days, so this is not an independent test
- Known fault, the big snowfall of 3-9 February 2018: measured 32, 43, 55, 53, 52, 50, 49 cm; model 23, 60, 60, 48, 41, 37, 34 cm. Fresh snow is too deep at first, then settles too fast. Try slower settling in deep cold, and check on a winter not used for fitting
- Where a measured depth exists, scale the model to it

### Outputs to the renderer
Per class: new and old depth, wetness, ice, free water, dirt, age. For the whole scene: flake size, flake count, fall speed, wind, haze.

## 🏔️ Snow on surfaces

**Approach:** one shared snow layer in the shader for everything, plus real geometry only where the outline shows.

### Types of snow

The core of this recipe. Every type is a different mix of the state above, never one white layer with a different opacity.

| # | Type | Where (our data) | Driven by | Made with | Look | Is not |
|---|---|---|---|---|---|---|
| 1 | Fresh fluff | Lawns, soil, roofs, untouched yards | Under 24 h old, below -3 °C, little wind | Shader + patch near the walker | Soft, bright, fine sparkle, soft shadow edges | Flat white |
| 2 | Settled cover | Lawns, squares, roofs | Days old, cold | Shader + patch | Slightly lower, faint ripples, small holes at stems, bigger grains | Fresh fluff made thinner |
| 3 | Dusting | Everything open to the sky | Under 2 cm | Shader, by height of the surface relief | Lies in joints and between grass blades; stone tops show | An even see-through veil |
| 4 | Drift | Lee side of walls, ridges, fences | Wind over about 5 m/s 📐, dry snow | Patch + grid | Smooth crest, sharp lip | Round blob |
| 5 | Wet road with streaks | Avenue lanes | Traffic, reagent | Shader in `createLanes()` | Dark wet asphalt, readable markings, thin whitish streaks along the lane | White road |
| 6 | Two bare tracks | Streets | 1-6 h after snowfall ❓, some traffic | Shader in `createLanes()` | Two dark bands per lane, snow between them and at the edge | Painted lines: edges are ragged and curve at turns |
| 7 | Slush | Kerb gutter, crossings, stops, between lanes | About 0 °C or salted, traffic | Shader + low relief near the walker | Grey-brown, wet, ruts, glossy water in low spots | Grey fluff |
| 8 | Packed snow | Yard roads, narrow streets | Traffic without reagent, cold | Shader | Grey-white, polished, long ruts, dull shine | Ice or fluff |
| 9 | Trodden snow | Pavements, paths, tram stops | Walkers, days | Shader | Beige, lumpy, overlapping old prints, dark core on the main line | Separate clean footprints everywhere |
| 10 | Fresh footprints | Along the walker; paths over lawns | Walker now | Trail map + patch | Clear edge, pressed floor, small raised rim | Dark stickers |
| 11 | Ice film | Pavements, tram slabs, shaded yards | Melt, then frost | Shader | Dark, smooth, patchy, clear reflections of lamps | Puddle with waves |
| 12 | Kerb ridge | Along curbs of avenues and streets | Ploughing, age | Swept mesh + clods | Chunky broken edge, whiter top, dirty road side, casts shadows | Smooth tube |
| 13 | Pile | Yard corners, parking, squares | Yard clearing | Mesh from height noise + clods | 1-2 m, layered, dirty crust | Clean cone |
| 14 | Old dirty pile | As 12 and 13 | Thaw, over 2 weeks ❓ | Same mesh, lower and pitted | Dark grey crust with grit, wet ground beside it | White pile |
| 15 | Cap on objects | Cars, shelters, benches, railings, hedges, signs, balconies | Depth, wind, hours | Mesh for wide tops, shader for thin ones | Thick, rounded edge, overhangs a little, ground below stays bare | Texture on the sides |
| 16 | Roof snow | `roof` triangles, by slope and colour | Depth, slope, heating | Shader + raised edge at eaves | Thick smooth rim at the eaves, wind-bared ridge | Same on all slopes |
| 17 | Branch lines | Leafless trees | Calm, wet or fresh snow, until wind or thaw | Shader on up-facing bark + thin strip near the walker | White line on top, dark below | White tree |
| 18 | Spruce clumps | `needle` species | Depth, temperature | Per-leaf-card snow in the leaf shader | Separate clumps on a still dark tree | White cone |
| 19 | Wall splash | Bottom 0.5 m of walls, windward sides | Wind, wet snow, traffic | Shader | Patchy, sticks to rough parts | Even band |
| 20 | Blowing snow | Low over roads and ridges, under lamps | Dry snow and wind | Few soft sprites | Thin moving veils, seen only in light | Fog everywhere |

### Which types on which surface

| Surface in our data | Just after snowfall | Next day | After a thaw |
|---|---|---|---|
| Avenue (`busy` 2) | 6, 7 | 5, 12 | wet asphalt, 14 |
| Street (`busy` 1) | 1, 6 | 5 or 8, 12 | 7, 11, 14 |
| Yard road (`busy` 0) | 1, 6 | 8, 13 | 7, 11 |
| Paving, pavers | 1, 10 | 9, 11 | wet slabs, 11 |
| Tram slabs, rails | 3, rails bare | 9, rails shining | wet slabs |
| Lawn, soil | 1, 4 | 2, 10 | 2 with holes, wet earth |
| Roofs, balconies, shelters | 15, 16 | 15, 16 | thinner, icicles |
| Trees | 17, 18 | 18 | bare, wet bark |

### Shared snow layer (shader)

One function, for example `src/weather/add-snow-cover.ts`, used by the ground, wall, bark, leaf, car and street materials:

```
open     = sky visibility here                     // roofs and crowns keep snow out
facing   = smoothstep(0.35, 0.75, normal.y + noise * 0.15)
depth    = classDepth * open * facing * drift
cover    = smoothstep(0, 1, (depth - surfaceHeight * reliefDepth) / softness)   // low spots fill first
colour   = mix(surface, snowColour(age, dirt, wetness), cover)
```

- **Never uniform:** vary depth with three noise sizes (8 m, 1 m, 0.1 m) and by wind direction
- **Close to walls:** a thin bare or melted line of 5-15 cm at heated walls ❓, drift on the lee side
- **Sun and shade:** the south side melts first; use sun hours per grid cell
- **Trees:** leafless branches hold little compared with a dense conifer. Interception depends on species and snow density 🔎 (Hedstrom & Pomeroy 1998)
- **Season:** deciduous trees must be leafless from about late October to late April 📐; the generator has no leafless state yet

### Slush and old dirty snow ✅ built
- **One tile of crumbled ice** (`src/weather/fill-slush-tile.ts`, read by `src/materials/read-slush.ts`): domes of all sizes heaped over each other and bent by noise, with height, slopes and single cornered grains of grit. Each grain has its own mark, so more dirt adds grains and moves none
- **On flat ground read it once, soft and low in contrast,** with dirty water in patches some steps wide. Strong contrast between single lumps looks like crackle or lichen (rejected by the user). On banks read it at two sizes, 1.6 and 3.7 m, but darken the pits only a little: dark pits on pale snow look like marble or birch bark (rejected by the user). Lay the dirt in soft patches some steps wide, keep old snow dull, and make lumps of a hand's width and more in the shape itself (`throw-clods.ts`), after the heaps are smoothed
- **No strewn sand** on snow: built once, rejected, removed
- **Edges follow the lumps** in a wide soft ramp of their height; a sharp threshold draws lichen. Thin rims are dark because the wet ground shines through
- **Dirt sinks into the hollows,** lumps stay paler; grit gathers in patches, evenly spread it looks like poppy seed
- **Used by** road slush, ice standing in shallow puddles, ploughed banks, dried mud and the ground of puddles

### Real geometry

| Part | How | From data |
|---|---|---|
| Patch around the walker | Dense grid that moves with the walker in steps, 24 × 24 m, finest cells 3-5 cm in the middle; height from class depth + noise + trail map | Surface masks |
| Trail map | 1024² height target over the same 24 m; presses, banks, blurs and refills like Batman | Walker, later people |
| Kerb ridge | Profile swept along curb lines, 0.6-1.5 m wide, 0.2-0.8 m high ❓, noisy, with instanced clods | 313 curbs, crossings, stops |
| Piles | Generator with size, age and dirt | Yards, parking, squares |
| Caps | Rounded slab grown from the top outline: cars, shelters, benches, pavilion roofs, bridge railings | Object shapes |
| Eaves and icicles | Rounded rim along eaves, instanced icicles | `roofline`, `roof` |

Beyond the patch the ground stays flat with shader snow; the 2.5 m terrain grid cannot carry snow relief. Fade the patch over the last 4 m.

### 🔍 Close range (1.7 m)

What the video doesn't need but we do:
- **Grain:** normals at 1-3 mm size within 3 m, fading out with distance
- **Crumbs and clods:** 1-8 cm instanced pieces along ridges, ruts and footprints, within 15 m
- **Footprint shape:** boot outline, pressed floor, cracked rim; about 1-2 cm per texel. At 1024² over 24 m a texel is 2.3 cm, so add a sole pattern in the shader
- **Melt line:** a dark wet strip 2-10 cm wide where snow ends on stone, with a thin icy lip
- **Thin edges glow:** light passes through the last 1-3 cm of ridges and caps against the sun or a lamp
- **Things sticking out:** grass blades, twigs, leaves, grit, salt stains, litter
- **Under the feet:** a little sinking and crunch sound by temperature

## 🌨️ Falling snow and rain

**Approach:** GPU compute particles in a box around the walker, based on the MIT three.js example.

- Box 40 × 25 × 40 m; flakes leaving one side enter on the other. 30,000-60,000 flakes ❓, instanced quads
- A height picture from above (1024², 60 × 60 m) stops flakes at roofs and crowns, so shelters and passages stay dry inside. Redraw it only when the walker has moved a few metres
- Further away: 2-3 moving layers of flake texture, then haze by snowfall rate
- **Lit by the same lights as the scene;** flakes are barely visible in the dark and bright in beams and under lamps
- Give flakes correct velocity output, or TRAA smears them; draw streaks by speed × shutter time

| Weather | Size | Fall speed | Motion |
|---|---|---|---|
| Fine, below -10 °C | 0.5-2 mm | 0.3-0.7 m/s | Drifts, glitters in light |
| Normal, -8 to -2 °C | 2-5 mm | 0.7-1.2 m/s | Slight swing |
| Big flakes, -2 to +1 °C, calm | 1-3 cm, up to 5 cm | 1-1.5 m/s | Tumbles, clumps |
| Sleet, 0 to +2 °C | 2-8 mm | 2-4 m/s | Straighter, partly see-through |
| Rain | 1-4 mm | 4-9 m/s | Streaks, splashes, ripples |

Largest flakes near 0 °C and up to about 5 cm: 🔎 [NOAA](https://www.wpc.ncep.noaa.gov/research/snow2a/tsld023.htm). The rest of the table is 📐.

Flakes drawn at true size can vanish below one pixel; keep at least 1 px and lower the opacity instead.

## 💧 Wet ground and puddles

**Approach:** Lagarde's formulas ✅ in the ground material.

```
porosity  = saturate((roughness - 0.5) / 0.4)
colour   *= mix(1, mix(1, 0.2, porosity), wet)           // rough stone darkens most
puddle    = max(min(crackFill, 1 - reliefHeight), saturate((flood - puddleMask) / 0.4))
in puddle: roughness near 0, normal up plus ripples, reflectance 0.02
```

- `wet` and `flood` come from free water in the weather state
- Puddle places: low ground height, kerb gutters, worn wheel tracks, large noise. Later: real hollows from height data
- Drying: 1-6 h depending on temperature, wind and sun ❓; wheel tracks and sunny places first
- Freezing turns a puddle into type 11: ripples stop, white cracks and trapped bubbles appear
- Reflections: screen-space reflections only on puddles and ice; the sky environment elsewhere

## ✨ Look: sparkle and light

- **Material:** very rough (0.8-1), tiny blue shift in thick parts, soft light wrap. Real light scatter is too costly for all snow; use the wrap plus a thin-edge glow
- **Sparkle:** Wang-Bowles style. A 3D grid of random sparkle points in world space, cell size stepping with distance, each with a random facing; it lights when it mirrors a light to the eye
  - Sources: sun, nearest lamps, headlights, each with its own colour
  - Strong on fresh cold snow, weak on old, none on slush. Wet and icy snow gets broad shine instead
  - Only within about 25 m. Keep points at 1-2 px or larger, and let brightness exceed 1 so bloom picks it up
  - TRAA averages single-frame points away: test drawing sparkle after TRAA
- **Exposure:** fresh snow (about 0.85) is several times brighter than our asphalt and lawn (scan means 0.09-0.19). Lower day exposure, and set night exposure so that unlit snow stays dark blue. Do not let eye adaptation lift night snow to grey
- **Bounce:** raise `bounce` and `lampBounce` in `config.ts` to snow colour and strength by cover, so walls and undersides get lighter from below
- **Fog is weather, not style:** haze density comes from snowfall and humidity. A clear frosty day must be crisp. This also serves the user's "not pale and foggy" wish
- **Night:** clustered lights for the 538 lamps, warm pools, blue ambient. Shadows only for the 2-4 nearest lamps and headlights. Low cloud over snow gives an orange-grey sky glow
- **Tint:** every coloured light (window, sign, traffic light, tail light, firework) colours the snow; fireworks are one short coloured light over the whole scene
- **Low sun:** in late December the midday sun stands only about 11° high here 📐 (90 - 55.8 - 23.4). Long blue shadows come free with the right date

**Debug panel:** extend the existing settings panel (key G), which already has date, hour, clouds, haze and lamps. Add: "use real weather", temperature, snowfall, wind, snow age, dirt, traffic, clearing on/off, sparkle, plus a view showing the snow type by colour.

## 🏙️ City reaction

Further future. The rules are mostly written down, so they can be data.

**What Moscow does** ✅
[Decree 762-PP](https://www.mos.ru/upload/documents/files/3604/PostanovleniePravitelstvaMoskviot16dekabrya2014gN762PP.pdf) (roads and pavements), [mos.ru 2016](https://www.mos.ru/news/item/5970073/) (yards, roofs, melting points), [mos.ru 2023](https://www.mos.ru/news/item/119155073/) (trams):

| Rule | Effect in the model |
|---|---|
| Main roads swept fully free of packed snow; finished within 3 h after snowfall ends | Avenue: type 6 → 5 |
| Lesser roads may keep packed snow, treated with grit, on up to 30% of the area | Street: patches of type 8 |
| Snow goes into the kerb gutter; ridge up to 1.5 m wide | Type 12 along curbs |
| No ridge at junctions, within 5 m of crossings and 20 m of stops | Gaps in type 12 |
| Must not be pushed onto pavements or lawns when forming the ridge | Ridge stays on the road side |
| Gutter beside medians kept clean, 2 m | No ridge at medians |
| Hauling: stops, crossings and bridges first, within 12 h; starts after the first 5 cm in long snowfalls | Ridge shrinks there first |
| Pavements repeated every 5 cm; done within 2-4 h | Depth on paving is capped at about 5 cm |
| Verges within 24 h; barriers, signs and railings cleaned | Thin caps disappear after a day |
| Parking areas: snow kept in piles | Type 13 |
| Yards: by hand during snowfall, machines by day | Narrow cleared paths, then type 13 |
| Roofs cleared of snow and icicles in about 3 days (norm 7) | Depth resets on some roofs; fenced strip below |
| 15 snow trams, usually at night, under 10 km/h; switches cleaned by hand | Rails always bare; a low ridge beside the track |

These are the rules; photos show more snow left behind than they allow, so add a "how well it is done" value from 0 to 1.

**Method:** a per-class timetable (`hours since snowfall ended` → share cleared) moves snow water from the road class to the ridge class, minus what is hauled away. The amount is kept, so ridges grow by exactly what the road loses.

## 📚 Data and licences

### Weather history

| Source | Licence and terms | Use |
|---|---|---|
| **[Meteostat](https://meteostat.net/docs/license)** ✅ | CC BY 4.0, commercial use allowed; credit Meteostat and its providers. No guarantee, may block heavy use | **Recommended.** Download once, keep our own copy |
| [GHCN-Daily](https://www.ncei.noaa.gov/pub/data/ghcn/daily/by_station/RSM00027612.csv.gz) ✅ | No restriction stated in its readme; cite [10.7289/V5D21VHZ](https://doi.org/10.7289/V5D21VHZ) | Measured snow depth, 1973 to January 2022 |
| [ERA5-Land](https://doi.org/10.24381/cds.e2161bac) ✅ | CC BY, needs an account (not created) | Any place without a station |
| ARCO-ERA5 on Google Cloud ✅ | No account; about 7-8 GB per field and season, as each hour covers the globe | Too heavy |
| [Open-Meteo](https://open-meteo.com/en/terms) ✅ | Data is CC BY 4.0, but the **free API is for non-commercial use only** | Avoid, or pay |
| NASA POWER 🔎 | CC BY 4.0, no account, grid of about 50 km | Backup |

Station 27612, Moscow VDNKh, is about 7 km away ✅:
- Hourly: `https://data.meteostat.net/hourly/{year}/27612.csv.gz`
- Daily: `https://bulk.meteostat.net/v2/daily/27612.csv.gz`
- Hourly temperature is full in the years checked (2018, 2024, 2025)
- Hourly precipitation is nearly full in 2024 and 2025 but **missing in 2018**: spread the daily total over the hours there
- Measured depth is good for 2016 to 2021 (84-153 days a year) and almost absent from 2022 on: rely on the model
- Some values are filled in from weather models; the `_source` columns say which

**Good dates to offer:** 4-5 February 2018 (31 mm of water in two days, 55 cm deep, cooling to -12 °C). Pick a thaw and a thin early snow from the same file.

### Licence rules
- Never NC, ND or all-rights-reserved material
- Photos: CC0, CC BY, CC BY-SA. A texture made from a CC BY-SA photo must stay CC BY-SA, so use those for looking only
- Snow textures: make them procedurally, or take CC0 scans
- Talks and papers: use the method and write our own code
- Credit OpenStreetMap (ODbL) and Meteostat in the app

## 🧱 Build order

Today's frame takes about 12-25 ms, so there is little room. Each stage has an off switch and is measured alone.

| Stage | Result | Needs from existing code | Budget 📐 |
|---|---|---|---|
| **0. Date and light** | Date, hour and haze from settings; crisp, contrasty day and night. **Already in progress:** `config.environment` has date, hour, haze, clouds, lamps and a settings panel (key G) | `src/environment/`, `create-lighting.ts`, `create-pipeline.ts`, `eye-adaptation.ts` | 0; night lamps 1-3 ms |
| **1. Weather state** | Weather file, model, debug panel | New `src/weather/`; `create-sky-visibility.ts` as the pattern for the grid | Under 0.1 ms |
| **2. Snow layer** | Types 1-3, 16 and road types 5-9, leafless trees | Material factories; `createLanes()` for tracks; a snow layer in `load-ground-arrays.ts`; `tree-species.ts` | 0.5-1.5 ms |
| **3. Edges and caps** | Types 12, 13, 15, eaves, spruce clumps | Curbs, marks, stops in `area.ts`; `create-car-shape.ts`; `create-street-furniture.ts` | 0.5-1.5 ms |
| **4. Sparkle and night light** | Sparkle, tint, thin-edge glow | Lights from stage 0; order relative to TRAA and bloom | 0.3-1 ms |
| **5. Falling snow** | Flakes, landing, veils | Compute pass, extra top view | 0.5-1.5 ms |
| **6. Walker's patch** | Footprints, drift, clods, close detail | `walker.ts`, `ground-at.ts` | 1-2 ms |
| **7. Wet and frozen** | Slush relief, puddles, ice, rain, icicles | Ground material, reflections | 0.5-2 ms |
| **8. City reaction** | Clearing over time | Surface classes, crossings, stops, junctions | Under 0.1 ms |

- Total if all is on: about 3-12 ms extra. Save it by dropping grass tufts under snow and leaves in winter
- Stages 0-3 already give the biggest change; do them first
- After each stage, compare day and night views with the video frames and the winter photos, at 1.7 m

**Accept a stage only if**
- At least five types of snow are visible in one street view
- Unlit snow at night is dark blue, not grey-white
- Markings, stones or earth show through somewhere
- No snow under shelters, balconies, bridges or in passages
- No type looks like a blob or an even white sheet

## 🌍 Reuse for other cities

| Changes per place | Stays the same |
|---|---|
| Coordinates, weather station, weather file | Weather model, all formulas |
| Clearing rules: timetable, ridge width, gaps, salt or grit | Method for moving snow between classes |
| Table from OSM surface and road kinds to `busy` 0-2 and paving | Snow types and shader |
| Tree species list with "keeps needles" and leaf dates | Branch and needle snow |
| Lamp colour and spacing | Sparkle and night light |

Suggested files: `data/weather/{city}-{season}.json` (hourly, compact arrays) and `data/clearing-rules/{city}.json`.

Steps for a new place:
1. Find the nearest station and check which fields and years are filled
2. Build the weather file, run the model and compare it with measured depth
3. Map surface kinds to classes
4. Fill in clearing rules from the city's own documents; if none, use the Moscow file with a lower quality value
5. Check with openly licensed winter photos of that place, looking at each one for the real season

Mild cities need more of types 3, 7 and 11; dry cold cities more of 1, 4 and 20.

## ❓ Open questions

**For the user**
- Which moments first: a night with fresh snow like the video, a clear frosty day, or a slushy thaw?
- Is moving traffic wanted? Tracks can exist without it, but headlight beams need cars

**To find out while building**
- Does sparkle survive TRAA, or must it be drawn after it?
- What do 60,000 flakes and the extra top view cost here?
- Does the ground material still have room for textures after adding the snow layer?
- Are the melt and settling numbers right for winters not used in the fit?
- How many of the 538 lamps can light snow at once?

**No good source found**
- Icicle growth, puddle drying and the strength of salt: tune by eye
- Original papers for snow ageing and settling in weather models: not readable, so the fit stands alone
- Whether reagents are used on tram tracks
- Technical talks for The Division's and Horizon's snow
