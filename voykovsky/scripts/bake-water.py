"""Where water gathers and runs, for src/weather/water-map.ts: puddles, flood, streams along kerbs, the way to the next drain and more drains at low points.
Reads area.json, surfaces.png, surface-kinds.png and lanes.json, writes water-ground.png, water-flow.png, water-course.png and drains.json. No drain here is mapped or photographed: all of them are guesses by usual practice.
The downpipes come from scripts/find-downpipes.mjs, to be run again when the houses change; the wheels from parked-cars.json.
Run: node scripts/run-heavy.mjs python -X utf8 scripts/bake-water.py [folder of public/data] [plan.png]"""
import heapq, json, sys, time
import numpy as np
from pathlib import Path
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from water_course import find_speed, find_trust, metres, nearest_wheels, seconds, smooth_course, solve_course, wheel_reach

data = Path(sys.argv[1] if len(sys.argv) > 1 else 'public/data')
plan = sys.argv[2] if len(sys.argv) > 2 else None
cell = .5
# metres: ground behind kerbs and edging stones lies higher than it is drawn, so that water stays on the road until it runs over
behind_kerb = .1
# where a road passes into paving or a path without a kerb, or over a lowered one, the ground rises from the level of the road over about so many metres;
# a drawn kerb counts up to so many metres from the edge of the road in surfaces.png, and lowered ones so far from the middle of a crossing (ramp in src/world/kerb-height.ts)
gentle_rise, kerb_near, lowered = 7, .8, 2
# where a kerb stands a little further from that edge, on the road itself, most of the water stays there, so the ground behind rises over fewer metres
short_rise, kerb_beside = 2.5, 2
# slope of a flood on its way; so flat that it looks level
flood_slope = .004
# share of the slopes of the terrain model, whose median of 2 % is more than streets here have; the model was read off a coarse grid
gentle = .22
# slope of a footway to the kerb, and metres from the kerb up to which it goes on: a flood runs off it
footway_slope, footway_wide = .015, 9
# metres beyond the edge of a road up to which the map still tells the water of the road, which stands against the kerb there
beyond = 1
# ranges that one byte holds, the same as in src/weather/water-size.ts
puddle_range, flood_range = (-.06, .09), (-.16, .12)
# metres by which the soil below lawns and beds drinks a puddle, and the most that a hollow holds before cracks and gaps beside covers let it out
seeps = {'lawn': .018, 'soil': .005}
holds = (.035, .08)
# a downpipe drains so many square metres of roof; its water runs off lawns and bare earth, or crosses the footway up to so many metres and at so many metres per second
pipe_roof, fan_long, fan_speed = 70, 7, .45
# metres of the front and rear wheels from the middle of each body, in the order of src/geometry/parked-vehicles.ts
axles = [(1.255, -1.375), (1.47, -1.27), (1.42, -1.28), (1.555, -1.445), (1.46, -1.28), (1.12, -1.17), (1.715, -1.6), (1.2, -1.33), (1.39, -1.27), (1.4, -1.33), (1.235, -1.19), (1.24, -1.24), (1.36, -1.3), (1.715, -1.6), (1.17, -1.13)]
rng = np.random.default_rng(5)

area = json.loads((data / 'area.json').read_text(encoding='utf8'))
half_x, half_z = area['halfX'], area['halfZ']
columns, rows = round(half_x * 2 / cell), round(half_z * 2 / cell)
xs, zs = (np.arange(columns) + .5) * cell - half_x, (np.arange(rows) + .5) * cell - half_z

def bilinear(heights, x0, z0, step, across, down, outside):
    grid = np.asarray(heights, float).reshape(down, across)
    c, r = (xs - x0) / step, (zs - z0) / step
    found = nd.map_coordinates(grid, np.meshgrid(r, c, indexing='ij'), order=1, mode='nearest')
    if outside: return found
    found[(r < 0) | (r >= down - 1)] = 0; found[:, (c < 0) | (c >= across - 1)] = 0
    return found

def mask_of(name):
    picture = Image.open(data / name).convert('RGB').resize((columns, rows), Image.BILINEAR)
    return np.asarray(picture, float) / 255

def waves(length, high):
    noise = nd.gaussian_filter(rng.standard_normal((rows, columns)), length / cell / 4, mode='nearest')
    return noise / noise.std() * high

