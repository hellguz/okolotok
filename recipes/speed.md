# 🚀 Recipe: speed

Second version, 2026-12-28, against `voykovsky` (three.js 0.188, WebGPU). Adds to [engine.md](engine.md).

⚠️ **Changed since the first version**
- The lit leaf draw **keeps** its `alphaTest`. The first version said to set it to 0; that gives speckled crowns.
- Expected gain of "depth first" lowered from 5-10 ms to 2-6 ms.
- The ground was the dearest group in view 1. It now reads only the layers that show (2a, measured).
- engine.md correction: the meshlet pipeline does support three's default shadow passes ✅. Our own cached shadow node is untested with it.

| Mark | Meaning |
|---|---|
| ✅ | Read in the linked source or in our code |
| 🔎 | Only seen in a search result |
| 📐 | Our estimate |

Measured in our scene so far: 1 (does not pay) and 2a (pays). All other gains are estimates.

## 🔬 Where the time goes

Our logs in `voykovsky/.work/engine/results`, slow chip, same content, only the drawing size changes ✅:

| Inner width | Main pass, views 1 / 3 |
|---|---|
| 1152 (0.72) | 27.8 / 24.9 ms |
| 800 (0.5) | 15.5 / 14.2 ms |

- Straight-line fit through two sizes 📐: about **4 ms fixed**, **21-24 ms grows with pixels** (about 83 %).
- 36-49 ms pass between frames, while the measured passes sum to 17-29 ms ✅.
- Split by group ✅ (engine agent, `.work/engine/costs.md`, view 1, 26 ms per frame; under 1 ms is noise):

| Group | Hidden, it saves |
|---|---|
| **Ground** | **8.5 ms**, 6.7 of it the surface pattern |
| Leaves | 3.9 ms (12.6 in the park, view 3) |
| Walls, roofs, glass | 1.4-1.7 ms each |
| Kerbs and street things | 0.6 ms |

## 🏆 Do these, in this order

| # | Was | What | Gain on the slow chip | Risk | Effort |
|---|---|---|---|---|---|
| – | 1 | ~~Shade each leaf pixel once: depth first, colour second~~ | ❌ Measured, does not pay here | – | – |
| **2a** | 4 | **Ground reads only what shows** | **2-5 ms GPU, measured** | Low | Built |
| 2b, c | 4 | Cheaper pixels: far leaves, buffers | not known | Low to medium | 1-2 days |
| 3 | 2 | Do not draw what houses hide | 2-6 ms GPU, 2-4 ms CPU 📐 | Medium | 3-5 days |
| 4 | 3 | Find and cut the time between passes | up to 10-15 ms per frame 📐, cause unknown | Low | 0.5 day to find |
| 5 | 5 | Far trees as baked cards | 1-4 ms GPU 📐 | Medium | 3-4 days |

Gains overlap; do not add them up. 4 needs only a recording, so it can run beside 1.

### 1. Depth first, colour second

> ❌ **Tried and dropped, 2026-12-28.** Built for all leaf levels with the cut-out kept in the lit draw, and measured on the Intel chip (laptop level, 1600x900 drawn at 0.72, midday, each number is the median of one run, two runs):
>
> | View | Now | Houses first, tree batches near to far | Depth first | Leaves hidden |
> |---|---|---|---|---|
> | 1 avenue, GPU ms | 17.1, 17.0 | 17.8, 18.8 | 16.5, 16.4 | 14.8, 15.1 |
> | 3 park, GPU ms | 17.4, 18.0 | 19.4, 17.1 | 16.4, 17.4 | 11.7, 11.5 |
> | 1 avenue, wall ms (page waits for the chip) | 38.1, 37.3 | – | 38.4, 39.4 | 29.9 |
> | 3 park, wall ms (page waits for the chip) | 35.4, 38.6 | – | 39.6, 40.6 | 23-24 |
>
> - Depth first saves 0.6-0.9 ms of chip time but adds 90-136 draw calls and 1-3 ms of processor time, so the frame gets no shorter.
> - Why: only about 2 layers of leaves are lit per pixel. Cards lie 27-32 deep, but about 4 of 5 of their pixels are empty.
> - Not measured: views 2 and 4-6. The slowest 1 % was too noisy to compare.
> - Better: tighter cut-outs, fewer draw calls, cheaper light. The text below is kept for reference.

**Why here** ✅: leaves use `discard` and a physical material; tree batches of one level draw in creation order, not near to far; nothing lays down depth first.

