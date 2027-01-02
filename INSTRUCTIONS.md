# 🏙️ Instructions

What is wanted from Okolotok, collected from every wish of the user. Rules hold for all places; what concerns only the first one, Voykovsky, says so. How it was made: [HOW-IT-WAS-MADE.md](HOW-IT-WAS-MADE.md).

## 🎯 Task
- 3D model of this area (Voykovsky, Moscow), as close to the real one as possible
- Later: other parts of this city and other cities, built on the same base

| Side | Coordinate |
|---|---|
| ⬆️ North | 55.819952 |
| ⬇️ South | 55.814979 |
| ⬅️ West | 37.497559 |
| ➡️ East | 37.507698 |

## 📌 Rules

### ⭐ Priorities
1. **Realism, main goal now:** good picture, detail, full feeling of presence, atmospheric as if really being there
2. **Very fast on all devices:** the engine needs the most quality and the most speed. Walking and turning must feel buttery smooth, with the same or better picture. **Built-in graphics with default browser and Windows settings is the reference device:** it must run superbly there, never ask the user to switch to a stronger chip. The engine should be smart like those of big-budget games: learn from them and from well-known three.js makers, and draw only what is seen
3. **Easy to repeat for other places:** not if quality drops noticeably because of it
- Keep adding details that are still missing

### 🤖 Way of working (super important)
- Use agents for the work
- The main Claude session is only the orchestrator
- **Never overload the computer:** few full renders at a time, all through one shared queue; most agents work without a browser
- **Watch the load:** measure it now and then; if it is too high, use fewer agents or allow them less. Speed measurements block all renders, so only the orchestrator runs them, once per merged round; agents never do. The built-in graphics chip is only for these measurements, all other renders use the strong one
- **Git history:** save every merged round on this computer; never keys, raw downloads, builds or pictures
- **Show progress as before | now** from the same camera, date and hour, so that it is visible what has improved
- **Simple previews** that need hardly any resources for most checks; full renders for the final ones
- **Check now and then which agents work best and why,** and turn it into rules for all of them: small packages that can be merged at once, cheapest check first, many variants in one browser start, no waiting around
- **One agent, one small package:** one goal, the files it may change, and a check that proves it is done. Finished means a patch that can be merged, then the agent ends; the next package gets a fresh agent
- **Notes live in files, not in memory:** before its context fills up, an agent writes a short handover (done, open, traps, where things are) and stops, instead of being shortened again and again
- **Save tokens without losing quality:** short briefs that point to files; read only the needed part of a file; commands print only what matters; look at one joined picture instead of many; short reports; few messages; scripts do repeated work. Never save on photo comparisons and checks
- **Build much, check little** (wish of 1 January 2027): a new model is made fast, with quality as high as ever. Quick previews only, no test rounds while building; the check that counts is a real photo beside the model from the same camera; one common check before it goes online
- **Online first, then check and mend:** a round that builds goes online at once; faults found afterwards are fixed in the next one
- **Agents run on Opus,** not on Fable (wish of 1 January 2027)
- **Talk to the user with emojis,** in their language, short
- **Finish before starting:** merge what is ready before new packages begin; one merge at a time

### 🌳 Trees
- Procedurally generated
- Very close to the real trees, based on data of that area
- Enough params for realistic reconstruction
- Leaves look realistic and have volume
- Realistic light on trees, with deep shadows inside the crowns
- **Everything grows where it has a reason (ecotope rules):** no grass where people walk, moss in lasting shade, weeds along fences and walls, leaf litter under trees

### 🏠 Buildings
- Correct buildings with accurate facades, checked against photos
- Everything on a facade that a photo shows is modelled: porches, canopies, railings, ramps, drainpipes with their bends, gas pipes, vents, cables, doors, plinths, patches of paint and dirt
- Windows and doors follow the photo pane by pane, above all in shops and kiosks; no window may look broken or wrongly cut
- Entrance steps are right in number and shape, and one can walk up them
- **Only the outside:** no rooms to walk into (the rooms of MARHI were taken out again on 2 January 2027, as their quality was not good enough)