terrain, rise = area['terrain'], area['street']['rise']
ground = bilinear(terrain['heights'], -half_x, -half_z, terrain['step'], terrain['columns'], terrain['rows'], True)
for part in [rise, *terrain['fine']]: ground += bilinear(part['heights'], part['x'], part['z'], part['step'], part['columns'], part['rows'], False)
surfaces, kinds = mask_of('surfaces.png'), mask_of('surface-kinds.png')
asphalt, paving, soil = (np.clip((surfaces[..., i] - .42) / .16, 0, 1) for i in range(3))
busy = np.clip(nd.gaussian_filter(kinds[..., 0] * 2, 2), 0, 1)
# paths and the narrow strips at the foot of houses are laid level with the lawn; only what is wide enough for a car lies between kerbs
wide = nd.binary_dilation(nd.binary_opening(asphalt > .5, np.hypot(*np.mgrid[-3:4, -3:4]) <= 3.2), iterations=1)
road = asphalt * wide
is_road = road > .5

# a road falls towards its kerbs, wheels press ruts, and asphalt is never quite even
inward = nd.distance_transform_edt(is_road) * cell
crown = np.minimum(inward, 4) * (.004 + .006 * busy)
lines = Image.new('L', (columns, rows), 0); pen = ImageDraw.Draw(lines)
streets = json.loads((data / 'lanes.json').read_text(encoding='utf8'))
for number, street in enumerate(streets):
    pen.line([((x + half_x) / cell, (z + half_z) / cell) for x, z in street['points']], fill=number % 255 + 1, width=1)
drawn = np.asarray(lines)
aside, (near_r, near_c) = nd.distance_transform_edt(drawn == 0, return_indices=True)
lanes = np.array([street['lanes'] for street in streets] + [2])[np.clip(drawn[near_r, near_c].astype(int) - 1, 0, len(streets))]
offset = aside * cell + (lanes % 2) * 1.7 + waves(25, .12)
in_lane = np.abs(np.mod(offset, 3.4) - 1.7)
ruts = np.exp(-((in_lane - .82) / .38) ** 2) * busy * (aside * cell < lanes * 1.7) * is_road

def hash_of(number):
    """The same as hash() of three.js"""
    state = (number.astype(np.uint64) * 747796405 + 2891336453) & 0xffffffff
    word = (((state >> ((state >> np.uint64(28)) + np.uint64(4))) ^ state) * 277803737) & 0xffffffff
    return ((word >> np.uint64(22)) ^ word) / 2 ** 32

def sunk_repairs():
    """The mended rectangles that createRepairs() of create-ground-material.ts draws: some sank, some stand proud"""
    turn = np.radians(-23); x, z = xs[None], zs[:, None]
    parts = [(z * np.cos(turn) - x * np.sin(turn)) / 9, (x * np.cos(turn) + z * np.sin(turn)) / 3.4]
    ids = np.floor(parts[0]) + np.floor(parts[1]) * 57 + 9000
    inside = hash_of(ids) > .86
    for part, (seed, wide, least) in zip(parts, ((11, .6, .25), (23, .4, .45))):
        inside &= np.abs(part - np.floor(part) - .5) * 2 < hash_of(ids + seed) * wide + least
    return nd.gaussian_filter(inside * (hash_of(ids + 71) * .02 - .006), .6)

def sagging():
    """Places that settled: few wide and deep, many small ones, mostly long in the direction of the streets"""
    sunk = np.zeros((rows, columns))
    for _ in range(round(half_x * half_z * 4 / 75)):
        small = rng.random() ** 2.2; long = .8 + 7 * small; short = long * rng.uniform(.35, .8)
        deep = (.02 + .1 * small) * rng.uniform(.4, 1.3); turn = np.radians(67 + 90 * (rng.random() < .35) + rng.normal(0, 12))
        r, c, reach = rng.integers(rows), rng.integers(columns), int(long * 2.2 / cell) + 1
        box = np.s_[max(r - reach, 0):min(r + reach, rows), max(c - reach, 0):min(c + reach, columns)]
        dz, dx = np.mgrid[box] - np.array([r, c])[:, None, None]
        along, across = (dx * np.cos(turn) + dz * np.sin(turn)) * cell / long, (dz * np.cos(turn) - dx * np.sin(turn)) * cell / short
        sunk[box] += deep * np.exp(-(along ** 2 + across ** 2) * 1.2)
    return sunk

