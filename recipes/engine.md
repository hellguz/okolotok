# ⚙️ Recipe: engine

How to get the most realism and the most speed on a strong PC, a plain laptop and a phone. Plan, not built yet. Written 2026-12-28 against `voykovsky` (three.js 0.188, WebGPU, TSL). Snow, wetness and weather are in [winter-and-weather.md](winter-and-weather.md); this file says how they plug in.

| Mark | Meaning |
|---|---|
| ✅ | Read in the linked source or in our code. Times are measured **by the named author on their scene**, not by us |
| 🔎 | Only seen in a search result |
| 📐 | Our estimate |

**Nothing in the design below has been measured in our scene yet.** That is why work package 1 is measuring.

## 🎯 Goal

- Look like a photo of the real street: light first, then surfaces, then reflections
- 60 fps on a strong PC, 60 on a plain laptop, steady 30 on a phone (40+ on a good one) 📐 targets
- One scene and one set of materials; devices differ by settings, not by separate code
- Known today: a phone gives 25-48 fps at 0.7 sharpness, limited mainly by shading pixels; one street view on a computer has about 7.6 M triangles

**In one line:** draw fewer pixels and make each one cheaper, spend the saved time on bounced light and wet reflections.

## 🏆 What the best do

Pictures: `voykovsky/pictures/reference/engine/` (start with `contact-sheet.jpg`; origin in `sources.json`; look only).

