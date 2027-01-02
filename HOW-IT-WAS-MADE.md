# 🛠️ How it was made

How the Voykovsky model came about, and how to make the next place the same way. Started on 26 December 2026, still in progress.

- **What was wanted:** [INSTRUCTIONS.md](INSTRUCTIONS.md)
- **What we learned from:** [REFERENCES.md](REFERENCES.md)
- **Details of each part:** the [recipes](#-recipes)

## 👥 Who did what
- **A person** who knows the district says what is wanted, walks through the model and points at what looks wrong
- **Claude Code** writes the code. One session leads: it splits the work, joins the results and checks them
- **Agents** each get one small package with a clear goal, build it in their own folder and hand over a patch with before and after pictures

## 🧭 From a map to a place

1. **Set the area.** Four coordinates, and one settings file for the app: [config.ts](voykovsky/src/config.ts)
2. **Choose sources by licence.** Only those that allow our use; each one is recorded with licence and credit in [data/sources](voykovsky/data/sources)
3. **Fetch.** Map from OpenStreetMap, ground heights from Copernicus, tree heights from canopy height maps, street photos from Mapillary and others, textures from Poly Haven and ambientCG
4. **Take the main shapes from the map.** Outlines, roads, paths, rails and floors
5. **Take everything visible from photos.** Facades, shop names, signs, lamps, paving and species of trees are read from photos and written down as data in [data/reference](voykovsky/data/reference). No photo pixels end up in the model
6. **Bake.** Python scripts turn all of it into a few small files in [public/data](voykovsky/public/data), above all `area.json`
7. **Grow the model in the browser.** Houses, trees, grass, signs and street furniture are generated from that data when the page starts, with three.js and WebGPU. Meanwhile the loading screen shows a small model of the place, made from the same data, that builds itself up with the real steps
8. **Compare with photos.** Render from the exact camera of a photo, lay both over each other, list every difference, fix, look again
9. **Walk through it.** Many faults only show on foot: a bridge that ends in a wall, a car across a path, a straight edge on a puddle

Scripts and their order: [district recipe](recipes/district.md).

## ❄️ How the weather works
- The user sets causes: what falls, temperature, wind, and how long it lasts
- The model works out the results: snow that builds up, slides off, melts and freezes, water that runs along the terrain to the drains, mud, frost and leaves
- By default everything follows date and hour

More: [weather control](recipes/weather-control.md).

## ⚡ How it stays fast
- The yardstick is the graphics chip built into a laptop, not a strong graphics card
- Only what is seen is drawn, and things that don't move are not worked out again
- Speed is measured after every round on the same views; what costs more than it shows is rebuilt

More: [speed](recipes/speed.md) and [engine](recipes/engine.md).

## 🔁 One round of work
1. Collect wishes and faults
2. Give each one to an agent as a small package
3. Merge the patches one by one
4. Check types, build, walk through automatically, look at the fixed views, measure speed
5. Save in git, put it online, listen to what the user finds

## 💡 What we learned
- **Photos beat maps.** Maps give the shape, but nearly everything that makes a place recognisable comes from photos
- **Compare from the same camera.** Without it, "looks about right" hides missing doors, pipes and porches
- **Control causes, not results.** A slider for each result (snow, ice, mud) quickly gives impossible weather
- **Order matters.** Snow, rain and snow again look different from snow alone, so the weather needs a memory
- **Check the terrain twice.** Smoothing had flattened a real hill; a second source showed it
- **Small packages win.** Long tasks drift; short ones with a check at the end can be merged at once
- **One queue for renders.** Several full renders at a time slow each other down and the computer too
- **A fault seen once is a rule missing.** Fix the cause in the bake or generator, not the single spot

## 🏗️ The next place
1. Make a folder beside `voykovsky`
2. Follow the [district recipe](recipes/district.md)

**Not automatic yet:** reading facades and details from photos, bridges, and some code that still knows Voykovsky only. The recipe lists what is missing.

## 📖 Recipes
| Recipe | About |
|---|---|
| [district.md](recipes/district.md) | From an area on the map to a model |
| [weather-control.md](recipes/weather-control.md) | What controls what |
| [winter-and-weather.md](recipes/winter-and-weather.md) | Winter plan and real weather data |
| [snow-techniques.md](recipes/snow-techniques.md) | How snow, sparkle and wetness are drawn |
| [engine.md](recipes/engine.md) | Realism and speed on all devices |
| [speed.md](recipes/speed.md) | What costs time and how to save it |
| [looks.md](recipes/looks.md) | Switchable visual styles |

The recipes were written along the way. Some describe plans that have changed since; the code is what counts.