# one relief for all kinds of ground, or the edge between two kinds would show in the puddles; some stretches are worn out, others nearly even
worn = np.clip(np.exp(waves(60, .55)), .35, 2.2)
uneven = waves(34, .024) + (waves(13, .024) + waves(5, .007) + waves(2, .0018)) * worn
uneven -= ruts * .009 * np.clip(1 + waves(14, .8), 0, 3)
uneven -= sagging() + sunk_repairs() * asphalt
# ground settles around covers, and in places along the stones of a kerb
to_cover = np.ones((rows, columns), bool)
for kind, x, z, _ in area['street']['details']:
    if kind in ('manhole', 'hatch') and abs(x) < half_x and abs(z) < half_z: to_cover[int((z + half_z) / cell), int((x + half_x) / cell)] = False
uneven -= .014 * np.exp(-(nd.distance_transform_edt(to_cover) * cell / .9) ** 2) * np.clip(1 + waves(20, .7), 0, 2.5)
uneven -= .012 * np.exp(-(inward / .8) ** 2) * is_road * np.clip(waves(7, 1), 0, 2)
def find_steps():
    """The cells along the edges of roads with a step, those without one, and where a kerb is not far. A step is a kerb that is drawn there, or lawn and beds with their edging stones. Without houses, whose walls hold water anyway"""
    kerbs = np.ones((rows, columns), bool)
    ramps = np.array(area['street']['ramps'])
    for line in area['curbs']:
        for a, b in zip(np.array(line), np.array(line[1:])):
            for spot in a + (b - a) * np.linspace(0, 1, int(np.hypot(*(b - a)) / .25) + 2)[:, None]:
                if not len(ramps) or np.hypot(*(ramps - spot).T).min() > lowered: kerbs[cell_at(*spot)] = False
    houses = Image.new('L', (columns, rows), 0); pen = ImageDraw.Draw(houses)
    for house in area['buildings']:
        pen.polygon([((x + half_x) / cell, (z + half_z) / cell) for x, z in house['rings'][0]['points']], fill=1)
    is_house = np.asarray(houses) > 0
    is_edge = nd.binary_dilation(is_road) & ~is_road & ~is_house
    # the kind of ground a little behind the edge, as the maps blend at the edge itself
    is_level = nd.uniform_filter(np.where(is_road, 0, np.clip(asphalt + paving, 0, 1)), 3) > .55 * nd.uniform_filter(1. - is_road, 3)
    # averaged along the edge, as distances between cells jump where a kerb runs askew to them
    to_kerb_stone = nd.uniform_filter(np.minimum(nd.distance_transform_edt(kerbs) * cell, 3) * is_edge, 5) / np.maximum(nd.uniform_filter(is_edge * 1., 5), 1e-6)
    has_step = (to_kerb_stone < kerb_near) | ~is_level
    # by the majority along 2.5 metres, or the water line would get teeth where the two kinds take turns
    has_step = nd.uniform_filter((is_edge & has_step) * 1., 5) >= .5 * nd.uniform_filter(is_edge * 1., 5)
    return is_edge & has_step, is_edge & ~has_step, to_kerb_stone < kerb_beside

def cell_at(x, z): return min(max(int((z + half_z) / cell), 0), rows - 1), min(max(int((x + half_x) / cell), 0), columns - 1)
stepped, level_edge, is_kerb_beside = find_steps()
to_step = nd.distance_transform_edt(~stepped) * cell
to_level, (r, c) = nd.distance_transform_edt(~level_edge, return_indices=True); to_level *= cell
rise_long = nd.gaussian_filter(np.where(is_kerb_beside[r, c], short_rise, gentle_rise), 3)
# a source of chance of its own, so that the hollows elsewhere do not depend on it
patchy = nd.gaussian_filter(np.random.default_rng(6).standard_normal((rows, columns)), 5, mode='nearest'); patchy /= patchy.std()
gently = np.clip(to_level / (rise_long * np.exp(patchy * .3)), 0, 1)
raised = np.maximum(gently * gently * (3 - 2 * gently), to_level / (to_level + to_step + 1e-6)) * behind_kerb
raised = nd.gaussian_filter((1 - road) * raised, .5)
# the drains and the depth of each hollow are found with a step along every road, so that they do not depend on where the ground rises gently
stepped_rise = crown * road + nd.gaussian_filter(1 - road, .5) * behind_kerb + uneven
gentle_rise_of = crown * road + raised + uneven
print('edges of roads with a step, m:', round(stepped.sum() * cell), 'level:', round(level_edge.sum() * cell))
print('slope of the terrain, median %:', round(float(np.median(np.hypot(*np.gradient(ground, cell))[is_road])) * 100, 2), 'taken as', gentle, 'of it')
print('uneven asphalt, cm:', np.round(np.percentile(uneven[is_road] * 100, [2, 50, 98]), 1))