### ✅ Every model, in short
- **Depth:** real relief instead of painted detail; nothing flat close to the walker
- **Soft contrast:** if relief can't be real, keep it calm rather than harsh
- **No plastic:** stones are rough and broken, snow is matte, dirt is light and uneven
- **Nothing meaningless:** no sign, board or object that isn't there in reality
- **Scope:** exactly the area that was asked for. What is already made stays, nothing extra is started
- **Private homes:** no address, exact coordinates or map id of them in the gallery, titles, texts or data. Number plates inside the models stay as in reality. No names of people
- **Start view:** shows the most important thing at once, from a spot where a person could stand

### 📍 Must be accurate in Voykovsky
- Buildings and facades: Зои и Александра Космодемьянских 4, 1-й Новоподмосковный переулок
- 1-й Новоподмосковный 4: the parking in front of it and the garden. The garden needs a closer check: how one gets in and out of it must be clear and correct, and there is a fountain in its centre. The entrances of the house on the garden side must be easy to recognise and reach
- Зои и Александра Космодемьянских 4 к3: the corner with the red porch, yellow gas pipe, bent drainpipe, СТОМАТОЛОГИЯ sign, and raised entrance with a grey door ([photo](https://www.mapillary.com/app/?pKey=820005512258651))

### 📍 Must be accurate in Kubinka
- **Village** (`kubinka-village`): both sides of the main road from the church, the bread shop and the Пельменная to the last houses
- The houses at the eastern end with what is around them (garage, apple trees in blossom, gates, fences, verge) are as they were in May 2013
- **School quarter** (`kubinka-school`): the school, the Киновосьмёрочка, the five-storey estate and the strip along the yards down to the road
- All data that is open and may be used is searched for first

### 📍 Must be accurate in Helsinki (`pihlajamaki`)
- As large and detailed as Weimar: towers, bare rock, pine forest
- Starts in snow with ice and puddles
- The walk starts in front of a house door

### 📍 Must be accurate around MARHI (`marhi`)
- The institute at Rozhdestvenka 11 with a large area around it, as in the Moscow place
- Rounds of comparing until the accuracy is very high

### 🏪 Shops, signs and ads
Every sign, poster, notice, menu, station board and show window, in every place:
1. **Find it:** a real photo of that very spot, the newest one. Note its date
2. **Copy it:** exact words and spelling, letter shapes, colours, logo, layout, size, height, tilt, lighting, age and wear
3. **Draw it:** sharp, in exact letters and shapes (`scripts/landmarks/sign_art.py`, `sign-posters.json`). Never paste the photo itself
4. **Check it:** lay model over photo; letters, edges and colours must match. Then read it from walking distance
- **No photo of it?** Take the usual look of that chain or kind of sign and mark it as a guess. Nothing unreadable, nothing made up that looks real
- **Leave out:** faces, private names and phone numbers, brands on cars

### 🛣️ Streets, yards and gardens
- Parking places and gardens are accurate too
- The ground follows what lies on it: paving and textures run along the tram tracks
- **Terrain:** hills, slopes and embankments are where they are in reality, with their real surface (grass, not asphalt); use the best source whose licence allows it
- **Bridges:** tracks, roads and paths climb to the deck and go on over it; nothing ends in a wall or hangs in the air
- **Vehicles** look like real ones, in shape and proportions

### 📸 Images over maps
- **Images, where possible:** surfaces, materials, 3D models, details and functions
- **Maps:** main massing only, they are not that accurate

### 🔍 Compare with reality
Lay photo and model over each other:
1. **Pick** a sharp open photo; note place, heading and date
2. **Find its camera:** mark 6 or more fixed points (corners of houses, windows) in photo and model; `scripts/match-cameras.py` works out the camera
3. **Render** from that camera with the same season, hour and weather
4. **Overlay:** `scripts/overlay-photo.mjs` gives photo, model and both at 50 % with outlines. First the outlines: houses, roofs, windows, kerbs. Then colours, materials, plants, signs
5. **List** every difference, biggest first, and fix them
6. **Repeat** until the list holds nothing one would notice while walking. Most places need at least three rounds
- Don't fix what differs only by light, cars, people or year
- Missing details get built without the user pointing them out
- Pictures go to the chat and to `pics/`. That folder isn't published: it holds real photos

### 🚶 Exploration
- Explore the area by walking there
- Before showing it, walk the whole area and look for such faults; the user shouldn't be the one to find them

### 💡 Rendering
- Three.js
- WebGPU
- Realistic shadows and lighting
- Looks like reality: not pale, foggy or immaterial
- Lighting (very important): varied, striking and true to life
- Compare our lighting with how modern, compact and fast big-budget games do it, and get closer to them while it stays very fast
- Use night photos as lighting references; at night, streets and windows are lit as in reality
- **Lamps as in a AAA game (Unreal Engine, Witcher 4):** everything near a lamp casts a shadow from its light; no glowing disc around the lamp head, light never leaks through its housing or through walls; every lamp nearby casts shadows, and where several lamps stand around, a car has several shadows, each a little different, as the lamps are too
- Debug settings to play with lighting, time of day and so on
- **A new time of day shows instantly:** no slow fade, no parts that follow later
- View modes in the settings: without textures, textures only, light only, surface direction, depth, contact shadows and similar; wireframe over the picture or alone, in a colour per kind of object, black or an own colour
- Layers to turn on and off (buildings, signs, trees, grass, ground, cars, street furniture, surroundings, sky, shadows)
- Texture scale can be changed in the settings
- **The settings panel is a pleasure to use:** made for our case and easy for anyone, with the most interesting things first: playing with weather and time. Technical settings stay out of the way. Trams, people and cars belong to "Advanced"
- **Quick presets that show the full power of the engine:** ready scenes to pick with one press, each a mix of weather, time of day, season and conditions; computers show all of them from the start
- **Simple first, depth on demand:** the opened panel shows only the scenarios, the time and the season; everything else lies deeper, the more important for people the quicker to reach
- **Weather follows season and time by itself:** temperature, rain or snow, clouds and wind; changing time or season by hand turns the scenario to "Custom"
- **Panel style:** plain and deliberate, without the generic AI look; solid white background, or black when the device uses a dark theme
- **The panel is open at the start** on computers and phones, so that everyone sees it exists; a button "Settings" beside the scene opens it again. No "Look" button there: looks are chosen inside the panel
- A visit to the Voykovsky model begins at the corner of Зои и Александра Космодемьянских 4 к1, looking down the drive beside the house with the letters "Твой стиль", in the scene "Deep snow"
- **Snow is there from the first picture**, also on phones: truly deep, on cars, sills, fences, balconies and everything else that can carry it; nothing appears seconds later
- **Scrolling never changes a value:** a finger that scrolls the panel must not move the sliders under it
- **Mouse on a computer:** the pointer is always visible, looking around works with the left button held, so settings can be changed without Esc
- Settings work at once, without loading the page again, and are remembered; sharpness can be chosen and starts at 100 %, "sharpness follows speed" starts off
- **One start for all devices, quality chosen by itself** (wish of 2 January 2027, before that phones started light): full quality if it runs at 30 frames per second or more, lower step by step if not, and no step may be seen. Who wants to can still choose every step, and the choice is remembered
- **The visitor never notices the engine:** nothing pops up, gets brighter or darker; what is drawn is worked out from sight, never from lists made by hand
- **Exposure like in the best big-budget games:** the eye adapts softly
- **Front page:** the places are picture cards, not a list
- **Changing the quality never reloads the page**; the walker stays where they are
- Texture chessboard mode that shows how large each texture really appears, to find the ones that are larger than needed
- **Changing the time of day** is fast and clean: no bright patches left in corners, no blocky shadows

### 🎨 Looks
- Different visual looks to switch between; which one the game gets is decided later
- Realistic stays the default
- **From the user's [reference](https://x.com/SujinBuilds/status/2137077635113254967):** clean, grain, dither, halftone, smoke, ribbed glass, silk

### ⚙️ Engine
- Incredibly realistic and very fast on all devices
- Covers snow, reflections, more realistic materials and a weather engine
- Look online (X, GitHub and so on) for people who have done similar things, with images, and learn from the best
- **Smart and versatile:** the engine knows nothing about this one place; the model can easily be exchanged for another one
- **Compact model:** small, easy to create and easy to modify; parametric parts instead of stored geometry wherever no difference can be noticed
- **No wasted geometry:** leave out or simplify what adds nothing to the picture, without a noticeable difference; mind speed, memory and loading time
- **Loading:** fast, everything already loaded is kept, but it is always the latest version; the loading screen is a miniature white model of the place on a round plate that builds itself up with the real loading steps and turns with the finger (follows it). **The screen around it is black**
- **Phones run at 60 frames per second at the same quality:** through a better engine, lighter textures and simpler geometry, not by leaving things out
- **Anti-aliasing:** try different kinds, compare them standing and walking, use the best as default; it can be chosen in the settings; nothing smears while walking (twigs, wires, leaves), and far wires stay solid lines

### ❄️ Seasons and weather
- **How to build it:** [winter recipe](recipes/winter-and-weather.md), [what controls what](recipes/weather-control.md)
- **Weather control:** it is clear what affects what and on which level; every part has a slider, automatic by default (from season, date and weather), and can be taken over by hand
- **Temperature:** follows the season by default, has a slider, and affects everything: frost, ice, slush (слякоть), melting; puddles and water freeze and thaw
- **Fallen leaves:** many more, depending on season, with a slider; dry, wet, dirty and messy; they fly in the wind and float on water
- Fallen leaves lie on roads too, more along kerbs, between parked cars and on quiet streets, fewer in the wheel tracks
- **Wheel tracks are everywhere cars can drive:** streets, drives, yards, parking, and the bends where a drive meets a street. They lead around parked cars, never under them: lanes move aside or fall together where cars stand
- **Wind:** has a setting, by default controlled by the weather
- **Poplar fluff and pollen:** by season, with a slider; fluff drifts in the air and gathers in soft white drifts along kerbs, pollen leaves a yellow film on puddles and cars
- **Puddles and floods:** controllable, up to so much water that some places stand 10 cm deep; water runs along the terrain to the street drains
- **Water looks like water:** it visibly flows, streams look like real ones, and no edge shows where puddles are possible and where not. Roads are never flat: puddles differ in size and shape and dry unevenly, from the edges to the deepest places
- **Wet asphalt is rough:** its reflections are broken and stretched by the grain of the asphalt, never like polished glass
- **Snow changes the light:** it reflects, so the whole scene gets brighter by day and by night; every kind of weather must change the light of the whole scene, not only surfaces
- **Dirt and mud:** mix into snow, slush and water, with a slider; more of it where there is bare soil or grass, on worn edges and along roads. Check real photos for how much
- **Dirty snow:** sometimes, not always: mostly near roads and bare soil, more the longer no fresh snow has fallen, clean again after a snowfall; its own strength slider
- The user liked the dirt of 28 December 2026, but found that of 31 December too dirty, too harsh and too much like plastic. So: mostly pale dull grey, dirt in soft patches, fine specks, no black pits or marbling, no shine except where water stands, lumpy outlines
- **Grass:** much more realistic: never a flat plane with a few blades sticking out. More geometry is fine if the scene runs as fast as before or faster; study good references. It changes too: yellow and flattened in late autumn, soil showing, under snow, soaked and flooded, muddy in the thaw, green again in spring
- **Quality bar for all weather:** the [wobble-fx snow demo](https://dxu.github.io/wobble-fx/snow/): how snow gathers on trees and objects, how real the light, sky and effects look. The same level is wanted for everything below, and it still has to run very well on built-in graphics
- **Full immersion:** the weather is felt everywhere at once, in sky, light, air, ground, walls, plants and lamps, and the scene changes believably from one time and weather to another
- **Rain:** different types, with wet surfaces, puddles and lights reflected in them
- **Falling rain** looks like real rain, near and far
- **Sky:** beautiful and believable at every hour, above all at sunset and dawn
- **Haze** and mist
- **All seasons:** summer, autumn, winter, spring; dry and wet leaves lying everywhere in autumn and winter
- Explore the area in winter
- Choose a date and weather conditions; precipitation, snow, puddles and so on are worked out realistically from them
- **Lying snow:** differs by climate conditions and time: slushy, bulky and covering everything, or spread over ground, trees and roofs
- **Falling snow:** can be falling right now, in big flakes or very fine ones
- **Main reference:** [night winter game](https://t.me/mamongamedev/52): should feel roughly like this, super realistic. The author's [code licence](https://github.com/imperatoranton/severny-les/blob/main/LICENSE) allows viewing, but not reuse in other projects: learn from it only by clean room, see Sources
- **More from the user:** [snow in a northern city](https://www.instagram.com/reel/Dg8dKTtA2BY/) and [evening snow with a car](https://www.instagram.com/reel/Dfrvph_TOM3/). Look only
- **Many different types of snow**, not just odd clouds of snow lying on the road
- **More references:** find the best similar projects showing how snow interacts with its surroundings, simulate it like that
- **Look (super important):** realistic and beautiful, snow sparkles and reflects light sources
- **Glow as in a real photo:** a slight soft glow around everything truly bright: sun and its rays, wet roads against the light, lamps, windows and headlights at night, more of it in rain and mist. Sparks in snow glow too, small and soft. White snow, walls and clouds never glow all over. Keep it restrained: made 40 % weaker on 2 January 2027
- **Snow light:** realistic lighting of snow in sun, shade and under lamps
- **Snow massing:** nice, believable volumes of snow, not a flat white layer
- **Ready scene "Ice and puddles"** in every place, instead of "Sunset": snow with bare ice and beautiful puddles lying on the snow
- **Smooth snow:** lying snow has soft round shapes on ground and things, also after ten days of snowfall: never angular, low in resolution, or as if it grew on a grid
- **Snow builds up over time:** ten days of heavy snowfall can be played through, and the snow then lies everywhere as it really would. Too much of it slides off cars, roofs and branches and lies below them. The amount of snow has a slider
- **Sliders control the weather, not its results:** the user sets what falls, temperature, wind and how long it lasts; lying snow, slush, mud, water, ice and frost react to it. This replaces the wish for a slider for each of them
- **Order of the weather counts:** snow, then rain, then snow again must be possible, and the result must show it
- **City reacts to snow (further future):** where it is shovelled to, where it stays, where piles grow, where salt melts it so people don't slip

### 🪟 Windows
- Realistic, including the frames and what can be seen behind the glass
- **Houses never look like plastic:** walls are dull and uneven in tone, panes mirror the sky and the houses opposite, each hanging a little differently. It must run well on phones, so no ray tracing

### 🧱 Materials
- Realistic; improve them where possible
- All materials/textures in one place, reusable
- **Dirt:** a system of dust, leaks and dirt, not one simple leak texture; no mark may be recognisable as a repeat
- **No visible repetition of any texture:** slabs are shuffled and mirrored one by one, loose ground is read twice with shifted pictures (`src/materials/shuffle-stones.ts`, `read-without-repeat.ts`)

### 📸 Pictures
- Save ALL images (renders, reference sheets, comparisons, intermediate ones) in the `pictures` folder of the place, never overwrite or delete them. They stay on the computer: many show references that must not be published
- Very short folder names: next number + one word (`125-light`), so that sorting by name goes from oldest to newest; details go into `pictures/names.txt`; `reference` keeps its name

### 🧹 Size
- Keep the project small; delete old versions and builds that won't be used any more (pictures stay)
- Stop servers and processes that aren't in use

### 📝 Instructions
- One file for the whole project, structured and compact: Task, Rules, Sources
- Written in English
- Write down every wish of the user, so that the main file fully describes what is wanted and other locations can be made the same way
- **References:** every reference we look at goes into [REFERENCES.md](REFERENCES.md) with a verdict, from super helpful to no help

### 🗂️ One project
- The repo on GitHub and the folder on the computer have the same structure
- `voykovsky` is the first place; every further place gets its own folder beside it
- The repo also tells how it was made: these instructions, the recipes and the references
- Keys, raw downloads, builds and pictures never go into git

### 📐 Scaling
- **Published as "okolotok":** one public repo and page for several places that share one engine, each place in its own folder
- **Goes online by itself:** every new round that is merged and has passed its checks is uploaded at once to the okolotok repo and its GitHub page, without asking each time (allowed by the user on 29 December 2026); nothing else is published this way
- **Goal:** perfect picture and model quality here on open data, then do the same for other places more automatically, without the user's involvement
- **Why this area:** the user knows it well, so can judge the result
- Reuse elements; prefer generators that make different objects from the same code by changing inputs over single models
- Write down recipes and requirements so the work can be repeated for other areas and cities
- Recipes go in the `recipes` folder

### 🚶 Life: people, cars, trams

- **People walk around** as they really do there: adults, children with parents, elderly people, dogs and prams where fitting; as many as the hour, day and weather call for
- **Movement is realistic** and answers to the ground: short careful steps on ice, slower through deep snow, umbrellas and quicker steps in rain, around puddles; clothes follow the season
- **Behaviour:** people keep to pavements, paths and crossings, wait for trams and at lights, enter shops and doors, step aside for each other and for the walker; nobody walks through things
- **Cars drive** in their lanes with lights, turn, brake for people, crossings, lights and trams, and slower on snow and ice
- **Trams run** on the real tracks and stop at the real stops: modern and older types at the same time, as seen there; a setting picks modern, old or both
- **Everyone leaves traces:** each step of people and of the walker prints the snow where the foot lands (size, direction, depth), dark prints in slush and mud, wet prints after puddles; new snow fills them; cars leave wheel tracks where they really drive
- **Snow on roads follows their size:** big roads are ploughed and salted, so tracks are wide and run together, often bare damp asphalt with hardly any snow between them and dirty banks at the kerb; through streets keep thin dirty strips; yards stay white with narrow tracks
- **Models:** made by ourselves or from open libraries, whichever looks best; only licences that allow our use
- **Bar:** super realistic and very fast: crowds and traffic must hardly cost speed on built-in graphics and phones

## 📜 Sources

- Only use sources whose licence allows the project's use
- **Clean room** for projects the user likes whose public code may be viewed but not reused:
  1. One agent reads the code and writes down only how it works and why it looks good, in its own words: no code, names, text, shader formulas copied over, tuned numbers or file structure
  2. A second agent, which has not seen the code, checks the note for anything copied
  3. Other agents build from the note and from public papers; they never open the original
  4. The original code never enters the project and is deleted after reading
  - Not for leaked or unpacked code, or code whose terms forbid this. Pictures, models, textures and sounds stay off limits

### 📍 Sources of Voykovsky
⚖️ The project is treated as possibly commercial, so non-commercial sources are left out.

**Status:** ✅ used · 🔎 checked, not used · ❌ not used · ⛔ never · ❔ not confirmed

Checked on 2026-12-27, again on 2026-12-31. Records: [geometry](voykovsky/data/sources/geometry.json), [street photos](voykovsky/data/sources/street-level.json), [open photos](voykovsky/data/sources/open-photos.json), [textures](voykovsky/data/sources/textures.json).

"All cities" means the source is global. It doesn't guarantee photos of the exact streets.

### 🗺️ Map and buildings
| Source | Licence | Covers | Status |
|---|---|---|---|
| [OpenStreetMap](https://www.openstreetmap.org/#map=16/55.817466/37.502629) | ODbL 1.0 | All cities | ✅ used: footprints, floors, roads, paths, rails |
| [Overture buildings](https://overturemaps.org) | ODbL 1.0 | All cities | 🔎 checked, not used: adds only 45 undated machine-learning footprints |
| [Geoportal Thüringen](https://www.geoportal-th.de) | CC BY 4.0, credit "© GDI-Th / CC BY 4.0" | Erfurt, Weimar | ✅ Weimar: heights, houses, canopy |
| [Helsinki open data](https://hri.fi/en_gb/): street areas, buildings, trees, furniture, terrain, aerial photos | CC BY 4.0, credit "City of Helsinki" | Helsinki | ✅ Pihlajamäki: ground, kerbs, houses, trees, lamps, heights |

### ⛰️ Terrain
| Source | Licence | Covers | Status |
|---|---|---|---|
| [Copernicus GLO-30](https://dataspace.copernicus.eu) | Free licence, credit required (❔ full text not read, only the summary and notices) | All cities | ✅ used: ground heights |
| [GEDTM30 v1.2.0](https://doi.org/10.5281/zenodo.18887460) | CC BY 4.0 | All cities | ✅ used: checks our ground heights (values are metres, the scale tag in the file is wrong) |
| [FABDEM](https://gee-community-catalog.org/projects/fabdem/) | Non-commercial | | ❌ not used: non-commercial |

### 🌳 Trees
| Source | Licence | Covers | Status |
|---|---|---|---|
| [Canopy height v2](https://registry.opendata.aws/dataforgood-fb-forestsv2/) | CC BY 4.0 (❔ the paper names the DINOv3 licence instead) | All cities | ✅ used: tree places, heights, crowns |
| [iNaturalist](https://www.inaturalist.org/observations?nelat=55.819952&nelng=37.507698&swlat=55.814979&swlng=37.497559) | ⚠️ Keep only CC0, CC BY, CC BY-SA (many photos are non-commercial) | | ✅ used: 73 photos (72 CC BY 4.0, 1 CC0); 3 placed trees |

### 📷 Street and facade photos
| Source | Licence | Covers | Status |
|---|---|---|---|
| [Mapillary](https://www.mapillary.com/app/?lat=55.817466&lng=37.502629&z=16) | CC BY-SA, commercial use allowed under section 12 of the [terms](https://www.mapillary.com/terms) (❔ version: the terms name none; our records and the OSM wiki say 4.0). Use the API, no scraping | All cities | ✅ used, to look at only: 1,749 photos in street-level.json, 33 in sign-photos.json. 4,165 more were downloaded: authors in `data/raw/street/older-photos.json` (only on this computer), those of the 23 cited ones in [notes.md](voykovsky/data/reference/notes.md) |
| [KartaView](https://kartaview.org/map/@55.817466,37.502629,16z) | CC BY-SA 4.0 | All cities | ✅ collected, to look at only: 98 photos |
| [Mapilio](https://mapilio.com) | CC BY-SA (❔ version not confirmed) | All cities | 🔎 checked, not used: no photos here |
| [Wikimedia Commons](https://wikishootme.toolforge.org/#lat=55.817466&lng=37.502629&zoom=16) | ⚠️ Nearly everything qualifies, but record each file's licence | | ✅ used, to look at only: 136 photos |
| [Panoramax](https://api.panoramax.xyz/#focus=map&map=16/55.817466/37.502629) | ⚠️ Keep only open licences, which vary by server | | 🔎 checked, not used: no photos here |
| [Flickr](https://www.flickr.com/map) | ⚠️ Keep only CC0, public domain, CC BY, CC BY-SA | | ❌ not used |
| [YFCC100M](https://registry.opendata.aws/multimedia-commons/) | ⚠️ Keep only CC0, public domain, CC BY, CC BY-SA | | ❌ not used |
| [Openverse](https://openverse.org) | ⚠️ Keep only CC0, public domain, CC BY, CC BY-SA | | ❌ not used: only a search engine for other sites |
| [Geograph Germany](https://geo-en.hlipp.de) | CC BY-SA 2.0 | Erfurt, Weimar | ❌ not used: other area |

### 🧱 Textures
| Source | Licence | Covers | Status |
|---|---|---|---|
| [Poly Haven](https://polyhaven.com) | CC0 | Generic textures | ✅ used |
| [ambientCG](https://ambientcg.com) | CC0 | Generic textures | ✅ used |

Height maps of asphalt, paving, pavers, grass and soil are our own, calculated from the normal maps of these scans. The dirt on walls (`weathering.jpg`) is calculated too.

### 🚶 People, signs and code
| Source | Licence | Covers | Status |
|---|---|---|---|
| [MakeHuman and MPFB](https://static.makehumancommunity.org) | Bodies and clothes CC0; the MPFB program is GPLv3 and only a tool | Generic people | ✅ used: bodies, downloaded 2026-12-30 |
| [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) | MIT, © 2020 Microsoft; keep the notice | Generic movement | ✅ used: recorded steps and gestures, downloaded 2026-12-30 |
| [Google Fonts](https://fonts.google.com), 9 families | SIL OFL 1.1 | Signs | ✅ used: outlines of the letters |
| [three.js](https://threejs.org), [wobble-fx](https://github.com/dxu/wobble-fx) | MIT; keep the notices | Code | ✅ used |

### 🚫 Left out by licence
| Material | Status |
|---|---|
| CC BY-NC and CC BY-NC-SA | ❌ not used: non-commercial |
| Anything ND or "All rights reserved" | ⛔ never |

### ✍️ Credits
Show these wherever the model is published:
- **OpenStreetMap:** © OpenStreetMap contributors, ODbL, linked to [the copyright page](https://www.openstreetmap.org/copyright)
- **Copernicus:** produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
- **GEDTM30:** GEDTM30 v1.2.0, OpenLandMap / OpenGeoHub, CC BY 4.0, https://doi.org/10.5281/zenodo.18887460
- **Canopy height:** Meta and World Resources Institute (WRI) - 2026. Version 2 High Resolution Canopy Height Maps (CHMv2). Source imagery for CHM © 2016 Vantor. Accessed 27 December 2026. CC BY 4.0, modified.
- **Mapillary:** Mapillary logo and link, "Mapillary contributors, CC BY-SA"; next to a shown photo also its author and link
- **KartaView:** © Grab and KartaView Contributors, CC BY-SA 4.0 (❔ wording not recorded in the project files)
- **iNaturalist:** the placed trees come from records by Mirosław D. Sobolew ([1](https://www.inaturalist.org/observations/248429363)) and Dmitrii Mostovoi ([2](https://www.inaturalist.org/observations/78583080), [3](https://www.inaturalist.org/observations/117027495)), CC BY 4.0
- **Shown photos** (Commons, iNaturalist): author, title, licence and page of each are in [open-photos.json](voykovsky/data/sources/open-photos.json)
- **Poly Haven, ambientCG, MakeHuman:** CC0, no credit required, named anyway
- **Rocketbox, three.js, wobble-fx:** MIT, texts in [licences.txt](voykovsky/public/licences.txt)
- **Fonts:** OFL 1.1, texts in [font-licences](voykovsky/public/data/font-licences)

### 📋 Conditions
- **BY:** credit the author, link the licence and say changes were made.
- **BY-SA:** a published model or texture made from these photos generally has to carry the same licence. Don't mix BY-SA and BY-NC-SA photos in one texture.
- **Canopy height:** don't pass on the raw raster while its licence is unclear.
- **ODbL:** credit OSM. A published derived database, such as enriched building data, is shared under ODbL.
- **Mapillary:** its [terms](https://www.mapillary.com/terms), section 11, ask for the logo and a link when we show its photos or use data that Mapillary itself extracted. We show no photo, but the camera positions we worked from are calculated by Mapillary (❔ whether that counts). The app has the link, not yet the logo. Never undo the blurring.
- **Photos are for looking only:** no photo pixels in textures or models.
- **People and licence plates:** a CC licence doesn't cover privacy, so blur or remove them.

💡 **Simplest licensing:** OSM or Thuringian data for geometry, CC0 textures, own photos for facades. We follow this, but looks at Mapillary, KartaView and Commons photos instead of own ones.
