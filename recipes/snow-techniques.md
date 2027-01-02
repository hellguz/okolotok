# ❄️ Recipe: snow techniques

**How it was made:** clean room. One agent read two projects and noted only ideas, a second one that never saw them checked the note, removed everything specific and rebuilt it on public sources. Inspiration: [severny-les "-34°"](https://github.com/imperatoranton/severny-les) by imperatoranton (all rights reserved) and winter-district-outing-2 by Ksantgames (no licence). **Builders open neither.**

Plan, nothing built or measured. Written 2026-12-28 for three.js 0.188, WebGPU, TSL. This file adds *how to* for the hard parts. Not repeated here:
- Snow types, weather model, sizes, flake table, stages: [winter-and-weather.md](winter-and-weather.md)
- Shared surface state, trail map channels, levels, budgets: [engine.md](engine.md)

| Mark | Meaning |
|---|---|
| ✅ | Read in the linked source, or in the installed three.js 0.188 |
| 🔎 | Only abstract or search result read |
| 📐 | Our estimate or reasoning |
| ❓ | Guess, tune by eye |

- **Cost** is always 📐, for a plain laptop at our inner resolution: low = under 0.3 ms, medium = 0.3-1 ms, high = more
- **Code** may be reused only where MIT is written. Papers and talks: take the method, write our own

## 🏆 Order by value

| # | Technique | Gain | Cost | Phone |
|---|---|---|---|---|
| 1 | [Ragged cover](#1-ragged-cover-instead-of-a-white-veil) | +++ | Low | Yes |
| 2 | [Thickness and clods](#2-thickness-and-clods-close-up) | +++ | Medium | Fewer clods |
| 3 | [One light answer for all snow](#3-one-light-answer-for-ground-flakes-and-air) | +++ night | Low | Yes |
| 4 | [Stable glints](#4-glints-that-survive-the-temporal-filter) | +++ | Low-medium | Near only |
| 5 | [Footprints with depth](#5-footprints-with-depth-that-fill-up-again) | +++ | Medium | Smaller map |
| 6 | [Snow on bare trees](#6-snow-on-bare-city-trees) | ++ | Low | Shader only |
| 7 | [Falling snow without simulation](#7-falling-snow-without-simulation) | ++ | Low | **Default there** |
| 8 | [Lamp haze](#8-lamp-haze) | ++ night | Medium | Sprite we have |
| 9 | [Blowing powder](#9-blowing-powder) | ++ windy | Low-medium | Off |

## 1. Ragged cover instead of a white veil
- **Why:** thin snow breaks into patches and grains; a see-through white layer looks like paint
- **How:** keep the cover function of the winter recipe, but make its edge narrow, about one pixel wide by screen derivatives. The pattern comes from the relief below plus noise
- **Different causes, different patterns:** `wet`, `ice`, `compression` and `dirt` each get their own scale and direction. If all share one noise, the ground looks like a single stain
- **Texture slots:** the ground has none left ([engine.md](engine.md)). Pack fine snow relief and grain into one small tiling texture used by all snow types; free the slot in package 3 first
- **Repetition:** hex-tiling only near and only on PC, [demo, MIT](https://github.com/mmikk/hextile-demo) ✅ (HLSL, to be rewritten)
- **Distance:** fade fine patterns before they reach pixel size and add the lost relief to roughness, or packed snow and ice flicker under lamps
- **Cost:** low. **WebGPU:** yes, inside the ground material, no second mesh

## 2. Thickness and clods close up
At 1.7 m a painted edge is recognised at once. Four layers, cheapest first:
1. **Contact:** darken the ground beside ridges, clods, posts and under cars, from the same data that places them. Removes the floating look
2. **Clods:** a few noisy lump shapes, instanced along the ridge lip, its cut side and ruts. Many small, few large; partly sunk; snow colour and dirt from the ground below, so no seam. Fade with `lodDither` (in 0.188 ✅) instead of popping
3. **Real edges:** wide tops get a mesh with rounded rim and slight overhang. Cover shapes with bridges and overhangs: [von Festenberg and Gumhold 2011](https://diglib.eg.org/items/0e424c9c-7dbe-4040-87df-6b53b53104c2) 🔎; [Fearing 2000](https://www.cs.ubc.ca/labs/imager/th/2000/Fearing2000/) 🔎. Run such methods once while building, not live
4. **Relief in the shader** between patch and distance, and as test for shovel cuts: [parallax occlusion in TSL, MIT](https://github.com/scottstts/Threejs-Awesome-Graphics-Agent-Skills/tree/HEAD/skills/threejs-parallax-occlusion-mapping) ✅ licence and description, not run by us. Few steps, PC and laptop only

- **Light through edges:** visible light reaches about 6 cm into fine snow and 12 cm into coarse snow ([Letcher et al., preprint](https://tc.copernicus.org/preprints/tc-2021-310/) ✅). So a thin rim may glow against a lamp, a thick ridge may not
- **Soft shade:** wrapped light for fresh snow, much less for packed snow, almost none for ice. Too much looks like plaster
- **Around trunks and posts:** wind clears a horseshoe-shaped hollow ([Arctic 46(4), 1993](https://pubs.aina.ucalgary.ca/arctic/Arctic46-4-316.pdf) ✅, seen at some tree-line stems). In a sheltered yard use a small collar instead 📐
- **Triangles:** spend them across ridges, not along them; check long thin triangles under low light
- **Cost:** medium, mostly clod triangles and shadows; limit shadows to the largest clods nearby. **WebGPU:** yes

## 3. One light answer for ground, flakes and air
- **Why:** at night snow convinces when flakes, haze and ground brighten at the same place in the same colour
- **How:** one shared TSL function reads our 4 m lamp grid. Ground asks per pixel, flakes once per flake in the vertex stage, haze once per sample. Skip lamps out of range before any costly step
- **Result:** light cones appear by themselves from the lit flakes; no cone meshes
- **Ice and packed snow:** the long bright streak towards a low lamp comes from roughness alone, driven by `ice` and `compression`
- **Bounce:** snow under lamps lights walls from below. We already have `bounce` and `lampBounce` in `config.ts` ✅: raise ground colour and strength with snow cover, no extra lights
- **One air:** ground, trees and sky fade with the same function, a little denser low down: [height fog, MIT](https://threejs.org/examples/webgpu_fog_height.html) ✅. Make its colour depend on direction, as city glow does. Density comes from the weather only
- **Lamp shadows:** nearest few lamps, drawn once and kept until something near them moves, like our cached sun squares. PC first. The walker's own shadow needs a separate small map
- **Exposure:** ours is worked out from known light, not measured from the picture, so white snow cannot pull it to grey ✅ (`eye-adaptation.ts`). Keep that; add the snow bounce and a darkest limit for unlit yards. A measured one ([histogram method](https://bruop.github.io/exposure/) ✅, no code licence) isn't needed
- **Banding:** dark skies need fine noise after tone mapping, at the very end
- **Cost:** low; lamp shadows cost a peak when added. **WebGPU:** yes

## 4. Glints that survive the temporal filter
**The problem, read in 0.188** ✅: TRAA and TAAU limit old colours to the range of neighbouring pixels and give very bright samples less weight. A one-pixel glint is therefore dimmed or flickers. TAAU has no mask input to protect it.

**Decision: draw glints after the upscaler and before bloom,** at output size, as light added on top.
1. Base: [Wang and Bowles 2016](https://diglib.eg.org/bitstream/handle/10.2312/sre20161209/049-054.pdf) ✅. Points are fixed in the world, their size follows distance, their shape is corrected for shallow views. Exactly our view along the ground
2. The pass needs position, normal and the snow state of the pixel. Read depth and normals; pack the fresh-snow share into a free channel of an existing output (the fourth one of the normals is taken ✅)
3. **Stable:** never use a random value per frame. A glint may change only when eye or lamp moves, and it fades over a small angle instead of switching
4. **Size:** at least 1-2 *output* pixels. Drawn before a half-size upscaler, the smallest point would already be 2 output pixels wide and blurred
5. **Edges:** depth is low-resolution and jittered. Remove the jitter when working out the position, and drop glints where neighbouring depths differ strongly
6. **Lamps:** sun plus the strongest one or two from the grid, times shadow. The paper ignores shadows; at night that would sparkle in the dark

- **If glints look too regular:** [Zirr and Kaplanyan 2016](https://research.nvidia.com/sites/default/files/pubs/2016-02_Real-time-Rendering-of/ZirrKaplanyan_MultiscaleI3D2016.pdf) ✅ is made for stable glints including snow, but costs 2.5-4 ms on a GTX 980 at 1080p. PC only. [Deliot and Belcour 2023](https://arxiv.org/abs/2306.05051) ✅ is faster than earlier exact methods
- **Second choice:** glints inside the material plus our own "trust the new picture" mask in the upscaler, as [FSR 2](https://github.com/GPUOpen-Effects/FidelityFX-FSR2) (MIT ✅) does for particles. Means maintaining our own TAAU copy
- **Phone:** if it uses spatial upscaling, glints can stay in the material, sun or one lamp, few metres
- **Cost:** low to medium. The paper measured 2.4 ms full screen at 720p on a PlayStation 3 and very little on a GTX 980 ✅. **WebGPU:** yes
- **Test:** stand still 5 s, then walk slowly past one lamp. Still: no flicker. Moving: points light up and go out softly

### Coloured sparks ✅ built (`src/rendering/snow-sparkle.ts`)
- **Physics:** white glints are mirror reflections; coloured ones are flat ice crystals acting as 60° prisms, like sun dogs ([Vollmer and Shaw 2013](https://www.montana.edu/jshaw/documents/Snow%20sparkles%20-%20VollmerShaw%20-%20Phys%20Ed%202013.pdf)). At eye height the rainbow of one crystal is wider than the pupil, so each crystal shows **one pure colour**, changes it within a few degrees of movement and goes out
- **Where and when:** strongest looking towards a low sun, 22-45° beside it ([photos](https://gurneyjourney.blogspot.com/2014/01/chromatic-snow-sparkles.html)); fresh dry snow in frost; also under street lamps. Melting ends it
- **Size and place:** one real pixel of the screen (a phone has about three per page pixel), with a small soft glow in its own colour (see below), on all snow in the open; fewer on pressed snow. More of them where the surface leans towards the mirrored sun, or they seem to float on top (user feedback)
- **Glow** (`src/rendering/create-photo-glow.ts`, `config.glow`): three.js bloom at half size with its own choice of what is bright: brightness after exposure, starting above white by day and lower at night, capped so that the sun does not veil the picture; stronger in rain, snowfall and mist. A spark is smaller than a pixel, so its true brightness is lost in the picture: the sparkle pass writes its share into alpha and the glow gives the brightness back. That way sparks glow and the white snow beside them does not. Sparks must differ in strength: when all glowed alike, the snow looked spotty at any `glints`. Now most are faint pinpricks and only the rarest reach full strength (the share falls with a power, see `snow-sparkle.ts`), and `glints` 300 gives those a small soft halo By day the glow is weaker and capped lower than at night: with one strength for both, the low autumn sun laid a milky veil over the theatre in Weimar
- **Look:** many small faint points, few large bright ones; white with some red, yellow, green, cyan and violet between
- **Trap:** a pure colour *added* to white snow is only paler white, and one that *replaces* it is a dark speck, because blue is dark to the eye. Replace the snow, but scale the colour until its luminance is about 1.6 times that of the snow

## 5. Footprints with depth that fill up again
- **Base:** [Batman: Arkham Origins](https://www.slideshare.net/colinbb/gdc2014-deformable-snow-rendering-in-batman-arkham-origins) ✅ presses, blurs, adds up and subtracts a little each update so snow fills in. It uses real displacement on PC and shader relief on consoles: our split between patch and phone
- **Shape:** press each step once, when the foot lands, with a sole outline turned to the walking direction. Part of the pressed volume becomes the rim, less in fluffy snow than in wet snow 📐
- **Depth has a floor:** a foot stops at the packed layer or the ground. On 3 cm of snow the paving shows through, on 30 cm it doesn't
- **Shadow inside the print:** our cached sun squares won't redraw for every step. Take a few height samples towards the sun or the strongest lamp in the snow shader instead 📐. Without it, prints look like stickers at night
- **Refill while snowing** 📐:
  1. Depth shrinks by the snow that has really fallen, so weather and tracks agree
  2. The rim softens first, the packed floor last; wind fills the side facing it faster
  3. `compression` stays below: new snow in an old print is bright, but the hollow remains visible for long
  4. Refill needs no speed: treat one tile of the map per frame in turn
- **Same idea with code:** [Snowflow, MIT](https://github.com/Noniv/snowflow_demo) ✅: wrapped map, loose rim slumps faster than the packed floor, wind fills in. Babylon and WGSL, so rewrite
- **Leaving the map:** tracks vanish when the 24 m window moves on. Keep a short list of the last few hundred steps and press them again on return
- **Old tracks from the first second:** paths to doors, stops and crossings, pre-pressed from map data and with different ages. More life than any simulation
- **WebGPU limit:** reading and writing the same four-channel storage texture needs the optional `texture-formats-tier2` ([spec](https://gpuweb.github.io/gpuweb/) ✅). Use two textures in turn, or a storage buffer
- **Cost:** medium; only touched tiles are computed

## 6. Snow on bare city trees
Neither project helps here: our trees are mostly leafless.
- **How much:** spruce crowns held 40-50 % of some mountain snowfalls, while more snow usually reached the ground under leafless beech ([Kantor et al. 2009](https://www.agriculturejournals.cz/publicFiles/121_2008-JFS.pdf) ✅). So bare trees get thin lines, never white crowns
- **Trunk and thick branches:** cover in the bark shader where it faces up, broken by the bark relief, plus one windward streak on trunks 📐
- **Medium branches near the walker:** a thin strip mesh on top, made by our tree generator from the branch path. Continuous over forks: [Reynolds 2015, thesis](https://ueaeprints.uea.ac.uk/id/eprint/53359/1/Daniel_Reynolds_3690326_-_PhD_Thesis_-_Real-Time_Rendering_and_Simulation_of_Trees_and_Snow_-_2015.pdf) ✅ shows that separate branch pieces leave gaps and that a picture from above misses thin parts. So **use branch data, not the height picture**
- **Fine twigs:** bake a second mask into the twig cards, "upper edge of the twig", for a few card tilts, and fade it by snow amount. A white line above a dark line is the whole effect
- **When it goes:** wind, sun and thaw remove it within hours to a day ❓; drop a few clumps with soft puffs near the walker
- **Thin things and the temporal filter:** hashed cut-out keeps thin twigs from vanishing, [Wyman and McGuire 2017](https://research.nvidia.com/publication/2017-02_hashed-alpha-testing) ✅; three.js has `alphaHash` built in ✅
- **Far trees:** picture cards with the snow already baked in. The [LOD example, MIT](https://threejs.org/examples/webgpu_lod_transition.html) ✅ has ready cards and a dithered change. Single cards work in any pipeline, **instanced** ones only with meshlets ✅
- **Cost:** low; twig overdraw exists already. **WebGPU:** yes

## 7. Falling snow without simulation
- **Idea:** a flake's place follows from its number, the time and the wind, wrapped around the walker in world space. No memory, no compute pass
- **Why:** natural phone level. PC keeps the compute version of the winter recipe, whose flakes can land
- **Shelter:** both read the height picture from above and hide flakes under roofs
- **Slow walker:** hardly any streaks, so flutter, tumbling and size mix matter more. Fade flakes out just before the eye
- **Wind:** add up the distance over time. Multiplying time by a changing wind makes all flakes jump
- **Filter:** give flakes motion vectors, or draw them after the upscaler with the glints 📐
- **Build from:** [instanced sprites](https://threejs.org/examples/webgpu_instance_sprites.html) and [compute snow](https://threejs.org/examples/webgpu_compute_particles_snow.html), MIT ✅
- **Cost:** low; overdraw of near flakes is the limit. **WebGPU:** yes

## 8. Lamp haze
- **Today:** a sprite per lamp, with a smallest size against flicker (`create-lamp-halos.ts`). Enough for far lamps and phones
- **Better for the nearest lamps:** add up light along the view ray, with samples placed densely near the lamp: [Kulla and Fajardo 2012](https://fpsunflower.github.io/ckulla/data/egsr_2012_volume_paper.pdf) ✅. Stop at the first surface; where a lamp has a shadow map, trunks and poles cut dark shafts
- **Alternative:** [volumetric lighting with TRAA, MIT](https://threejs.org/examples/webgpu_volume_lighting_traa.html) ✅
- **Only when the weather asks for it:** snowfall or frost haze. A clear night stays crisp
- **Cost:** medium at half size, PC and laptop. **WebGPU:** yes

## 9. Blowing powder
- **Idea:** treat drifting snow as a thin, low-resolution density field over the ground, moved by wind and lit by function 3, instead of thousands of particles. Same principle as [volumetric fog, Wronski 2014](https://bartwronski.com/wp-content/uploads/2014/08/bwronski_volumetric_fog_siggraph2014.pdf) ✅ (about 1.1 ms on its console)
- **Start simple:** moving noise in the ground shader, stretched along the wind, only with dry loose snow and enough wind, less in the lee of buildings. Build a real field only if that isn't convincing
- **At eye height 1.7 m** a flat layer may look like a moving texture ❓: add a few real grains near the feet and soft sprites at ridge tops
- **Cost:** low for noise, medium for a field. **WebGPU:** yes

## 🚫 Avoid
- A second snow mesh over the whole ground: overdraw and gaps
- Glints with a fixed brightness: they read as white noise, not as crystals
- Extra lights to fake bounce: the lamp grid is full enough
- Powder, flakes or glints in mirror pictures
- Updating exposure, lamp choice and map refill all in the same frame

## ❓ Not proven yet
- Glints after the upscaler: does low-resolution depth leave visible edges?
- Cost of clods with shadows on one avenue view
- Whether shader relief is needed at all beside the dense patch
- Refill speed, collar size and unloading of branches: tune against our winter photos