# drains at the low points of the kerbs that have none nearby
decks = Image.new('L', (columns, rows), 0); pen = ImageDraw.Draw(decks)
for deck in area['street']['decks']:
    for a, b in zip(deck['sections'], deck['sections'][1:]):
        pen.polygon([((x + half_x) / cell, (z + half_z) / cell) for x, z in ((a[0], a[1]), (a[2], a[3]), (b[2], b[3]), (b[0], b[1]))], fill=1)
under_deck = nd.binary_dilation(np.asarray(decks) > 0, iterations=2)
known = [(x, z) for kind, x, z, _ in area['street']['details'] if kind == 'drain']
calm = nd.gaussian_filter(ground, 3)
found = []
for curb in area['curbs']:
    spots = []
    for (ax, az), (bx, bz) in zip(curb, curb[1:]):
        length = float(np.hypot(bx - ax, bz - az))
        if not length: continue
        dx, dz = (bx - ax) / length, (bz - az) / length
        # the road lies on the right-hand side
        spots += [(ax + dx * s - dz * .32, az + dz * s + dx * .32, dx, dz) for s in np.arange(0, length, .5)]
    levels = np.array([calm[cell_at(x, z)] for x, z, _, _ in spots])
    for i, (x, z, dx, dz) in enumerate(spots):
        around = levels[max(i - 24, 0):i + 25]
        if len(around) < 30 or levels[i] > around.min() or around.max() - levels[i] < .015: continue
        r, c = cell_at(x, z)
        if not is_road[r, c] or under_deck[r, c] or abs(x) > half_x - 4 or abs(z) > half_z - 4: continue
        if min((np.hypot(x - a, z - b) for a, b in known + [(f[0], f[1]) for f in found]), default=np.inf) < 14: continue
        found.append((round(x, 2), round(z, 2), round(float(np.arctan2(dx, dz)), 3)))
print('drains by rule before:', len(known), 'added at low points:', len(found))
drains = known + [(x, z) for x, z, _ in found]

def run_down(drains, rise_of):
    """From the drains and the edge of the area upwards, always the lowest cell next: gives the way down and the level at which each hollow runs over"""
    to_drain = np.ones((rows, columns), bool)
    for x, z in drains: to_drain[cell_at(x, z)] = False
    # asphalt dips towards a grate
    far = nd.distance_transform_edt(to_drain) * cell
    rise = rise_of - .02 * np.exp(-(far / 1.1) ** 2) * asphalt
    height = ground * gentle + rise
    flat = height.ravel().tolist()
    level, receiver, order = [0.] * size, [-1] * size, []
    is_done = bytearray(size)
    heap = []
    starts = [r * columns + c for r, c in (cell_at(x, z) for x, z in drains)]
    for i in [*starts, *range(columns), *range(size - columns, size), *range(0, size, columns), *range(columns - 1, size, columns)]:
        if not is_done[i]: is_done[i] = 1; level[i] = flat[i]; heap.append((flat[i], i))
    heapq.heapify(heap)
    steps = [1, -1, columns, -columns, columns + 1, columns - 1, -columns + 1, -columns - 1]
    while heap:
        at, i = heapq.heappop(heap); order.append(i)
        r, c = divmod(i, columns); is_rim = r in (0, rows - 1) or c in (0, columns - 1)
        for step in steps:
            j = i + step
            if is_rim and (j < 0 or j >= size or abs(j % columns - c) > 1): continue
            if is_done[j]: continue
            is_done[j] = 1; receiver[j] = i; level[j] = max(at, flat[j]); heapq.heappush(heap, (level[j], j))
    return to_drain, rise, height, np.array(level).reshape(rows, columns), np.array(receiver), np.array(order)

def find_keeps(names, count, old_names, old_keeps):
    """The depth that each hollow holds: that of the hollow with a step at every road which shares most cells with it"""
    keeps = np.full(count + 1, sum(holds) / 2)
    is_both = (names > 0) & (old_names > 0)
    pairs, shared = np.unique(np.stack([names[is_both], old_names[is_both]]), axis=1, return_counts=True)
    ranked = np.argsort(shared, kind='stable')
    keeps[pairs[0, ranked]] = old_keeps[pairs[1, ranked]]
    return keeps

