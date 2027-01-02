# 🎛️ Recipe: controlling the weather

What drives what, on which level, and who may change it. Formulas and types of snow: [winter and weather](winter-and-weather.md).

## 🧭 Five levels, each reads only the ones above

| Level | Holds | Changes |
|---|---|---|
| 1. **Choice** | Date, hour, kind of weather, sliders | By the user |
| 2. **Drivers** | Temperature, humidity, wind (speed, direction, gusts), rain, snowfall, clouds | Seconds to minutes |
| 3. **Stores** | Snow, slush, ice, frost, water, fallen leaves | Slowly: they fill, melt, freeze, drain, dry |
| 4. **Place** | Under a roof, sun or shade, slope and hollows, drains, traffic, footpaths, trees above | Fixed, baked or mapped |
| 5. **Look** | Materials, falling and flying things, sound later | Every frame, only reads |

- **Every slider is automatic by default:** date and hour give the usual temperature, weather gives wind and rain, both together give the stores. Moving a slider takes only that value over; "automatic" gives it back
- **A store set by hand** jumps there, then stays; the others go on following
- **No contradictions:** precipitation has one strength; temperature decides whether it is snow, sleet or rain
- **Speed of time:** changes run in fast motion, so a change can be watched; a jump to a date shows the finished state at once

## 🔁 What affects what

| Cause | Effect |
|---|---|
| Below 0 °C | Water freezes from thin to deep, wet ground becomes an ice film, slush hardens into ruts, drains stop |
| Above 0 °C | Snow settles, turns to slush, then water; more in sun, on roads and in rain; roofs drip |
| Snow on the ground | Light comes back from below: brighter shade and undersides by day, brighter nights near lamps and under clouds; less with old snow and slush |
| Around 0 °C, traffic, salt | Slush: on roads, at kerbs, crossings and stops first |
| Thaw or rain on trodden snow | Water cannot drain through packed, icy snow: murky pools with a soaked dark rim stand on top of it on paths and yards |
| Frost after snow | Sand is strewn on trodden paths, in fans and patches; it stays when the snow melts |
| Last days of snow | Open ground is bare; only the old heaps along streets and paths remain, still high and dirty (scene `last-snow`) |
| Clear, calm, humid night below 0 °C | Frost on grass, leaves, cars, roofs, twigs; morning sun removes it, shade keeps it |
| Rain stronger than the drains | Hollows fill, join up, water runs along kerbs to the drains; up to about 10 cm in low places |
| Rain ends | Water falls back to the hollows, those dry last; wind, sun and warmth speed it up |
| Autumn date | Leaves leave the trees and lie on the ground: most under crowns, along kerbs, fences and walls |
| Wind | Dry leaves lift, roll and gather in lee corners; trees sway; rain and snow slant; ripples on water |
| Rain on leaves | They darken, flatten, stick and shine; on deep water they float and drift to the drains |
| Days, feet, wheels | Leaves break up, get dirty, become brown mush; swept from roads and main paths |
| Frost and snow on leaves | White rims first, then they vanish under snow and come back as dark mush in the thaw |
| Wet soil and grass, feet, wheels | Mud: worn edges and shortcuts turn to mud, tracks carry it onto paths and roads, puddles near soil turn brown, on clean asphalt they stay clear |
| Water on grass | First the soil goes dark and soft, then water stands between the blades, then only the tips look out; afterwards blades lie flat and dirty |
| Season on grass | Green in summer; yellow, flat and thin from November; dead and grey-brown with bare soil after the thaw; green again from late April |
| Late spring, dry and warm | Pollen (birch, late April to mid May): faint haze in low sun, yellow film and rims on puddles, dust on cars; rain washes it off |
| June, dry with light wind | Poplar fluff: floats up and sideways near poplars, rolls along the ground, gathers at kerbs, walls and in grass, floats on puddles; rain knocks it down into grey felt |

## 📋 Shared names (`WeatherState`)