| Project | What the picture shows | How it works | Take | Licence | Runs with 0.188 WebGPU |
|---|---|---|---|---|---|
| 🌧️ [Threejs-Punk](https://github.com/ektogamat/threejs-conference), Anderson Mancini and Sunag, 2026 ✅ | Very convincing wet alley, neon in the asphalt | Tried screen-space reflections, **removed them** as too expensive and unstable. Half-size planar mirror, ripples, rain that stops at roofs by a 512² height map | Mirror with frame skip, rain height map, ideas for car drops | MIT ✅ | Yes |
| 🪞 [three-advanced-techniques](https://github.com/marcofugaro/three-advanced-techniques), Marco Fugaro, Nov-Dec 2026 ✅ | Dusk street, hotel sign mirrored only in puddles. **Closest to our goal** | Screen-space reflections by [Newton's method](https://jcgt.org/published/0015/01/03/paper.pdf) at half size, starting from last frame's hit; streaks for wet road; own temporal upscaler | Reflections and upscaler candidates | MIT ✅ | Yes; no times found |
| 🏙️ [three.js meshlets](https://github.com/mrdoob/three.js/pull/35191), Sunag, 2026-10-29 ✅ | Believable city street with haze; thousands of trees | GPU splits meshes into groups of 64 triangles, drops hidden and tiny ones, picks detail itself | PC and laptop geometry path | MIT ✅ | Built in, experimental |
| 💡 [three.js probe baker](https://github.com/mrdoob/three.js/pull/35810), mrdoob, 2026-12-11 ✅ | Warm light bounced between towers | Turns the scene into 2 m blocks, traces light into a grid of probes on the GPU | Bounced light for our fixed city | MIT ✅ | Built in |
| ⛅ [AllWeatherJS](https://github.com/maxliebscher/AllWeatherJS), Max Liebscher, 2026-12 ✅ | Excellent skies, snow valley, rain | One simulation moves clouds, rain, trees; each surface wets and dries at its own rate | Shape of one weather state | MIT ✅ | States three 0.185.1 to below 0.189 |
| ❄️ [Snowflow](https://github.com/Noniv/snowflow_demo), Maksymilian Dendura, 2026 ✅ | No picture could be opened, so **look not judged** | Trail map keeps depth, pushed-up snow, compression and ice; wraps around the walker | Trail map layout | MIT ✅ | No, Babylon: rewrite the idea |
| 🌱 [False Earth](https://tympanus.net/codrops/2026/04/21/false-earth-from-webgl-limits-to-a-webgpu-driven-world), Ming Jyun Hung, 2026-04-21 ✅ | Stylised glowing field | GPU picks visible blades and one of 3 detail levels before drawing | Our grass | MIT ✅ | Same method; check version |
| 🌲 [Forest](https://discourse.threejs.org/t/forest-environment-built-with-three-js-and-webgpu/96126), Muhammad_Bilal, 2026-10-30 ✅ | Beautiful low sun on a path (video thumbnail) | About 500 trees with meshlets | Proof that a phone can do it | None found: look only | r187 |

Also read or seen:
- [Ubisoft Anvil](https://news.ubisoft.com/en-us/article/6u0kflsdY20YlnZks7rUeG/inside-anvil-the-technology-powering-assassins-creed-shadows) ✅: one weather system drives clouds, rain, wind, wetness and puddle drying. Bounced light baked for key hours 🔎
- [WishGI](https://arxiv.org/html/2506.01288v1) ✅: 8 baked times of day, about 4 MB in all, blended at run time. Proof that baked light and changing time go together on phones
- [folio-2025](https://github.com/brunosimon/folio-2025), Bruno Simon, MIT ✅: compressed-texture pipeline and seasons; stylised look
- [Slavic Winter Simulator](https://store.steampowered.com/app/1519150/), 2025 ✅ screenshots: Russian yard at night. Snow takes the lamp's colour and lies thick; too dark to be a model. All rights reserved
- [rain-soaked-tokyo](https://github.com/Foxybotyy/rain-soaked-tokyo) and [rainy-night-webgpu](https://github.com/yisky/rainy-night-webgpu), 2026 ✅: both also use **planar** mirrors. No licence file: do not open the source

### ⏱️ Times others measured

| What | Result | Device, by whom |
|---|---|---|
| Meshlets, many copies | 230 → 3.0 ms | RTX 4070, 1080p, Sunag ✅ |
| Meshlets, city | GPU 5.3 → 2.4 ms, CPU 5.2 → 1.5 ms | same ✅ |
| Meshlets, Sponza | GPU 0.60 → 0.73 ms (**slower**), CPU 3.2 → 1.0 ms | same ✅ |
| Meshlet trees and flat far trees | **629 MB** of GPU buffers | [example](https://github.com/mrdoob/three.js/pull/35803) ✅ |
| Probe baker, city, 23,328 probes | First bake 497 ms, again after sun move 202 ms, 7.3 MB | Apple Metal 3, 720p, mrdoob ✅ |
| Temporal upscaling (TAAU) at half scale | 0.99 ms | Apple M3, 720p, [bhouston](https://github.com/mrdoob/three.js/pull/36001) ✅ |
| Whole frame with half-size stochastic reflections | about 4.4 ms (226 fps) | 1080p, [bhouston](https://github.com/mrdoob/three.js/pull/35228) ✅ |
| FSR 1 upscale and sharpen | 6.3 ms, 2.7 after tuning | iPhone 12, [atyuwen](https://atyuwen.github.io/posts/optimizing-fsr) ✅ |
| Forest above | 30-35 fps / 40-50 fps | Base M1 at 1080p / iPhone 16 Pro, its author ✅ |
| Drawing pass with baked light | 5.0-6.8 ms | Galaxy S21, WishGI ✅ |

**No trustworthy phone comparison of screen-space, planar and probe reflections was found.** We must measure it.

## 📍 Where our code stands

All read in `voykovsky/src` ✅; the cost column is 📐.

| Part | Files | Now | Gap |
|---|---|---|---|
| ✅ Sun shadows | `rendering/cached-shadow-node.ts`, `create-shadow-filter.ts` | Three cached squares, at most one redrawn per frame | None, **keep** |
| ✅ Lamps | `rendering/street-lamps-node.ts` | 4 m grid, up to 4 lamps per cell | None, **keep**; no need for clustered lights |
| ✅ Loading | `careful-loader.ts` | Stepwise on phone, survives device loss | Keep |
| 🔴 Ground | `materials/create-ground-material.ts` | All layers and many noises computed for every pixel; all 16 texture slots used; phone runs the same shader | Likely the largest phone cost |
| 🔴 Walls | `create-wall-material.ts`, `create-wear.ts` | 4-5 noises per pixel | Second likely cost; fine relief shimmers |
| 🔴 Sharpness | `rendering/adaptive-picture.ts`, `create-pipeline.ts` | Phone only; watches fps, only goes down; plain TRAA | No upscaler, never recovers |
| 🔴 Textures | `load-ground-arrays.ts`, `load-textures.ts` | JPG unpacked to full size in GPU memory | 4× or more too much memory |
| 🟠 Reflections | `lighting.ts`, `create-window-glass-material.ts`, `create-car-materials.ts` | Sky and flat ground; panes also show guessed sunlit houses across the street (`mirror-houses.ts`, no extra pass); opposite trees are invented noise | No real houses in glass, none in cars or puddles |
| 🟠 Bounced light | `create-ambient-light.ts`, `surroundings.ts` | 4 m grid of sky visibility | No colour from nearby walls |
| 🟠 Geometry | `trees/forest.ts`, `world/create-buildings.ts` | Culling by view only, on the CPU | Things behind houses are still drawn |
| 🟠 Grass | `world/create-grass.ts` | 86,000 tufts processed each frame, seen or not | GPU culling |
| 🟠 Warm-up | `main.ts` | PC draws six views; phone does nothing | `compileAsync` |
| 🟠 Tiers | `config.ts`, `apply-phone-settings.ts` | PC and phone | No laptop level |

## 🧭 Chosen design

| Topic | Recommendation |
|---|---|
| 🔍 Sharpness | **Temporal upscaling** (`TAAUNode`, `setResolutionScale`) in place of TRAA, steered by GPU time, down **and up**. Compare with Fugaro's `taau` once |
| 🎨 Pixel cost | **Branch by surface kind and bake noise into small textures.** Phone gets fewer layers from the same factory |
| 🗜️ Textures | **KTX2 array textures** through `KTX2Loader`; sizes must be a multiple of 4 |
| 🧱 Material realism | **Roughness from lost normal detail** (specular anti-aliasing), detail normals near, dirt and wear by place. Hex-tiling (3 samples per texture) only on PC and only where repetition shows |
| 💡 Bounced light | **`LightProbeGrid` with the voxel baker**, fed with simple coloured boxes for houses and ground. Bake key hours and blend, or bake again when the sun moves. Keep the 4 m grid as fallback |
| 🪞 Reflections | **A chain, first valid answer wins:** screen-space (wet ground, glass, cars; PC and laptop) → nearest box-corrected probe that contains the houses (all devices) → sky |
| 🌃 Wet night | **Half-size planar mirror** as the challenger to screen-space: near-flat road only, few layers, every second frame. Choose by measurement |
| 🏙️ Houses, cars, trunks | **Meshlet pipeline on PC and laptop**, with occlusion culling. Phone keeps today's path until a memory test passes |
| 🌳 Far trees | **Flat pictures (impostors)** beyond the middle distance; needs the meshlet pipeline |
| 🌱 Grass | **GPU culling and indirect draw**, 3 detail levels |
| ☀️ Shadows | **Keep the cached squares.** Add short contact shadows on PC only if photos show the need |
| 🌧️ Weather | **One shared surface state**, below |
| 🚀 Start | **`renderer.compileAsync` on every device**, spread over the loading steps |
| 📵 No WebGPU | **Honest message plus a still picture.** The WebGL 2 fallback cannot run our storage and compute parts |

### Details that matter
- **Upscaler and age of phone:** Arm advises temporal upscaling for phones from late 2022, simple spatial upscaling for older ones ([talk](https://vulkan.org/user/pages/09.events/vulkanised-2025/T24-Sergio-Alapont-Arm-ArmASR.pdf) ✅). Offer both
- **TAAU cannot be combined with MSAA** ✅. Leaves, grass and snowflakes need right motion vectors or they smear
- **Specular anti-aliasing:** no ready TSL part found. Bake lost normal detail into the smaller roughness mips; it then costs no extra sample 📐. A forum user saw no effect from the version based on screen derivatives 🔎. Paper: [Tokuyoshi and Kaplanyan 2021](https://www.jcgt.org/published/0010/02/02/) 🔎
- **Hex-tiling:** [Mikkelsen 2022](https://jcgt.org/published/0011/03/05/), [MIT sample](https://github.com/mmikk/hextile-demo) ✅ in HLSL; we would write the TSL
- **Probe baker limits** ✅: one sun plus sky; ignores `colorNode`, vertex colours and instance colours; thin walls block or leak. So feed it boxes with plain colours, never our real houses
- **Box correction:** `getParallaxCorrectNormal` exists in `three/tsl` ✅. Place one probe per street section and yard, about 20-40 at 128² 📐, drawn at load and again when light changes, one face per frame
- **Meshlet limits** ✅: no transparent, transmissive or skinned meshes, no `BatchedMesh`; those fall back to normal drawing. Custom shadow passes seem to stay on the old path: check with our cached shadows
- **Planar mirror:** render it outside the post-processing pass; inside, WebGPU can bind one texture as input and target at once (Threejs-Punk ✅)
- **iPhone memory:** a page log shows a 2048 MB limit and a kill near 1.5 GB ([forum](https://discourse.threejs.org/t/memory-limit-crash-on-ios-26/86978) ✅). Aim below 500 MB on phones 📐
- **Integrated graphics:** the laptop level is built for it. A web page can only *ask* for the strong or the saving GPU and cannot share work between two 📐

### 📱 Where WebGPU works

[Official status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status), 2026-10-02 ✅

| Device | State |
|---|---|
| Windows, Mac, ChromeOS | Chrome and Edge 113+; Firefox 141+ on Windows, 145/147 on Mac |
| Android | Chrome 121+ on Android 12+ with Arm, Qualcomm, Intel; Imagination from 139 on Android 16; Samsung Xclipse open; Firefox off |
| iPhone, iPad | Safari 26. Do not rely on subgroups 🔎 |
| Linux | Intel from Chrome 144, NVIDIA from 147 |

## 🎚️ Quality levels

| | 🖥️ Strong PC | 💻 Plain laptop | 📱 Phone |
|---|---|---|---|
| Target | 60 fps, 16.6 ms | 60 fps, 16.6 ms | 30 fps, 33 ms; use 25 to stay cool |
| Inner resolution | 70-100 % | 50-75 % | 50-70 % |
| Ground and walls | All layers, detail normals | All layers, no hex-tiling | 2-3 layers, baked noise |
| Bounced light | Probes, bake live | Probes, bake live or stored | Stored key hours |
| Reflections | Screen-space, probes, sky | Half-size screen-space **or** mirror, probes, sky | Probes, sky; mirror only if measured |
| Geometry | Meshlets, impostors | Meshlets, impostors | Today's path, lower detail |
| Corner shading (AO), glow | Yes | AO at half size, glow | From probes; no glow |
| Shadow maps | 2048, 2048, 4096 | 2048, 1024, 2048 | 1024, 1024, 2048 |

**Frame budget in ms, all 📐**

| Part | PC | Laptop | Phone |
|---|---|---|---|
| Culling, grass, flakes (compute) | 0.7 | 1.2 | 1.5 |
| Shadow refresh | 1.0 | 1.5 | 2.0 |
| Main drawing with lamps and probes | 6.0 | 7.0 | 14.0 |
| Reflections | 1.5 | 1.5 | 0-2.0 |
| Snow, wetness, falling snow | 2.0 | 1.5 | 2.5 |
| AO | 0.8 | 0.7 | 0 |
| Upscaling, sharpening | 0.6 | 1.2 | 2.0 |
| Glow, picture development | 0.6 | 0.8 | 1.0 |
| **Sum** | **13.2** | **15.4** | **23-25** |

- Choose the level by a short GPU timing at start, not by device name; let the user change it
- Order of saving when too slow: inner resolution → reflections → grass and flakes → shadow size. Raise again after 5 s with room to spare
- Timer queries may be missing on a device: then fall back to frame time

## 🌦️ One shared surface state

Every material asks one function what lies on it; no material invents its own snow or wetness.

`weather file → weather model (CPU) → settings and class table (GPU) → readSurfaceState() → all materials`

| Value | Meaning | Changes |
|---|---|---|
| `wet` | Water in the surface | Darker, smoother |
| `flood` | Standing water | Flat normal, mirror, ripples |
| `snow` | Snow depth | Covers, lifts, softens edges |
| `compression` | Trodden or driven | Darker, harder |
| `ice` | Frozen film | Smooth, cracks |
| `dirt` | Salt, soil, soot | Colour, roughness |

Three sources, cheapest first:
1. **Class values** from the weather model: road, pavement, lawn, roof, car, branch
2. **Place:** slope, sky visibility (`surroundings.ts`), kerbs, tracks, noise
3. **Trail map** around the walker, on all levels but smaller on phones

- New `src/weather/read-surface-state.ts`, driven from `src/environment/environment.ts`; the snow recipe's `add-snow-cover.ts` becomes its first reader
- `flood` and `ice` also decide **where reflections are computed**, so a dry day pays almost nothing
- **Trail map, improved from the winter recipe:** four channels (depth, pushed-up snow, compression, ice), wrapped around the walker so nothing is copied while walking (Snowflow ✅). Pushed-up snow gives footprints their raised rim
- Wind has one value too: clouds, trees, flakes and rain streaks use it
- The ground has no free texture slot: put state in the existing storage buffers or free slots in package 3 first

## 🛠️ Work packages, in order

Size: S up to a day, M a few days, L a week or more of focused work 📐. All gains are 📐 until proven.

| # | Package | Looks | Speed | Risk | Size | Needs |
|---|---|---|---|---|---|---|
| **1** | 📏 Measure: fixed route, GPU time per pass, memory | – | Shows where to work | Low | S | – |
| **2** | 🔍 Upscaling, GPU-time control, laptop level, `compileAsync` | + | +++ phone, ++ laptop | Medium: smearing leaves | M | 1 |
| **3** | 🎨 Cheaper ground and walls, KTX2, calm highlights | ++ | +++ phone, less memory | Medium: look must not change | L | 1 |
| **4** | 🪞 Local reflection probes with houses | +++ glass, cars, all devices | Small loss | Low-medium: seams | M | 1 |
| **5** | 💡 Bounced light from probes | +++ shade, yards | About even | Medium: light leaks | M-L | 1 |
| **6** | 🌦️ Shared surface state with wetness and puddles | +++ | Small loss | Medium | M | 3 |
| **7** | 🌃 Wet reflections: screen-space against mirror | +++ wet, night | 1-2 ms, only when wet | Medium | M | 4, 6 |
| **8** | 🏙️ Meshlets, occlusion, impostors on PC and laptop | + far trees | ++ if geometry-bound | High: experimental | L | 1 |
| **9** | 🌱 Grass on the GPU | + denser near | ++ | Low-medium | M | 1 |
| **10** | ❄️ Snow, trail map, flakes, in the order of [snow-techniques.md](snow-techniques.md) | +++ winter | Loss, see budget | Medium | L | 2 (glints come after the upscaler), 3 (free texture slot), 6 |

**Why this order:** 2 and 3 free the time that everything else spends. 4 and 5 improve every view in every weather, so they come before rain and snow. 8 is late because meshlets help little when pixels are the limit, which is the phone's case. If package 1 shows a computer is geometry-bound, move 8 and 9 up.

| # | Files touched | How to prove it |
|---|---|---|
| 1 | `main.ts`, new `rendering/measure-passes.ts`, `config.ts` | Table per device for the six fixed views and one walk; two runs agree within 5 % |
| 2 | `rendering/create-pipeline.ts`, `adaptive-picture.ts`, `config.ts`, `apply-phone-settings.ts`, `main.ts` | Same phone and route before and after; close pictures of leaves and wires in motion; no pause above 100 ms on first turn |
| 3 | `create-ground-material.ts`, `sample-ground-layer.ts`, `create-wall-material.ts`, `create-wear.ts`, `load-ground-arrays.ts`, `load-textures.ts` | Six views before and after look the same; pass time and GPU memory fall |
| 4 | New `rendering/create-reflection-probes.ts`; `lighting.ts`, `create-window-glass-material.ts`, `create-car-materials.ts` | Tram street and square against photos: the right houses appear in glass |
| 5 | New `rendering/create-bounced-light.ts`; `create-ambient-light.ts`, `surroundings.ts` | Courtyard and arches against photos; no light through walls; bake time |
| 6 | New `src/weather/`; `environment.ts`, all `create-*-material.ts` factories | Dry view unchanged; one slider wets road, roof and car together |
| 7 | New `rendering/create-wet-reflections.ts`; `create-pipeline.ts`, ground material | Avenue on a wet night, both ways, same route: time and stability |
| 8 | `main.ts`, `world/create-buildings.ts`, `create-parked-cars.ts`, `trees/forest.ts` | Avenue and aerial: GPU and CPU time, memory, right shadows |
| 9 | `world/create-grass.ts` | Park: same look, vertex work and time fall |
| 10 | As in the winter recipe; glints also in `rendering/create-pipeline.ts` | Its acceptance list; glint test: standing still no flicker, walking soft on and off |

Every package has an off switch and is kept only if its measurement or photo comparison is better.

## 🚫 Avoid

| Avoid | Why |
|---|---|
| Live screen-space or voxel bounced light on phones | Too costly; the city is fixed, so bake |
| Radiance cascades | Not in 0.188; about 3.5 ms on an RTX 4090 and 539 MB of probes ([#35349](https://github.com/mrdoob/three.js/pull/35349) ✅) |
| Visibility buffer pipeline | Leaves and our several outputs fall back to normal drawing ✅ |
| Meshlets on phones without a memory test | 629 MB in the tree example ✅ |
| Replacing cached shadows or the lamp grid | Ours already fit the scene |
| Screen-space reflections as the only source | They lose everything off screen |
| Lightmap per surface | Needs a second set of texture coordinates for all houses, and more memory than probes 📐 |
| Virtual texturing | No usable web source found; KTX2 first |
| `discard` on more surfaces | Costs phones their early depth test 🔎 |
| Unlicensed or non-commercial code | Look only, do not open |

## ❓ Not proven yet

- Which pass really dominates on phone and laptop: ground, walls or leaves
- Whether TAAU keeps thin leaves, wires and sparkle whole
- Whether meshlets work with our shadow layers and swaying trees
- Whether probe light leaks through walls and arches
- Screen-space against planar cost on phones
- Whether branches in one large shader really help on phones

**Could not be opened:** posts on X, Reddit and Bluesky (search returned none); YouTube videos (thumbnails only); the timing charts in Arm's talk; pictures of Snowflow, rain-soaked-tokyo and rainy-night; `websubstrate` (404).