size = rows * columns
begun = time.time()
for turn in range(4):
    to_drain, dipped, height, filled, receiver, order = run_down(drains, stepped_rise)
    deep = np.where(under_deck, 0, filled - height)
    # a yard that would fill like a basin has a drain at its lowest point
    names, count = nd.label(deep > .004)
    volumes = nd.sum(deep, names, range(1, count + 1)) * cell ** 2
    added = 0
    places = nd.find_objects(names)
    for name in np.nonzero(volumes > 5)[0]:
        box = places[name]
        spot = np.where((names[box] == name + 1) & is_road[box], deep[box], 0)
        if spot.max() < .02: continue
        r, c = np.unravel_index(spot.argmax(), spot.shape); x, z = float(xs[c + box[1].start]), float(zs[r + box[0].start])
        if min((np.hypot(x - a, z - b) for a, b in drains), default=np.inf) < 5: continue
        drains.append((x, z)); found.append((round(x, 2), round(z, 2), .42)); added += 1
    print('drains for basins:', added)
    if not added: break
(data / 'drains.json').write_text(json.dumps(found, separators=(',', ':')), encoding='utf8')
print('added in all:', len(found), 'flow found in', round(time.time() - begun), 's')

# no hollow holds more than a hand's breadth, and each loses its water in its own way
old_names, old_count = nd.label(deep > .002)
old_keeps = holds[0] + (holds[1] - holds[0]) * rng.random(old_count + 1) ** 1.5
to_drain, rise_of, height, filled, receiver, order = run_down(drains, gentle_rise_of)
filled_full = filled
deep = np.where(under_deck, 0, filled - height)
names, count = nd.label(deep > .002)
most = np.concatenate([[0], nd.maximum(deep, names, range(1, count + 1))])
keeps = find_keeps(names, count, old_names, old_keeps)
filled = filled - np.maximum(most - keeps, 0)[names]
deep = np.maximum(filled - height, 0)

# around a hollow the level goes on, so that the water line is where that level meets the ground
is_hollow = deep > .002
# without the step up at the kerb, or the water line would lie a hand's breadth away from the stone
street_level = height - raised
_, (r, c) = nd.distance_transform_edt(~is_hollow, return_indices=True)
reach = np.hypot(r - np.arange(rows)[:, None], c - np.arange(columns)[None]) * cell
own = np.where(is_road, street_level, height)
# further off the map still tells low from high ground, which dries first
lowness = np.clip(-.036 + (nd.gaussian_filter(uneven, 8) - uneven) * .8, puddle_range[0], -.02)
beside_hollow = np.minimum(filled[r, c] - own, 0)
puddle = np.where(is_hollow, filled - own, np.where(reach < 4, np.maximum(beside_hollow, lowness), lowness))
# lawns and beds have the same hollows, but drink part of the water
puddle -= nd.gaussian_filter(np.clip(1 - asphalt - paving - soil, 0, 1) * seeps['lawn'] + soil * seeps['soil'], 1.5)
puddle = np.clip(puddle, *puddle_range)
to_road, (r, c) = nd.distance_transform_edt(~is_road, return_indices=True)
in_band = (~is_road) & (to_road * cell < beyond) & (asphalt < .5) & (to_step < to_level)
own_puddle = nd.gaussian_filter(puddle, .5)
puddle = nd.gaussian_filter(np.where(in_band, puddle[r, c], puddle), .5)

# the highest surface that is nowhere steeper than a flood on its way and touches the low places; the flood is added in the shader
to_kerb = np.minimum(np.maximum(to_road * cell - .5, 0), footway_wide) * footway_slope
high_ground = height + nd.gaussian_filter(paving * ~is_road, 2) * to_kerb
low = high_ground.copy()
for k in range(8):
    for dz, dx in ((1, 0), (0, 1), (1, 1), (1, -1)):
        away = 2 ** k; fall = flood_slope * away * cell * float(np.hypot(dz, dx))
        for way in (1, -1):
            moved = np.full_like(low, np.inf); sz, sx = dz * away * way, dx * away * way
            moved[max(sz, 0):rows + min(sz, 0), max(sx, 0):columns + min(sx, 0)] = low[max(-sz, 0):rows + min(-sz, 0), max(-sx, 0):columns + min(-sx, 0)]
            low = np.minimum(low, moved + fall)