Existing names stay. Every value is also a uniform of the same name (`snow` is `snowDepth`).

| Name | Unit | Meaning |
|---|---|---|
| `temperature`, `humidity` | °C, 0-1 | |
| `wind`, `windDirection`, `gusts` | m/s, radians it blows towards (0 = east, growing to south), 0-1 | |
| `rain`, `snowfall` | 0-1 | Both above 0 is sleet |
| `snow`, `snowAge` | m, 0-1 | |
| `slush` | 0-1 | Share of the lying snow that is soaked |
| `ice` | 0-1 | Share of standing water and wet ground that is frozen |
| `frost` | 0-1 | Rime on open surfaces |
| `wetness`, `puddles` | 0-1 | Damp surfaces; share of the hollows that is full |
| `flood` | m, 0-0.15 | Water above full hollows |
| `litter`, `litterDecay` | 0-1 | Amount of fallen leaves; 0 fresh and coloured, 1 brown mush |
| `snowGrime` | 0-1.6 | How dirty lying snow is. Grows with the time since the last snowfall, faster in thaw and mud; a snowfall buries it. Slider `snowDirtAmount` (0-3, usual 1) multiplies it, 0 keeps all snow clean |
| `mud` | 0-1 | How much soil is loose and spread: into slush, snow, puddles, wheel tracks and shoes' paths. By default from wetness, thaw and season; near 0 in hard frost and in dry summer |
| `fluff`, `pollen` | 0-1 | Poplar fluff and pollen in the air and lying. By default from date and dry weather |

## 🎚️ Sliders set causes, never results

Decided by the user: realism breaks when every result has its own slider.

- **Main sliders:** precipitation (how hard it falls now; temperature decides snow, sleet or rain), temperature, wind and direction, clouds, **how long it has been like this** (0 to 14 days), hour and date. "Auto" for each
- **Results react, no slider in the main panel:** lying snow, slush, ice, frost, puddles, flood, mud, wet and rotting leaves
- **Shown, not set:** a small read-out of the results (snow 32 cm, slush, ice), so that the user sees what the weather did
- **Taste, not weather:** how many leaves, how much dirt, fluff and pollen keep a strength slider that multiplies what the season gives
- **Overrides:** results by hand stay only in a closed folder "Override results (testing)" and in the address, for tests and pictures
- **Change:** a moved slider plays the change quickly instead of jumping; "how long" gives the finished state at once

### The past counts, not only the present

- **Always from what lies there:** new weather works on the present state and never starts from a clean street
- **Let time pass:** set the weather, then "+1 hour", "+6 hours", "+1 day", or let it run at a chosen speed; the date moves along. Set other weather and go on
- **List of spells:** what has happened is kept as a short list (snow 3 days -8°, rain 6 hours +2°, snow 1 day -5°). Spells can be changed, removed and reordered; the state is worked out again from the list. "How long" is the length of the last spell. "Clear all" starts from the usual state of the date
- **Ready examples:** snow - rain - snow; snow - thaw - hard frost; ten days of heavy snow; rain - sudden frost (black ice); snow - sun for a week
- **Layers:** lying snow keeps at most about four layers (new, settled, crust or ice, wet at the bottom) with depth, density and water, so that a crust lies under new snow, shows where wind or feet open it, and lets the new snow slide off cars and roofs more easily
- **Rain on snow:** soaks in and makes it heavy, grey and lower; only then does water run off; puddles stand under and in the snow; frost afterwards makes a hard shining crust
- **In the address:** the list is part of the link, so that a state can be sent, tested and photographed again exactly

## 🏔️ Snow that builds up over days

One number for the depth is not enough: every kind of place gets its own share, worked out from the days before.

