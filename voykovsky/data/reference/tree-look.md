# Tree look, from open photos

For tuning `tree-species.ts`. Photo keys are the `key` values in `data/sources/open-photos.json`. The pictures are also on the sheets `pictures/reference/open-trees-*.jpg`.

- Sizes and angles are judged by eye. Angles are from vertical, as in `branchAngles`.
- Radius, crown base and trunk values are shares of the tree height, as in `tree-species.ts`.
- Colours were measured on photo crops (sRGB). They include light and shade, so use them for hue and for the difference between species, not as exact albedo.
- "Not seen" means no open photo shows it. Nothing is filled in from memory.

## Species that exist in v1

| Species | Seen in the photos | Compare with v1 |
|---|---|---|
| **maple** (*Acer platanoides*) | Street row: 1.5-2 m clear trunk, several strong upright branches at 30-50°, dense round crown. Bark dark grey-brown `#5a4c36`. Leaf 15-18 cm wide, 5 pointed lobes, `#60882d`. Photos inat-201311779, inat-201312011, inat-201312099 | Leaf greener and more saturated than `#527030`. Leaf 0.15-0.18 instead of 0.13. Bark browner than `#5e564c` |
| **birch** (*Betula pendula*) | 2-3 stems, steep branches at 20-40°, thin twigs that hang 1-2 m, tall narrow crown. Black marks mostly low on the white trunk. In groups on Volkov square the crowns are thin and see-through. Photos inat-60510924, commons-199219264 | `twigDroop` 1.5 fits. Allow 2-3 stems on part of the trees. Put `barkMarks` mainly on the lowest third |
| **ash** (*Fraxinus pennsylvanica*) | The recorded ones are self-sown thickets with many stems. Opposite leaves with 5-7 leaflets, `#7cb149` young and sunlit, `#31491a` in shade. Photos inat-688170257, inat-690742671, inat-690742756 | Add a many-stem young form along fences and the railway. A grown tree was not seen |
| **poplar** (*Populus* × *canadensis*, grown tree inside the area) | Trunk over 1 m thick with a clear root flare. Light grey bark with vertical furrows several cm deep: ridge `#5a5c57`, furrow `#2c281f`, much lighter in sun. Leaves from 3-4 m up, lumpy irregular crown, about 25 m high. Triangular leaf 10-12 cm, `#728c5c`. Photos inat-443889184 to inat-443889548 | Raise the height to 22-26 for old trees, `trunkRadius` about 0.02-0.025, leaf 0.10-0.12, paler leaf than `#4d6b33`. Bark needs real relief |
| **poplar**, upright form (*Populus* sp.) | Over 20 m, branches swept up at 20-35°, bark brown `#7b6150`. Photos inat-777454172, inat-777454169 | Use as the narrow variant |
| **spruce** (*Picea abies*) | Cone with branches down to the ground, width about 1/3 of the height, layers that droop and turn up at the tips. `#273422` to `#4b4d3f`. Photo inat-60532726. In the park and in front of Ленинградское шоссе 10 they are slim, 15-20 m, with bare lower trunks: commons-176544894, commons-110147569. Blue-green young ones stand along Космодемьянских: commons-155156685 | Darker than `#4a5d45`. Two forms: young, full to the ground, blue-green; old, slim, bare below |
| **linden** (*Tilia platyphyllos*, only one with open photos) | Heart-shaped leaf 10-12 cm, glossy, `#58854c` to `#77a37f`, underside `#6b7a31`. Low branches hang to about 1 m. Photos inat-524356708, inat-524356709. The park alley has tall straight dark trunks, 3-4 m apart, clear for most of the height: commons-178842753 (species of the alley not proven) | *Tilia cordata* has no open photo here, so do not raise the leaf size from this row. For park alleys use a high crown base (about 0.4-0.5) and a dark trunk |
| **shrub** | *Lonicera tatarica*: about 2.5 m, arches down to the ground, inat-201308233 (inside the area). *Symphoricarpos*: under 1 m, white berries, bark mulch, inat-323494941, inat-323495027 (inside). *Syringa vulgaris*: inat-82647383, inat-690230639. *Sorbaria*: feather-like leaves, inat-642457627, inat-689731209. *Physocarpus* inat-689129941, *Philadelphus* inat-681378579, *Ribes aureum* inat-197751038 | One shrub shape is not enough: at least a low one (0.8 m) and an arching one (2.5 m) |