# the map tells the water above the road only on roads and in the strip behind their kerbs, elsewhere above the ground itself
flood = np.clip(nd.gaussian_filter(np.maximum(low - high_ground, -.5), .5) + np.where(is_road | in_band, height - street_level, 0), *flood_range)

# below a downpipe water spreads over the footway, growing wider and thinner on its way to the kerb
fan, fan_course, poured = np.zeros((rows, columns)), np.zeros((2, rows, columns)), np.zeros((rows, columns))
# of the place itself, whose data/reference lies beside its public folder
pipe_file = data.resolve().parents[1] / 'data/reference/downpipes.json'
pipes = json.loads(pipe_file.read_text(encoding='utf8')) if pipe_file.exists() else []
fans = 0
for x, y, z, out_x, out_z in pipes:
    if abs(x) > half_x - 9 or abs(z) > half_z - 9 or y - ground[cell_at(x, z)] > 1: continue
    norm = np.hypot(out_x, out_z); out_x, out_z = out_x / norm, out_z / norm
    end, reaches = 0, False
    # in a yard the asphalt begins at the wall, and the fan soon joins the sheet of rain
    in_yard = is_road[cell_at(x + out_x * .5, z + out_z * .5)]
    for far in np.arange(.25, fan_long, .25):
        pr, pc = cell_at(x + out_x * far, z + out_z * far)
        if is_road[pr, pc] and not in_yard: reaches = True; poured[pr, pc] += pipe_roof / cell ** 2; break
        if asphalt[pr, pc] + paving[pr, pc] < .5: break
        end = far
    if end < .5: continue
    if not reaches: end = min(end, 4)
    pr, pc = cell_at(x, z); reach = int(fan_long / cell) + 3
    box = np.s_[max(pr - reach, 0):pr + reach, max(pc - reach, 0):pc + reach]
    dx, dz = xs[box[1]][None] - x, zs[box[0]][:, None] - z
    along, across = dx * out_x + dz * out_z, np.abs(dz * out_x - dx * out_z)
    strong = np.clip((.4 + .1 * along - across) / .4, 0, 1) * (along > -.3) * np.clip((end + .5 - along) / (.5 if reaches else 2), 0, 1) * (1 - .05 * np.maximum(along, 0)) * (is_road[box] == in_yard)
    stronger = strong > fan[box]; fan[box] = np.maximum(fan[box], strong)
    for part, new in zip(fan_course, (out_x, out_z)): part[box] = np.where(stronger, new, part[box])
    fans += 1
fan *= np.clip(asphalt + paving, 0, 1)
print('downpipes:', len(pipes), 'with a fan over hard ground:', fans)

# how much runs through each cell, seen as streams on hard ground
# and how much of it comes off lawns and bare earth, which makes it brown
earth = np.clip(1 - asphalt - paving, 0, 1)
amount, muddy = 1 + poured.ravel(), earth.ravel().copy()
for i in order[::-1]:
    if receiver[i] >= 0: amount[receiver[i]] += amount[i]; muddy[receiver[i]] += muddy[i]