- **Input:** a history of days (snowfall in cm, temperature, wind and its direction, sun). The sliders "how long" and "precipitation" make that history (at most about 40 cm of new snow per day); automatic takes the days before the date
- **Stores by kind of place:** open ground, driven road, trodden path, cleared path, bank, flat roof, pitched roof, car roof, car glass, car bonnet, ledge, branch, bench, fence top. Each has depth, density, wetness and age
- **Each step:** fall x openness to the sky + wind drift (off edges facing the wind, on behind things) - settling under its own weight - melting (sun, bonnet of a car that was just driven, leaking house walls) - sliding - clearing
- **Settling:** new snow about 80-100 kg/m³, after days 200-300: ten days of 10 cm give clearly less than 1 m
- **Sliding:** every place has a slope and a limit. Glass and bonnets let go first and in slabs, car roofs keep a rounded block, pitched metal roofs avalanche, branches dump. What slid lies below as lumps and a ridge, and bare metal, glass or bark shows where it was
- **Shape:** depth on an edge is limited by the angle snow stands at: thin layers follow the shape, thick ones round off, hang over a little and join neighbours. At 40 cm small things (kerbs, low fences, bench seats) vanish under one surface
- **People:** some cars were driven and are nearly clean, some have only cleared glass, some have stood for days and are mounds; the ground below a car that stood is bare. Ploughs move road snow into banks that grow, get dirty and are carted away; paths get narrower
- **Same place, same result:** random choices depend on the place, so a slider moved back gives the same picture. Works out in well under 50 ms for ten days, nothing per frame but reading the stores
- **Accept it when** 0, 5, 20, 40 cm and ten days of heavy snow look right from the same cameras (yard with cars, avenue, park, roofs), next to real photos of the Moscow snowfalls, and it is as fast as before

## 🪜 Panel: from quick to hidden
| Level | Section | Why there |
|---|---|---|
| First screen | Scenes | One press gives a whole mood |
| | Time of day, season | The two things everybody tries |
| Weather | Kind, temperature, rain or snow, wind, clouds, length | What a visitor wants to change next |
| | Date and time | Exact day, dawn/noon/sunset/night and speed of time: handy, but the sliders do most of it |
| Picture | Speed (phones only), Quality | A slow or soft picture is the first complaint |
| | Light, Style, Exposure and colour | Taste; the realistic picture needs none of it |
| | Season | Leaves, litter, mud follow the date already |
| | Detail, part by part | Loads the page again |
| Advanced | Link and reset | Used by those who share a view |
| | On the ground now, Weather before | Results and causes of the past, to look things up |
| | Sun by hand, View, Override the ground, Measure speed | For testing |

## 📅 Automatic weather
- `weather/local-year.ts` holds one planned year (`weather-year.ts`, seed 899): fronts from `plan-fronts.ts`, hourly temperature from `plan-temperatures.ts`, and the state of the ground at the start of each front. The same date and hour always give the same weather, and the snow that lies comes from the same year.
- A cause is `automatic` until set by hand; `byHand` in the address lists those set by hand.
- Hour moved: the scenario keeps its kind of weather, the temperature follows the hour by its usual daily course plus `warmth`, and rain turns to snow with it.
- Date moved: the automatic weather of that date. Causes set by hand stay.
- Time running by itself: a scenario goes over to the automatic year at midnight and keeps the snow it had.
- A page opened with only `?date=` now shows the automatic year. With `&capture` it keeps the old typical weather, so comparing pictures stays possible.

## 🎨 Panel style
All colours of both themes are the variables at the top of `ui/panel/panel.css`; the theme follows the device. The accent `--hand` marks only what was set by hand.

## 🐇 Speed
- Where soil is (lawn, bare earth, worn edges, distance to them) is one baked map, `soil` 0-1, shared by mud, water, snow and grass
- Every part costs one comparison when its value is 0
- Where water runs and gathers is baked once from the ground heights, not simulated per frame
- Targets on built-in graphics: water 1.5 ms, leaves 1 ms, ice, slush and frost together 1 ms; first cut distance, never the look near the walker

## ✅ Accept it when
- Each slider alone changes something visible within seconds, with no reload
- These runs look right: rain to frost, snow to thaw to frost, downpour to dry, September to December
