# 🔖 References

Every project, post, paper and example we looked at, and whether it helped. Data sources with licences are in [INSTRUCTIONS.md](INSTRUCTIONS.md#-sources).

**Verdict:** ⭐ super helpful · ✅ useful · 🔸 a few ideas · ❌ no help for us

**Code:** 🟢 may be reused under its licence · 🚫 look only · ❔ not checked

## 👤 Sent by the user

| Reference | What it is | Verdict | What we take from it | Code |
|---|---|---|---|---|
| [Night winter game](https://t.me/mamongamedev/52) | Snowy night district | ⭐ | The target for snow and night mood | 🚫 clean room only |
| [Snow in a northern city](https://www.instagram.com/reel/Dg8dKTtA2BY/) | Reel | ⭐ | How snow should look | 🚫 |
| [Evening snow](https://www.instagram.com/reel/Dfrvph_TOM3/) | Reel | ⭐ | How snow should look | 🚫 |
| [Seven gradient textures](https://x.com/SujinBuilds/status/2137077635113254967) | Clean, grain, dither, halftone, smoke, ribbed glass, silk | ⭐ | The set of switchable looks | 🚫 own versions |
| [wobble-fx snow](https://x.com/wobsobby/status/2137306964044697632) ([demo](https://dxu.github.io/wobble-fx/snow/), [code](https://github.com/dxu/wobble-fx)) | Snow scene | ⭐ | **Quality bar for all weather.** Snow light worked out in a map instead of per pixel, glow through snow, tracks that slump, drifts at trunks. Its full version is too heavy for built-in graphics (11.5 ms on an M5 Max), so we rebuild it cheaper | 🟢 MIT, keep the notice |
| [Ecotope rules](https://x.com/suemaruuuuuuX/status/2137360017087156450) | Plants grow only where there is a reason | ⭐ | Trodden paths without grass, moss in the shade, weeds along fences | idea only |
| [Forest impostors](https://webgpu.com/stories/webgpu-forest-rendering-impostors/) | Up to 16 million trees in WebGPU | ✅ | Real trees near, pictures with depth from 144 directions far away, dots beyond. Too heavy as it is: 2 GB of graphics memory, 14 fps on an M3 Max in the grass | 🟢 MIT according to the article; ⛔ tree models are Megascans |
| [Ground like GTA VI](https://x.com/firtoz/status/2137466079899463801) | Ground material | ✅ | Mixing ground layers by height, almost free | 🚫 technique only: no game data, his viewer is GPL-3.0 |
| [Ravine rainforest](https://x.com/cfenghub/status/2137347800203489589) | Canyon made by code only, Rust and WebGPU | ✅ | Damp and moss rule, calm yards and windy avenues, sky light stored by direction. Water and dense plants are too heavy ([code](https://github.com/diffusionstudio/procedural-webgpu-vegitation)) | 🟢 MIT |
| [Daniel Vávra's open world](https://x.com/DanielVavra/status/2137351023316623706) | Realistic landscape in Unreal, by one person with AI | ✅ | Shaded trees look flat when crowns let through the wrong amount of light and the ground bounces even light everywhere. Way of working: name the weakest thing, fix it, look again. His 70 fps are on an RTX 4080 Super, so no proof for built-in graphics | 🚫 look only, bought models |
| [Matsynth](https://x.com/Jackmudr/status/2136675759536406734) ([code](https://github.com/xirtus/Matsynth)) | Materials made by formulas instead of photos | ✅ | Candidate for snow types, wet soil, leaf piles and a smaller download. Bake the maps once, never per pixel. No birch, linden, maple or poplar bark seen; looks artificial very close up | 🟢 MPL-2.0: changed files of it must be published |
| [14 repositories](https://x.com/Ainne_Queen/status/2137288856588165269) | List of 3D tools | 🔸 | Three checked. Blender tool: possible for kiosks and statues. Infinigen: at most bark and ground. TRELLIS: needs 16 GB of graphics memory, and part of its export is non-commercial | ❔ 11 not checked |
| [La Méthode OpenWorldFrance](https://github.com/Open3DWorld/methode) | Building French towns in three.js from open data | 🔸 | Confirms our order of work: terrain, volumes, facades, speed. Its data is only for France | 🟢 MIT |
| [Mapterhorn](https://github.com/mapterhorn/mapterhorn) | Terrain tiles for the whole world | ❌ here, ✅ elsewhere | No Russian source in its list, only the global Copernicus 30 m that we already use. Good for cities in countries with open laser scans | 🟢 BSD-3; data by source |
| [City made by agents](https://arxiv.org/abs/2612.07444) | Paper: 3,788 Manhattan buildings rebuilt by agents | 🔸 | See the [district recipe](recipes/district.md) | No code published; paper CC BY 4.0 |
| [Painted look](https://x.com/pradeepXkapoor/status/2137226519349281210) | Painted style | 🔸 | A possible further look | 🚫 |
| [Graphics terms](https://x.com/mikewty/status/2137124212347212060) | Five terms for prompts | 🔸 | Sun rays through trees and planar reflections; both cost speed | – |
| [Cartoon racing game](https://x.com/LeBunkerBtc/status/2137212996241764446) | Short clip | ❌ | Nothing to borrow | – |

## 🤖 Found by the agents

Details are in the recipes at the end. Licences as our notes state them.

### 🗺️ Data

| Reference | Verdict | What it gave us | Licence |
|---|---|---|---|
| OpenStreetMap | ⭐ | Base of the district | ODbL |
| Mapillary | ⭐ | 5,930 photos downloaded for facades, 1,749 of them in the main record | CC BY-SA; ❔ version, our records say 4.0 |
| Poly Haven, ambientCG | ⭐ | All textures | CC0 |
| Copernicus GLO-30 | ✅ | Terrain | Free with credit |
| GEDTM30 v1.2.0 | ✅ | Second terrain source: shows the hill at the playground that our smoothing flattened | CC BY 4.0 |
| Meta/WRI canopy height v2 | ✅ | Trees | CC BY 4.0; ❔ its paper also names the DINOv3 licence |
| [Geoportal Thüringen](https://geoportal.thueringen.de/gdi-th/download-offene-geodaten) | ⭐ | Weimar: LoD2 house models, ground and tree heights, roof colours | CC BY 4.0, credit "© GDI-Th" |
| Wikimedia Commons, KartaView | ✅ | 136 and 98 photos | Per photo; CC BY-SA 4.0 |
| Mapillary, Kubinka village and quarter | ⭐ / 🔸 | 210 photos of the highway and church street (every southern house from the side, 2016 to 2020); 47 of the quarter, only from the highway | CC BY-SA |
| Wikimedia Commons, Kubinka | ✅ | Church, shops, one street of panel blocks, monument, a wall with graffiti | Per photo, CC BY 3.0 to CC BY-SA 4.0 |
| KartaView, Panoramax, Archive.org, local news for Kubinka | ❌ | Only the southern bypass, or nothing open; no open photo inside the school quarter | – |
| Google Fonts (9 families) | ✅ | Shop signs | OFL |
| iNaturalist, Overture | 🔸 | 73 plant photos and 3 placed trees; 45 footprints, not used | CC0 or CC BY 4.0; ODbL |
| [MakeHuman and MPFB](https://static.makehumancommunity.org) | ✅ | Bodies and clothes of the people | CC0 |
| [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) | ✅ | Recorded steps and gestures | MIT |
| News and transport sites | 🔸 | Facts on signs and trams | Facts only |
| Mapilio, Panoramax | ❌ | No photos of this area | – |
| Flickr, YFCC100M, Openverse, Geograph, NASA, Google Maps, FABDEM (non-commercial) | ❌ | Not used | Various |

### ❄️ Weather and snow

| Reference | Verdict | What it gave us | Licence |
|---|---|---|---|
| Meteostat | ⭐ | Weather history | CC BY 4.0 |
| Wang & Bowles 2016 | ⭐ | Sparkle method | 🚫 code |
| Lagarde on wet surfaces | ⭐ | Plan for wetness and rain | Idea |
| Papers on snow physics, Moscow snow clearing rules, GHCN-Daily, ERA5-Land | ✅ | Numbers and rules | Facts |
| three.js examples (snow, rain, fog) | ✅ | Building blocks | MIT |
| Talks on Batman: Arkham Origins and Rise of the Tomb Raider | ✅ | Tracks in snow | Talks |
| Slavic Winter Simulator, "Snow Day", Bruop exposure | 🔸 | Ideas | 🚫 |
| ARCO-ERA5, Open-Meteo (non-commercial), NASA POWER, The Division, Horizon Frozen Wilds | ❌ | Not used | – |

### ⚙️ Engine and speed

| Reference | Verdict | What it gave us | Licence |
|---|---|---|---|
| ThreeNative #993 | ⭐ | Measurements close to our graphics chip | MIT |
| Intel guides, MJP on early Z | ⭐ | Rules for our graphics chip | Articles |
| three.js changes (meshlets, light probes, impostors, upscaling, reflections), threejs-nanites, Hextile, FSR 2 | ✅ | Parts for our plan | MIT |
| Threejs-Punk, three-advanced-techniques, folio-2025, AllWeatherJS, False Earth | ✅ | Example techniques | MIT |
| Unreal, Decima, Doom, Anvil talks | 🔸 | Background | Talks |
| Forest and grass projects from the three.js forum | 🔸 | Figures to compare with | 🚫 |
| three.js radiance cascades | ❌ | Advised against | MIT |

### 🌱 Grass

| Reference | Verdict | What it gave us | Licence |
|---|---|---|---|
| [Procedural Grass in Ghost of Tsushima, GDC 2021](https://gdcvault.com/play/1027214) | ⭐ | Real curved blades, few vertices, fewer and twice as wide far away, clumps, leaning normals. Talk not opened, known from the two rebuilds below | 🚫 ideas |
| [AMD GPUOpen, procedural grass](https://gpuopen.com/learn/mesh_shaders/mesh_shaders-procedural_grass_rendering) | ✅ | Blades thin out by rank with distance and the rest widen, last one fades, dark roots | ❔ none stated, ideas only |
| [Unity-Grass by Cain Rademan](https://cainrademan.github.io/Unity-Grass) | ✅ | Thin blades turn to the eye, far ground takes the colour of the tips | 🚫 not for commercial use, ideas only |
| [GodotGrass](https://github.com/2Retr0/GodotGrass) | 🔸 | Light through the blade, noise for clumps | 🟢 MIT, no code taken |
| [Google Slides talk on grass](https://docs.google.com/presentation/d/1ZakYwCSAM7fUcupVSY_j0Dv8j5ScoZeCkPy5XHmFvZ0) | 🔸 | 3-4 levels, opaque blades instead of see-through cards | 🚫 ideas |
| [Three.js Grassworks](https://discourse.threejs.org/t/94175) | ❌ | Paid; lower levels keep a part of the same blades, which we do by rank | 🚫 |
| Open MIT grass for three.js WebGPU | ❌ | None found; False Earth (already listed) stays nearest | – |

### ⛲ Garden of 1-й Новоподмосковный 4

| Reference | Verdict | What it gave us | Licence |
|---|---|---|---|
| [OSM garden](https://www.openstreetmap.org/way/451109842), [fence](https://www.openstreetmap.org/way/451109840), [path](https://www.openstreetmap.org/way/451109845), [gate](https://www.openstreetmap.org/node/4479727552) | ✅ | Outline, fence, way in; no fountain | 🟢 ODbL |
| [Wikipedia on the street](https://ru.wikipedia.org/wiki/1-й_Новоподмосковный_переулок) | ✅ | Fountain of the 1950s in the shape of a flower | facts only |
| [Moscow Seasons](https://moscowseasons.com/articles/razvitie-raiona-voikovskii/), [Archsovet](http://archsovet.msk.ru/article/city-design/koncern-krost-lyudyam-ochen-vazhna-identika-ih-dvorov) | 🔸 | Renewal of 2014, pergola, paving; read as search excerpts only | facts only |
| 136 Mapillary photos around the garden, e.g. [261750362107198](https://www.mapillary.com/app/?pKey=261750362107198) | 🔸 | Fence, playground, doors; the fountain is not clear on any | 🟢 CC BY-SA; ❔ version |

### 📖 Recipes with the links

| Topic | References in |
|---|---|
| Speed | [speed.md](recipes/speed.md) |
| Engine, pictures, similar projects | [engine.md](recipes/engine.md) |
| Snow, wetness, weather data | [snow-techniques.md](recipes/snow-techniques.md), [winter-and-weather.md](recipes/winter-and-weather.md) |
| Area and buildings | [district.md](recipes/district.md) |
