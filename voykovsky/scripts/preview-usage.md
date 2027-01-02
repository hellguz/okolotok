# Quick previews

Pictures of a small part of the model, from the real data, geometry and materials of the project folder the script lies in (so of your own copy). Use it for every check of a building, wall, car, sign or piece of street. Use a full render only for the final look, the forest, glow, reflections, night or long views.

```
node scripts/preview.mjs --at -58,39 --radius 40 --camera -90,+1.7,60,60,0,45 --wall 396795660,0 --plan --out .work/me/shots
```

Prints the files it wrote. It waits in its own queue, not behind the full renders, builds changed code by itself and closes by itself. `--out` counts from the folder you are in.

A start takes about 5-8 s, 10 s of processor time and 2-2.5 GB. The first starts at a place nobody looked at yet, or after a change to a material, take 12-17 s, because Chrome compiles the shaders and keeps them for the next start. A `--radius` below 40 is no faster: its shaders were compiled anew every time.

## What to show (several per start, any number of each)
- `--at x,z --radius 40` the place; without a camera it gives a plan and an overview. Buildings that touch the circle are whole, everything else outside is missing.
- `--camera x,y,z,heading,pitch,fov` y is height above sea level, `+1.7` is above the ground. Heading in degrees clockwise from north. pitch 0 and fov 65 may be left out. Without `--at` it builds what lies in front of the camera.
- `--wall id,edge` flat picture of one wall without perspective, from 15 m in front; `--off 4` goes closer, past trees and cars. `--wall id,edge,part,from,to` picks a part of the building (first is 1) and metres along the wall, for detail: 10 m of wall at 960 px is 1 cm per pixel.
- `--sign id` a sign or advertising board of signs.json from the front.
- `--plan` flat picture from above, needs `--at`; the side is twice the radius, north is up.
- `--car sedan,6` body and paint number (hatchback, sedan, suv, van, estate, city-car, minibus; paints 0-9), three sides. `--object kiosk` a street object, two sides; `--object kiosk,2` a design. Boards and posters on objects are missing here, use `--at`.

## Settings
- `--then` starts another job in the same start, with its own `--at`, `--radius`, `--off`, `--width`, `--name`: `--at 1,2 --plan --then --name brick --wall 38749495,0`. Collect your views: a further picture costs about 0.1-0.3 s, a further start all of it.
- `--width 960 --height 600`, `--name` goes in front of the file names.
- `--no-cars` when they hide the ground floor; also saves time and memory. `--trees` adds the trees, which takes a few seconds more.
- `--look halftone` draws in one of the looks of `src/looks/looks.ts`; smoke and silk only in views with perspective.
- `--date`, `--hour`, `--leaves`, `--weather` (names in src/weather/weather-kinds.ts) as in the address of the app; also the sliders of the weather, such as `--temperature=-5`, `--snow 0.2`, `--water 0.8` (names and ranges in src/weather/weather-by-hand.ts); daylight only. With a low sun (winter, early, late) the picture is far too dark and orange: take an hour near noon for shapes, `--full` for the mood.
- `--full` the complete picture of the app within the radius (clouds, glow, reflections, grass, trees, night). Waits for a normal render slot. Walls and plans get perspective.
- `--chip slow` the Intel chip, `--stats` times and memory.

## What a preview does not show
- No clouds, glow, reflections of surroundings, grass blades, or shade between surfaces. Judge shape, position, colour next to colour, and lettering; judge brightness and mood with a full render.
- Things outside the radius throw no shadow. A larger radius (over about 80 m) makes shadow edges softer.
- Beyond the radius the ground goes on, but empty.