**Build**
1. Try first, 1 hour: houses before leaves, tree batches near to far by `renderOrder`.
2. Per near and middle leaf mesh, add a depth twin: `colorWrite=false`, `fog=false`, only the cut-out, `renderOrder=-1`.
3. Lit mesh: `depthWrite=false`, `depthFunc=EqualDepth` or `LessEqualDepth`, **`alphaTest` stays**.
4. Both: same `positionNode`, `side`, cut-out and `mipBias`, plus `material.contextNode = context({ invariant: true })` with `import { context } from 'three/tsl'` ✅.
5. Copy the pattern from `createAlphaDepthMaterial` and `depthPrepass` in `MeshletDrawingPipeline.js` (MIT) ✅.

| Evidence | Result |
|---|---|
| [threejs-nanites #57](https://github.com/VictorZakharov/threejs-nanites/pull/57) (MIT), RTX 4070 Ti ✅ | 0.5-2.0 ms saved in dense leaves; **0.1-0.74 ms lost** in sparse views |
| Same source ✅ | Switches on above 1.35 leaf triangles per pixel, off below 1.2 |
| Same source ✅ | Equal test without `alphaTest` gave scattered wrong pixels; a cloned material that lost `alphaTest` gave a false gain |
| [MJP on early Z](https://therealmjp.github.io/posts/to-earlyz-or-not-to-earlyz/), RX 7900 XT ✅ | `discard` with depth writes weakens early rejection; with depth writes off it works again |

**Limits**: leaves go through the vertex stage twice. Our scene has about 4 triangles per pixel over everything 📐; the leaf share is unknown. Switch it by view or level. Off on phones: Arm advises against it 🔎.

### 2. Cheaper pixels

**a) Ground: read only what shows.** ✅ Built and measured, 2026-12-28.

Newest state of the scene, both builds in turns A B B A, mean of two turns. Intel chip, 1707x945 at 1.5, drawn at 0.72, run alone. Median / slowest 1 %, ms:

| View | GPU before | GPU after | Frame gap before | Frame gap after |
|---|---|---|---|---|
| 1 avenue | 23.4 / 27.0 | 21.6 / 30.1 | 29.3 / 33.8 | 27.5 / 41.1 |
| 3 park | 26.9 / 34.9 | 24.0 / 28.2 | 32.7 / 36.4 | 29.0 / 32.0 |
| Asphalt | 24.9 / 28.5 | 19.5 / 21.5 | 30.8 / 36.5 | 24.9 / 28.0 |
| Lawn | 26.3 / 30.0 | 22.2 / 24.9 | 31.2 / 36.8 | 26.7 / 29.4 |

Avenue: the slowest 1 % got no better; single long frames in both turns after the change, cause not known.

First measurement, on an older state of the scene, with larger gains:

| View | GPU before | GPU after | Frame gap before | Frame gap after |
|---|---|---|---|---|
| 1 avenue | 26.9 / 30.9 | 20.0 / 20.6 | 28.7 / 30.7 | 24.3 / 27.4 |
| 3 park | 27.6 / 32.7 | 19.8 / 23.9 | 30.0 / 32.7 | 25.0 / 28.0 |
| Asphalt | 24.4 / 26.0 | 16.4 / 17.6 | 28.7 / 32.0 | 21.3 / 23.6 |
| Lawn | 27.0 / 28.9 | 18.4 / 20.9 | 29.4 / 32.7 | 23.5 / 26.0 |
| Paving | 29.0 / 35.0 | 24.0 / 29.5 | 33.1 / 36.2 | 26.8 / 29.4 |
| Tram slabs | 28.8 / 31.7 | 21.6 / 25.1 | 32.2 / 34.7 | 24.4 / 26.6 |
| Platform | 21.8 / 25.3 | 15.4 / 17.1 | 25.1 / 27.3 | 19.9 / 22.2 |
| Boulevard | 30.1 / 34.3 | 26.8 / 31.3 | 34.9 / 37.8 | 28.8 / 31.2 |
| Courtyard | 23.8 / 25.2 | 18.2 / 21.4 | 29.8 / 32.5 | 23.5 / 25.6 |

- This is the calmer of two rounds. In the other, other programs ran too: 7 views gained as well, avenue and platform came out 1-3 ms slower.
- How: `whereSeen(share, build)` in `src/materials/where-seen.ts` puts each layer behind an `If` on its share. Also for the second, turned scan.
- **No explicit slopes needed.** The condition is shared by the 2x2 block of pixels that the chip draws together (`dpdxFine`, `dpdyFine`), so ordinary `.bias()` reads and `fwidth` inside the branch still work. That avoids Intel's slow `.grad()` reads.
- Limit: WGSL calls slopes inside such a branch undefined. It worked on our Nvidia and Intel chips under Windows; phones and Macs are not tested.
- Trap: a value used in two layers must be `.toVar()` before the first branch.
- Off switch: `picture.skipsHidden` in `config.ts`.
- Outside evidence ✅: [ThreeNative #993](https://github.com/ThreeNativeHQ/threenative-engine/pull/993) (MIT), Intel Iris Xe laptop: 75.2→52.4 ms per frame, with lighter plants and bark as well.
- Next: replace noise calls by one small tiling noise texture.
- **Mixing lawn and soil by height** (stones and blades decide the border; height in the alpha of the relief scan, no extra read): costs 0.1 ms in view 3 (park), 0-0.4 ms looking down at lawn and 0.7-1.0 ms at a soil patch, medians of 3-4 turns that differ by up to 4 ms themselves. The estimate was 0.1-0.2 ms.
- ❌ **Bark: birch pattern (3 noises) only for birches**, a branch on a uniform. Does not pay on Intel, medians of 4 turns: lawn 19.9→21.0, boulevard 23.2→25.1, park 21.8→21.6 ms. Dropped.

**b) Middle and far leaves.** Standard instead of physical shading, one shadow map instead of a blend of two. Compare pictures against the sun, where leaves glow.

**c) Smaller buffers.** Three RGBA16F targets, 24 bytes per pixel ✅.