## Proposed new species

| Name | Seen in the photos | Starting values |
|---|---|---|
| **boxelder** (*Acer negundo*), the most recorded tree around the area (25 of 138 open records) | Often several stems from the ground, leaning and curved. Wide, uneven crown, almost as wide as high. Bark grey-brown, shallow crossing furrows, `#4a3f33`, in shade `#3a3d2d`. Leaf with 3-5 leaflets, yellow-green `#5c7728`. Tan seed bunches stay on in winter. Photos inat-687864346, inat-689110927, inat-689111023, inat-690737387, inat-777454254, inat-777454259 | height 8, crownRadius 0.45, crownBase 0.15, stems 2-4, trunkBend high, branchAngles [35, 60], leafShape pinnate, leaf 0.18, leafColour `#5c7728`, barkColour `#4a3f33` |
| **chestnut** (*Aesculus hippocastanum*) | Dense dome. Branches bend down and turn up at the ends. Hand-shaped leaf of 5-7 leaflets, 20-30 cm, `#588b3a`. White upright flowers in May. Trunk dark `#414740`. Photos inat-201177224, inat-201177243, inat-689704697, inat-690729490; in the park commons-151869405, commons-151869402, commons-155426240 | height 12, crownRadius 0.36, crownBase 0.18, branchAngles [55, 40], leafShape palmate, leaf 0.25, leafColour `#588b3a`, barkColour `#4a4b44` |
| **pine** (*Pinus sylvestris*) | Trunk bare for 60-70% of the height. Orange upper bark `#7f614a`, brighter in sun; lower bark grey-brown `#4a3e3c`. Few thick branches, needles in separate clumps. Photos inat-60510803, inat-60510869; in the park commons-110147614 | height 18, crownRadius 0.18, crownBase 0.6, leafShape needle, two bark colours split at about 0.4 of the height |
| **bird-cherry** (*Prunus padus*), two records inside the area | Vase of several stems, 5-8 m. Oval leaf 8-10 cm, `#4a763c`. White hanging flower strings in May. Photos inat-128624301, inat-197593342, inat-197750451, inat-197750518 | height 6, crownRadius 0.4, crownBase 0.1, stems 3-5, branchAngles [25, 50], leafShape oval, leaf 0.09, leafColour `#4a763c` |
| **willow** (*Salix alba*), one record inside, species not confirmed | About 5 m, forks close to the ground, spreading. Narrow silvery leaf 6-8 cm, `#848f91`. Furrowed bark `#74685e`. Photos inat-201302134, inat-201302267, inat-201302378, inat-201302470 | height 6, crownRadius 0.42, crownBase 0.12, stems 2, leafShape oval, leaf 0.07 and narrow, leafColour `#7d8a78` |
| **elm** (*Ulmus laevis*, *U. glabra*) | Only leaves and twigs seen: oval, saw-toothed, one side lower at the stalk, 8-12 cm, `#4c631d`. Photos inat-713393035, inat-713394067, inat-713394368 | Leaf only: oval, 0.10, `#4c631d`. Crown not seen |
| **fruit-tree** (*Pyrus*, *Prunus domestica*, *Malus*), two inside, at the south edge | 3-5 m, wide vase, short trunk of about 1 m. Photos inat-197752170, inat-197752247, inat-197753014, inat-690727026, inat-690229934 | height 4, crownRadius 0.45, crownBase 0.25, branchAngles [40, 60], leafShape oval, leaf 0.07 |

"Starting values" are a first proposal from the look above, not measurements.

## What to change first

1. Add **boxelder**: common, and its crooked wide shape looks like nothing v1 has.
2. Give old **poplars** thick furrowed trunks and more height. The one at x -211, z -138 is recorded to 3 m.
3. Add the **slim old spruce** and **pine** for the park, with bare lower trunks.
4. Make **maple** leaves larger and fresher green.
5. Use more than one shrub.

## Limits

- No open photo here shows *Tilia cordata*, blue spruce by name, rowan, oak or a named larch. Larch-like trunks stand in the park in commons-40775979 and commons-40775980, but nobody named them.
- iNaturalist counts show what people chose to record, not how common a species is. Linden is surely under-recorded.
- Photos are from May to October, apart from a few winter ones, in different light and from phones.