beside = np.exp(-nd.distance_transform_edt(earth < .5) * cell / 1.2)
mud = nd.gaussian_filter(np.maximum((muddy / amount).reshape(rows, columns), beside * .8), 1)
is_going = receiver >= 0
ahead = receiver.copy()
ahead[~is_going] = np.arange(size)[~is_going]
for _ in range(2): ahead = ahead[ahead]
# on steep ground water runs fast in a narrow thread, on flat ground slowly and wide, and in a puddle hardly at all
steps_away = np.maximum(np.hypot(ahead % columns - np.arange(size) % columns, ahead // columns - np.arange(size) // columns), 1) * cell
steep = (filled_full.ravel() - filled_full.ravel()[ahead]) / steps_away
pace = np.clip(np.sqrt(nd.gaussian_filter(np.maximum(steep, 0).reshape(rows, columns), 2) / .02), 0, 1)
stream = np.clip(np.log(amount.reshape(rows, columns) * cell ** 2 / 12) / np.log(60), 0, 1) * np.clip(asphalt + paving * .7, 0, 1)
thread = nd.grey_dilation(stream, size=(2, 2))
narrow, wide_flow = nd.gaussian_filter(thread, .7) * 1.5, nd.gaussian_filter(thread, 1.7) * 2
beside_kerb = np.exp(-(np.maximum(inward - .4, 0) / (1 - .6 * pace)) ** 2)
stream = np.clip(narrow * pace + wide_flow * (1 - pace), 0, 1) * (.6 * beside_kerb + .4) * (1 - .8 * np.clip(nd.gaussian_filter(deep, 1) / .025, 0, 1))

# the way down, smooth but led by where most water runs, and along a kerb that it cannot cross
way = np.stack([(ahead % columns - np.arange(size) % columns), (ahead // columns - np.arange(size) // columns)]).reshape(2, rows, columns).astype(float)
way /= np.maximum(np.hypot(*way), 1e-6)
much = np.sqrt(amount.reshape(rows, columns))
# a thin sheet follows the fall of the street and its crown, not every bump of it
is_thin = np.clip(1 - nd.gaussian_filter(stream, 1.5) / .25, 0, 1)
share = nd.gaussian_filter(road, 4) + 1e-3
fall = -np.stack(np.gradient(nd.gaussian_filter((ground * gentle + crown) * road, 4) / share)[::-1]); fall /= np.maximum(np.hypot(*fall), 1e-9)
way = smooth_course(way, much, 2.2); way = np.where(is_road, way * (1 - is_thin) + fall * is_thin, way)
way /= np.maximum(np.hypot(*way), 1e-6)
off_kerb = np.stack(np.gradient(nd.gaussian_filter(nd.distance_transform_edt(is_road) - nd.distance_transform_edt(~is_road), 1.5))[::-1]); off_kerb /= np.maximum(np.hypot(*off_kerb), 1e-6)
_, (dr, dc) = nd.distance_transform_edt(to_drain, return_indices=True)
spots = np.zeros((rows, columns, 2))
for x, z in drains: spots[cell_at(x, z)] = x, z
towards = np.stack([spots[dr, dc, 0] - xs[None], spots[dr, dc, 1] - zs[:, None]])
to_grate = np.hypot(*towards)
near = np.clip(3 - to_grate, 0, 1)
at_kerb = np.clip(1.5 - inward, 0, 1) * is_road
way -= off_kerb * np.minimum((way * off_kerb).sum(0), 0) * at_kerb
way = smooth_course(way, much * is_road + 1e-3, 1)
way = np.where(in_band, way[:, r, c], way)
way = np.where(fan > .02, fan_course, way)
length = np.where(fan > .02, .8, .42 + .58 * pace)
# in the maps for leaves and whirls its length from .42 to 1 is the pace, and within 3 metres of a grate a third of the distance to it
flow = way * length * (1 - near) + towards / 3 * near
flow = np.stack([part.reshape(rows // 2, 2, columns // 2, 2).mean((1, 3)) for part in flow])
# waters that meet cancel each other, and what is shorter than .42 would be taken for a whirl
flow *= np.where(near.reshape(rows // 2, 2, columns // 2, 2).max((1, 3)) > 0, 1, np.maximum(.42 / np.maximum(np.hypot(*flow), 1e-6), 1))

# seconds down to the drain and metres across the flow, on the same cells
course = way * (1 - near) + towards / np.maximum(to_grate, .3) * near
speed = find_speed(nd.grey_dilation(amount.reshape(rows, columns), size=(3, 3)) * cell ** 2, .9, nd.gaussian_filter(np.maximum(steep, 0).reshape(rows, columns), 2))
speed = np.where(in_band, speed[r, c], speed); speed = np.where(fan > .02, fan_speed, speed)
speed = np.exp(nd.gaussian_filter(np.log(speed), 1))
running = np.maximum(np.where(in_band, stream[r, c], stream), fan)
heavy = (running + .06) * np.clip(asphalt + paving, 0, 1) + 2e-4
def to_squares(values): return values[1:-1, 1:-1].reshape(rows // 2 - 1, 2, columns // 2 - 1, 2).sum((1, 3))
mass = to_squares(heavy); mean = np.stack([to_squares(part * heavy) for part in course])
mean /= np.maximum(np.hypot(*mean), 1e-9)
pace = to_squares(speed * heavy) / mass
# the course itself bends and quickens softly, or it would tear where a slow sheet meets a fast stream
is_seen = (to_squares(is_road * 1.) > 1.2) | (to_squares(running) > .4)
counts = np.where(is_seen, mass, mass * .02)
soft_pace = np.exp(nd.gaussian_filter(np.log(pace) * counts ** 2, 1.5) / nd.gaussian_filter(counts ** 2, 1.5))
soft_mean = np.where(to_squares(fan) > 1, mean, smooth_course(mean, counts, 1))
late, off, wrong = solve_course(soft_mean, soft_pace, counts)
trust = find_trust(np.round(late / seconds * 256) / 256, np.round(off / metres * 256) / 256, mean, pace, is_seen)
wheels = nearest_wheels(json.loads((data / 'parked-cars.json').read_text(encoding='utf8'))['cars'], axles, (xs[::2] + xs[1::2]) / 2, (zs[::2] + zs[1::2]) / 2)

def byte(values, low_high): return np.round((np.clip(values, *low_high) - low_high[0]) / (low_high[1] - low_high[0]) * 255).astype(np.uint8)
hard = np.clip(asphalt + paving + soil, 0, 1)
# the strip begins on the road, where the shader takes nothing off, so that it is whole right at the kerb
# a fan runs over the stone, so the map tells of the footway itself there
crosses = in_band & (fan > .3) & (puddle < -.01)
puddle, flood = np.where(crosses, own_puddle, puddle), np.where(crosses, np.clip(flood - height + street_level, *flood_range), flood)
told = np.where(in_band & ~crosses, stream[r, c], np.maximum(stream, fan * .8))
puddle_byte = byte(puddle, puddle_range)
in_strip = (in_band & ~crosses) | (is_road & (nd.distance_transform_edt(is_road) * cell < beyond) & (to_step < to_level))
Image.fromarray(np.dstack([puddle_byte, byte(flood, flood_range), (np.where(in_strip, 128, 0) + byte(told, (0, 1)) // 2).astype(np.uint8)])).save(data / 'water-ground.png', optimize=True)
Image.fromarray(np.dstack([byte(flow[0], (-1, 1)), byte(flow[1], (-1, 1)), byte(mud.reshape(rows // 2, 2, columns // 2, 2).mean((1, 3)), (0, 1))])).save(data / 'water-flow.png', optimize=True)
def turning(values, whole): return (np.round(np.mod(values / whole, 1) * 256).astype(int) % 256).astype(np.uint8)
# no transparency, which browsers may multiply in: the way to the wheels is a picture of its own beside the first
Image.fromarray(np.hstack([np.dstack([turning(late, seconds), turning(off, metres), byte(trust, (0, 1))]), np.dstack([byte(wheels[0], (-wheel_reach, wheel_reach)), byte(wheels[1], (-wheel_reach, wheel_reach)), np.zeros(late.shape, np.uint8)])])).save(data / 'water-course.png', optimize=True)
np.savez_compressed(plan + '.npz', late=late, off=off, wrong=wrong, course=mean, speed=pace, mass=mass, stream=told, puddle=puddle, fan=fan, road=is_road, drains=np.array(drains), steep=np.maximum(steep, 0).reshape(rows, columns)) if plan else None

inside = (np.abs(xs)[None] < half_x - 10) & (np.abs(zs)[:, None] < half_z - 10) & is_road
for full in (.15, .38, .6, .75, 1): print('puddles', full, 'cover', round(float((puddle[inside] > (1 - full) * .024 - .001).mean()) * 100, 1), '% of the asphalt')
for deep_flood in (.02, .05, .1, .15): print('flood', deep_flood, 'covers', round(float((flood[inside] + deep_flood > 0).mean()) * 100, 1), '% of the asphalt, mean depth cm', round(float(np.maximum(flood[inside] + deep_flood, 0).mean()) * 100, 1))
print('deepest puddle cm', round(float(puddle[inside].max()) * 100, 1), 'sizes kB', [(data / name).stat().st_size // 1024 for name in ('water-ground.png', 'water-flow.png', 'water-course.png', 'drains.json')])
if plan:
    tone = np.dstack([200 - 90 * asphalt + 30 * paving, 205 - 90 * asphalt + 20 * paving, 185 - 70 * asphalt + 20 * paving])
    def lay(share, colour): return tone * (1 - share[..., None]) + np.array(colour) * share[..., None]
    tone = lay(np.clip(flood + .1, 0, .1) * 6 * hard, (120, 170, 230)); tone = lay(stream * .9, (30, 60, 200)); tone = lay(np.clip((puddle - .012) * 200, 0, 1) * hard, (0, 30, 110))
    picture = Image.fromarray(np.clip(tone, 0, 255).astype(np.uint8)); pen = ImageDraw.Draw(picture)
    for i, (x, z) in enumerate(drains):
        r, c = cell_at(x, z); pen.ellipse([c - 3, r - 3, c + 3, r + 3], fill=(230, 40, 30) if i >= len(known) else (240, 180, 0))
    picture.save(plan)