| Target | Change | Watch |
|---|---|---|
| Velocity | `RGFormat` + `HalfFloatType`, saves 4 bytes | The upscaler needs x and y only; check |
| Normal | `UnsignedByteType`, saves 4 bytes | Write `packNormalToRGB`, decode before `ao()`; alpha carries the sun share and must stay |
| Colour | Leave | `rg11b10ufloat` is optional and has no alpha |

Set type and format on `scenePass.getTexture(name)` before the first render ✅. Untested by us. Intel advises fewer channels and less precision ✅ ([Arc guide](https://www.intel.com/content/www/us/en/developer/articles/guide/arc-a-series-gaming-api-developer-optimization.html)).

### 3. Do not draw what houses hide

**Why here** ✅: trees, cars and houses are culled by the view cone only. The city is fixed and the walk area is bounded.

**Build**
1. Split the walk area into cells. For each, store which house chunks, tree groups and cars can be seen from several eye heights. At run time look up the cell and its neighbours.
2. Let only houses hide things, never leaves.
3. First split meshes that span the whole map (stone, plinth, mosaic, sign), or they are never hidden.
4. Hidden things may still throw visible shadows: keep them in the shadow maps.

**Who does it**: [Unreal's precomputed visibility](https://dev.epicgames.com/documentation/en-us/unreal-engine/precomputed-visibility-volumes-in-unreal-engine) ✅, for small to medium, mostly static worlds with limited movement. Costs memory and baking time; no help when flying.

**Live alternative**: `MeshletDrawingPipeline` tests against last frame's depth. Our leaves read a custom attribute (`place`) in `positionNode`, so it cannot bound them and **does not cull them** ✅. [ProcThreeTree #10](https://github.com/SamG-Coder/ProcThreeTree/pull/10) (licence not stated, idea only) shows the way out ✅: wind may read only `positionLocal`, `attribute('position')` and `normalLocal`. 2,000 trees: 67→23 ms GPU on Metal.

### 4. Time between passes

- Record a Chrome trace and look at the page, the GPU process and the wait for the screen. If the wait dominates, 1-3 are the cure.
- three submits once per render or compute pass ✅. Suspects 📐: command checking, bind groups, buffer uploads.
- If drawing commands are the cause: static `BundleGroup` for houses and ground. [#28347](https://github.com/mrdoob/three.js/pull/28347) ✅: 8,000 meshes 23.7→15.9 ms (device not stated, 2024). It saves JavaScript and checking, not draws.
- Limit ✅: objects in a recorded bundle are no longer culled one by one. Use one bundle per map chunk, together with 3.
- GPU memory of 1.7-1.8 GB ✅ is a further suspect on shared memory 📐.

### 5. Far trees as baked cards

- `ImpostorAtlas` and `Impostor`, r188, [#35803](https://github.com/mrdoob/three.js/pull/35803), MIT ✅. Colour and normal are baked, light stays live. 8 directions × 3 heights.
- Limit ✅: `Impostor` is one mesh per tree; instanced ones exist only in the meshlet pipeline. For us: own instanced card that calls `atlas.sample('albedo')`.
- Start at 60-90 m 📐, blend by dither, few atlases per species. Others start at 100 m 🔎 ([octahedral impostors](https://discourse.threejs.org/t/a-forest-of-octahedral-impostors/85735)).
- Mostly cuts triangles, and those are the small part here, so it comes last.

## 🎮 How big engines do it

| Engine | What they do | For us |
|---|---|---|
| [Unreal, Nanite foliage](https://dev.epicgames.com/documentation/en-us/unreal-engine/nanite-foliage) ✅ | Real leaf geometry, because cut-out cards cost too much overdraw; far trees become voxels; sway stops when small on screen | Stop sway far away, also in shadow maps |
| [Decima, Horizon Zero Dawn](https://www.slideshare.net/guerrillagames/decima-engine-visibility-in-horizon-zero-dawn) ✅ | **No** baked visibility: last frame's depth, moved to the new view; 1-2 ms | Same idea as three's meshlet pipeline |
| [Decima, Forbidden West](https://www.guerrilla-games.com/read/adventures-with-deferred-texturing-in-horizon-forbidden-west) ✅ | Foliage first writes only "which triangle", then shades each pixel once | Item 1 is the simple version |
| [id Tech, Doom: The Dark Ages](https://developer.microsoft.com/en-us/games/articles/2026/04/variable-rate-compute-shaders-doom-the-dark-ages/) ✅ | Shades calm areas at lower rate in compute, 1-2 ms saved | Needs another renderer |
| Anvil, Assassin's Creed Unity 🔎 ([secondary source](https://app.cinevva.com/blog/2026-05-11-foliage-overdraw)) | GPU culling of small clusters: 20-40 % of triangles, 30-80 % in shadows | Later |
| Frostbite, RAGE, CryEngine, SpeedTree | No source opened for this file | - |

## 🚫 Avoid for now

| What | Why |
|---|---|
| Whole scene on meshlets | [#35191](https://github.com/mrdoob/three.js/pull/35191) ✅: little gain where pixels are the limit or levels and culling exist. Our leaves would not be culled. Buffers in its impostor example: 629 MB after [#36002](https://github.com/mrdoob/three.js/pull/36002) ✅ |
| `BatchedMesh` to save draws | 1,001 calls for 1,000 plants on WebGPU, 1 on WebGL ✅ ([benchmark](https://discourse.threejs.org/t/three-js-plant-instancing-benchmark-240-desktop-samples-csv-json-and-a-standalone-harness/95719.md)) |
| Tighter leaf cut-outs | Measured on Intel: no gain ✅ |
| Cheaper light on leaves | Measured on Intel: all of it is only about 1 ms; hiding the leaves saves 12 ms a frame. Fewer draws and cards instead ✅ |
| Multi-draw indirect | Only experimental in Chrome ✅ ([news](https://developer.chrome.com/docs/web-platform/webgpu/news)) |
| Variable rate shading | Not in WebGPU; still a proposal ✅ ([#450](https://github.com/gpuweb/gpuweb/issues/450)) |
| Mesh shaders | Not in WebGPU 🔎 ([#3015](https://github.com/gpuweb/gpuweb/issues/3015)) |
| Own visibility buffer, voxels, software drawing | Months of work; a second material system 📐 |
| Asking for the fast graphics chip | Chrome on Windows ignores `powerPreference` (crbug 369219127) |

## 📏 Where the time went (Intel graphics, measured)

- 🔺 Triangles cost the most, draw calls almost nothing: 3.1 M triangles 8.5 ms, 4.3 M 14.8 ms; the same draws with one triangle each 0.5 ms.
- 🏢 Facades (frames, walls, glass) take 5 to 7 ms, more than leaves in most views: give them distance levels too.
- 📤 A value that is the same for the whole picture must be stored once, not per object: 903 tiny uploads per frame cost 2.2 ms.
- ⏭️ Skip a frame while two wait for the graphics chip: same speed, evener, delay 90 to 38 ms. One submit per frame made the slowest frames worse.
- 🧪 Measure alone: two runs differed by up to 7 ms, probably because a map bake ran at the same time.

### Version 32, 2026-12-29: one page open, full sharpness

| Graphics time per frame | Usual | Without trees | Without ground |
|---|---|---|---|
| Summer avenue / asphalt | 10.7 / 10.0 ms | 10.3 / 9.7 | 8.8 / 7.7 |
| Summer park / lawn | 14.8 / 14.5 ms | 8.5 / 9.5 | 13.9 / 12.9 |
| Winter park / lawn | 16.5 / 15.5 ms | 8.1 / 9.6 | 16.2 / 14.5 |

- **Trees are the dearest part** in parks and yards; shadows, sky and houses cost little.
- ⚠️ **How to measure:** one page at a time. With two pages open every frame takes 6-8 ms longer, and the page opened second is 0.9-1.5 ms slower than the first even with the same build. Compare two builds in both opening orders and take the mean.
- Did not pay: wall noise read from a small picture (0.0 ms).

## 👀 Who to learn from

| Who | What | Learn |
|---|---|---|
| Sunag, three.js ✅ | Meshlet pipeline [#35191](https://github.com/mrdoob/three.js/pull/35191), impostors | Honest about when it does not help |
| Victor Zakharov ✅ | [threejs-nanites](https://github.com/VictorZakharov/threejs-nanites) (MIT): canopy 7.0, ground 3.5 ms at 1080p, RTX 4070 Ti | Measure per layer; switch features by counter |
| ThreeNative ✅ | [#993](https://github.com/ThreeNativeHQ/threenative-engine/pull/993) (MIT) | The closest hardware to ours |
| Usnul (Alex Goldring) ✅ | [Shade](https://discourse.threejs.org/t/shade-webgpu-graphics/66969/167.md), licence not stated | Meshlets pay through culling on the GPU |
| Alicia Lu ✅ | [Forest budget](https://digitalgarden.si/blog/threejs-forest-performance-budget/): 5,000 card trees, 9 calls, RTX 5070 Ti | Budgets per layer |
| Muhammad_Bilal ✅ | [Forest](https://discourse.threejs.org/t/forest-environment-built-with-three-js-and-webgpu/96126): 500 trees, 30-35 fps on a base M1 at 1080p | Leaves are hard for everyone |
| Bruno Simon ✅ | [folio-2025](https://github.com/brunosimon/folio-2025) (MIT), readme only | Compressed textures, staged loop |

**X posts, search snippets only, no post was opened** 🔎

| Who | Claim |
|---|---|
| [Sara Chen](https://x.com/sara_kumodeck/status/2117062532439671028) | 2 billion triangles at 60 fps with meshlets |
| [herbst](https://x.com/hybridherbst/status/2057976264363843603) | 100 million triangles, GLB to meshlets |
| [Anderson Mancini](https://x.com/Andersonmancini/status/2000589287515959496) | Built-in occlusion queries instead of raycasts |
| [three.js](https://x.com/threejs/status/2027477308232339614) | Real-time ray tracing in TSL |
| [Andrew's Lab](https://x.com/andrewslabmd/status/2046664491870376162) | Ambient occlusion for WebGPU |

## ❓ Not verified

- Every gain marked 📐.
- 2a on phones, Macs and AMD chips.
- What fills the time between passes.
- Smaller buffers together with our upscaler and ambient shadow pass.
- That Forbidden West's method did not carry over well to PC 🔎.

## Trees on the built-in Intel graphics (version 33, full sharpness, standing still)

Park and lawn, graphics ms per frame. Three runs of each variant, taken in turns with the unchanged build (`measure-trees2.mjs`):

| | unchanged | cheaper light on leaves, twigs and bark | the same, twig light per corner |
|---|---|---|---|
| summer park | 14.7 | 14.2 | 14.2 |
| summer lawn | 14.6 | 14.1 | 14.2 |
| winter park | 16.1 | 16.1 | 15.1 |
| winter lawn | 15.4 | 15.1 | 15.2 |

- Summer gains about 0.5 ms, seen in every run. Winter runs of one build differ by up to 3 ms, so a winter gain is not proven.
- From a single run each, so only a hint: fewer triangles gained nothing (5.4 to 3.0 million in the summer park), an extra level of detail neither. Drawing leaves without their depth pass was 3 to 4 ms slower.
- Trees in flat colours still cost most of their time. What is dear is the area that leaves and twigs cover, not their light. The next step has to cover less, for example pictures of whole trees far away.
- `renderer.info` leaves out indirect draws: its triangle count misses all shared trees.
- Pictures of whole trees from 85 m on (`config.farTrees`, 8 sides per tree, lit live, about 56 MB): about 1 ms or 6 % less in summer, nothing in the snowy park, 0.7 ms more in the snowy tram street. So they are used only on laptops and only for trees with leaves and without snow.
- A device that cannot be reached by scripts measures itself: `?phone&measure` or Advanced, "Measure speed" (`src/measure/`). Each step runs between two untouched pictures, so heat cancels out; the table is sent to `serve-phone.mjs`.
- One run per variant is not enough: the first pages of a run were 4 ms slower than the same build later.
