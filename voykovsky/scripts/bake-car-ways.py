"""Work out where cars drive from the roads, the asphalt and the parked cars; run after bake-parked-cars.py: python scripts/bake-car-ways.py [--place folder] [--out folder] [--overview picture.png]

public/data/car-ways.json holds the ways as they are drawn into snow, slush and dirt, public/data/car-network.json the same ways as a net for moving cars.
A way is the middle line between the two wheels of a side. Lanes follow the roads and make room for parked cars, bends join them at every junction, and asphalt no road line reaches gets ways of its own.
Where cars drove is NOT observed: it follows from the space that is free.
"""
import argparse, json, math, os, sys, time
import numpy as np, shapely, shapely.ops
from PIL import Image, ImageDraw
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy.linalg import solveh_banded
from scipy.ndimage import distance_transform_edt, gaussian_filter, grey_erosion, grey_opening, label, map_coordinates
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
from skimage.graph import MCP_Geometric
from derived_place import DerivedPlace, add_place_options

began = time.time()
def clock(): return f'{time.time() - began:.0f} s'
rng = np.random.default_rng(47)
parser = argparse.ArgumentParser(); add_place_options(parser)
parser.add_argument('--out', help='folder with the results of bake-area.py and bake-parked-cars.py, public/data of the place by default')
parser.add_argument('--drive', help='asphalt for cars and road lines, from bake-area.py, data/baked/drive.json of the place by default')
parser.add_argument('--overview', help='picture of the result')
parser.add_argument('--tracks', action='store_true', help='only the tracks that are drawn: cars do not swing apart for a short gap between parked cars, and no turn is tighter than people drive')
options = parser.parse_args()
place_here = DerivedPlace(options.place, options.out, options.osm); options.out = place_here.out; options.drive = options.drive or place_here.baked / 'drive.json'
area = json.load(open(os.path.join(options.out, 'area.json'), encoding='utf8'))
cars = json.load(open(os.path.join(options.out, 'parked-cars.json')))['cars']
ground = json.load(open(options.drive))

# metres: middle of a car to the middle of its wheels, and from there to the outer edge of the tyre
half_track, half_tyre = .82, .11
# metres the middle of a moving car keeps from kerbs, from walls and posts, and from parked cars: wheels plus 0.4
keep = dict(kerb=half_track + half_tyre + .02, solid=1.2, car=half_track + half_tyre + .4)
# never closer than this, even where it is tight
least = dict(kerb=.78, solid=.95, car=1.08)
pace = .5
margin = 8
half_x, half_z = area['halfX'] + margin, area['halfZ'] + margin
world, seen = box(-half_x, -half_z, half_x, half_z), box(-area['halfX'], -area['halfZ'], area['halfX'], area['halfZ'])
# the order matches parkedVehicles in src/geometry/parked-vehicles.ts
bodies = [(4.15, 1.76), (4.68, 1.80), (4.6, 1.87), (4.95, 1.93), (4.62, 1.80), (3.62, 1.64), (5.35, 2.0), (3.97, 1.72), (4.52, 1.78), (4.4, 1.8), (4.12, 1.62), (4.25, 1.7), (4.34, 1.82), (5.35, 2.0), (4.36, 1.94)]
def footprint(x, z, dx, dz, length, width): return Polygon([(x + dx * a - dz * b, z + dz * a + dx * b) for a, b in ((-length / 2, -width / 2), (length / 2, -width / 2), (length / 2, width / 2), (-length / 2, width / 2))])
car_shapes = [footprint(x, z, math.cos(a), -math.sin(a), *bodies[body]) for x, z, a, body, *_ in cars]
car_tree = STRtree(car_shapes)

# ---------- what stands in the way
street = area['street']
def corner(p, end, k):
    points = area['buildings'][p['building']]['rings'][end['ring']]['points']
    return LineString([points[end['edge']], points[(end['edge'] + 1) % len(points)]]).interpolate(end['at'][k]).coords[0]
passages = unary_union([Polygon([corner(p, end, k) for end in p['ends'] for k in (0, 1)]).convex_hull.buffer(.3) for p in area['passages']])
buildings = unary_union([Polygon(b['rings'][0]['points'], [r['points'] for r in b['rings'][1:]]).buffer(0) for b in area['buildings']]).difference(passages)
roomy = {'kiosk', 'press-kiosk', 'ticket-kiosk', 'bus-shelter', 'glass-shelter', 'arched-shelter', 'helsinki-shelter', 'tram-shelter', 'waste-shelter', 'waste-yard', 'garage', 'toilet', 'stele'}
# railings of bridges stand above the roads that run below; the kerbs keep cars on a bridge
solids = [buildings, *[LineString(b['points']) for b in street['barriers'] if not b.get('onDeck')], *[LineString(h) for h in street['hedges']], *[LineString(s) if len(s) == 2 else Polygon(s) for s in street['solids'] + street['screens']],
          *[Polygon(p['outline']) for p in street['pavilions']], *[Point(t[1], t[2]).buffer(.2) for t in area['trees']], *[Point(l[0], l[1]).buffer(.15) for l in area['lamps']], *[Point(b[0], b[1]).buffer(.6) for b in area['benches']],
          *[Point(x, z).buffer(1.6 if kind in roomy else .3) for kind, x, z, *_ in street['objects']], *[Point(c[0], c[1]).buffer(c[2]) for c in street['columns']]]
drive = unary_union([Polygon(rings[0], rings[1:]) for rings in ground['drive']])
if not ground['roads']:
    # a place without roads has no cars that move
    for name, empty in (('car-ways.json', []), ('car-network.json', dict(ways=[], crossings=[], people=[], rails=[]))): json.dump(empty, open(place_here.out / name, 'w'), separators=(',', ':'))
    print('no roads here'); sys.exit()
roads = [(LineString(r['points']).intersection(world), r) for r in ground['roads']]
roads = [(part, r) for l, r in roads for part in getattr(l, 'geoms', [l]) if part.geom_type == 'LineString' and part.length > 1]
# roads carry on over the edge of the area
drive = unary_union([drive, unary_union([l.buffer(r['width'] / 2) for l, r in roads]).difference(seen.buffer(-.5))])
# and the avenue below the bridges, where the asphalt ends askew
avenue_ends = box(*place_here.derived['carWays']['avenueEnds']) if 'carWays' in place_here.derived else Polygon()
def beyond(p, q): d = np.subtract(q, p) / math.dist(p, q); return LineString([p, q + d * 20])
drive = unary_union([drive, *[beyond(c[i], c[k]).buffer(r['width'] / 2) for l, r in roads if r['kind'] == 'primary' for c in [np.array(l.coords)] for i, k in ((-2, -1), (1, 0)) if seen.contains(Point(c[k])) and avenue_ends.contains(Point(c[k]))]])
shapely.prepare(drive)

# ---------- fields: metres of room around a place
fine = .15
size = (round(2 * half_z / fine), round(2 * half_x / fine))
place = from_origin(-half_x, -half_z, fine, -fine)
def paint(shapes, all_touched=False): return rasterize([s for s in shapes if not s.is_empty], out_shape=size, transform=place, all_touched=all_touched, dtype='uint8').astype(bool)
def room(blocked): return (np.full(size, 99., 'float32') if not blocked.any() else (distance_transform_edt(~blocked) * fine - fine / 2).astype('float32'))
fields = dict(kerb=room(~paint([drive])), solid=room(paint(solids, True)), car=room(paint(car_shapes)))
spare = np.minimum.reduce([fields[k] - keep[k] for k in fields])
spare_least = np.minimum.reduce([fields[k] - least[k] for k in fields])
spare_empty = np.minimum(fields['kerb'] - keep['kerb'], fields['solid'] - keep['solid'])
def read(field, points):
    points = np.asarray(points)
    return map_coordinates(field, [(points[..., 1] + half_z) / fine - .5, (points[..., 0] + half_x) / fine - .5], order=1, mode='nearest')
def slope(field, points):
    d = .3
    return np.stack([read(field, points + [d, 0]) - read(field, points - [d, 0]), read(field, points + [0, d]) - read(field, points - [0, d])], -1) / (2 * d)

# ---------- lines
def resample(points, step=pace):
    line = LineString(points); n = max(int(round(line.length / step)), 2)
    return shapely.get_coordinates(shapely.line_interpolate_point(line, np.linspace(0, line.length, n + 1)))
def lengths(points): return np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
def smooth(target, weight, stiff):
    """The line closest to target that bends little; weight says how much each point counts"""
    n = len(target)
    if n < 4: return target.copy()
    d = np.zeros((3, n)); d[2] = weight
    for shift, value in ((0, 1.), (1, -2.), (2, 1.)): d[2, shift:n - 2 + shift] += stiff * value * value
    for shift in (0, 1): d[1, 1 + shift:n - 1 + shift] += stiff * -2.
    d[0, 2:] += stiff
    return solveh_banded(d, (target.T * weight).T)
def tangents(p): t = np.gradient(p, axis=0); return t / np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
def aside_of(p): t = tangents(p); return np.stack([-t[:, 1], t[:, 0]], -1)
def bend(p):
    t = tangents(p); turn = np.gradient(np.unwrap(np.arctan2(t[:, 1], t[:, 0])))
    return np.abs(turn) / np.maximum(np.linalg.norm(np.gradient(p, axis=0), axis=1), 1e-9)
def ease(points, rounds=40, pull=.02, stiff=60):
    """Round the corners of a mapped line as far as the kerbs allow"""
    first = resample(points); p = first.copy()
    for _ in range(rounds):
        short = np.clip(.15 - read(spare_empty, p), 0, 1.2)
        target = np.where(short[:, None] > 0, p + slope(spare_empty, p) * short[:, None], first)
        weight = np.where(short > 0, .5, pull); weight[[0, -1]] = 1e5; target[[0, -1]] = first[[0, -1]]
        p = .5 * p + .5 * smooth(target, weight, stiff)
    return resample(p)

# ---------- the net of roads
class Edge:
    def __init__(self, points, road):
        self.points, self.width, self.kind, self.one_way = points, road['width'], road['kind'], bool(road.get('isOneWay'))
        self.is_aisle = road.get('service') == 'parking_aisle'
        self.is_yard = self.kind in ('service', 'extra')
        self.lanes = 1 if self.is_yard else max(road.get('lanes') or (1 if self.width < 5.4 else 2), 1)
        self.lines = []
def key(p): return (round(p[0], 1), round(p[1], 1))
def cut_at_nodes(found):
    """Split lines where they meet and join the pieces between that carry on alike"""
    merged = unary_union([l for l, _ in found]); groups, count = {}, {}
    for piece in getattr(merged, 'geoms', [merged]):
        middle = piece.interpolate(.5, normalized=True); r = min(found, key=lambda f: f[0].distance(middle))[1]
        groups.setdefault((r['kind'], round(r['width'], 1), bool(r.get('isOneWay')), r.get('lanes'), r.get('service') == 'parking_aisle'), (r, []))[1].append(list(piece.coords))
        for end in (piece.coords[0], piece.coords[-1]): count[key(end)] = count.get(key(end), 0) + 1
    result = []
    for r, left in groups.values():
        while left:
            points, grown = left.pop(), True
            while grown:
                grown = False
                for i, c in enumerate(left):
                    if count[key(points[-1])] == 2 and key(c[0]) == key(points[-1]): points = points + c[1:]
                    elif count[key(points[0])] == 2 and key(c[-1]) == key(points[0]): points = c[:-1] + points
                    elif r.get('isOneWay'): continue
                    elif count[key(points[-1])] == 2 and key(c[-1]) == key(points[-1]): points = points + c[::-1][1:]
                    elif count[key(points[0])] == 2 and key(c[0]) == key(points[0]): points = c[::-1][:-1] + points
                    else: continue
                    left.pop(i); grown = True; break
            result.append((points, r))
    return result

# ---------- asphalt that no road line reaches: ways to its far ends, one after the other
coarse = 3  # cells of the fine grid
cell = fine * coarse
room_here = np.clip(spare, 0, None)[::coarse, ::coarse]
open_here = (spare[::coarse, ::coarse] > 0) & paint([seen.buffer(-1)])[::coarse, ::coarse]
def cells(points): return np.stack([(points[:, 1] + half_z) / cell - .5, (points[:, 0] + half_x) / cell - .5], -1).round().astype(int).clip(0, np.array(open_here.shape) - 1)
def metres(rows): return np.stack([(rows[:, 1] + .5) * cell - half_x, (rows[:, 0] + .5) * cell - half_z], -1)
line_cells = np.zeros(open_here.shape, bool)
for l, _ in roads: c = cells(resample(l.coords, .3)); line_cells[c[:, 0], c[:, 1]] = True
cost = np.where(open_here, 1 + .8 / (room_here + .25), -1.)
cost[line_cells] = np.maximum(cost[line_cells], 1.)  # road lines may run where a car stands now
off_road = ~paint([l.buffer(min(r['width'], 14) / 2 + .8) for l, r in roads])[::coarse, ::coarse]
# asphalt of the avenue between its lanes is no yard, lanes there are mapped
given_up = paint([l.buffer(28) for l, r in roads if r['kind'] in ('primary', 'primary_link')])[::coarse, ::coarse]
own_reach = 2.6
def find_lonely(smallest):
    """Open places that lie further from every way than a car is wide, the largest first"""
    marks, n = label(open_here & off_road & ~given_up & (distance_transform_edt(~line_cells) * cell > own_reach), np.ones((3, 3)))
    sizes = np.bincount(marks.ravel(), minlength=n + 1) * cell * cell; sizes[0] = 0
    return [np.argwhere(marks == i) for i in np.argsort(-sizes) if sizes[i] > smallest]
def search_from(starts): search = MCP_Geometric(cost, fully_connected=True); return search, search.find_costs(starts)[0]
def farthest(search, total, spot):
    each = total[spot[:, 0], spot[:, 1]]; each = np.where(np.isfinite(each), each, -1)
    return np.array(search.traceback(tuple(spot[each.argmax()]))) if each.max() >= 0 else None
long_roads = [l for kind in sorted({r['kind'] for _, r in roads}) for m in [shapely.ops.linemerge([l for l, r in roads if r['kind'] == kind])] for l in getattr(m, 'geoms', [m])]
road_tree = STRtree(long_roads)
def strip_ways(spot):
    """A lane for each road beside which a part of the open place is a strip, and the cells it serves"""
    if len(spot) * cell * cell < strip['shortest']: return []
    whose = road_tree.query_nearest(shapely.points(metres(spot)), all_matches=False)[1]
    return [(lane, spot[whose == k]) for k in np.unique(whose) for lane in [strip_way(spot[whose == k], long_roads[k])] if lane]
def strip_way(spot, nearest):
    """A lane along a strip beside a road, in its direction of travel, that leaves the road and comes back to it at a flat angle; None where the place is no strip"""
    if len(spot) * cell * cell < strip['shortest']: return None
    points = metres(spot)
    along = shapely.line_locate_point(nearest, shapely.points(points)); foot = shapely.get_coordinates(shapely.line_interpolate_point(nearest, along)); ahead = shapely.get_coordinates(shapely.line_interpolate_point(nearest, np.minimum(along + .5, nearest.length))) - shapely.get_coordinates(shapely.line_interpolate_point(nearest, np.maximum(along - .5, 0)))
    ahead /= np.maximum(np.linalg.norm(ahead, axis=1, keepdims=True), 1e-9); right = ((points - foot) * np.stack([-ahead[:, 1], ahead[:, 0]], -1)).sum(1)
    side = 1 if np.median(right) > 0 else -1; near_line = (right * side > 0) & (np.abs(right) < strip['deepest']) & (np.linalg.norm(points - foot, axis=1) < np.abs(right) + .5)
    if near_line.mean() < .8: return None
    # the middle of the strip at every metre of the road
    along, right = along[near_line], right[near_line]; bins = np.arange(along.min(), along.max(), 1.)
    if len(bins) < strip['shortest']: return None
    which = np.digitize(along, bins) - 1; count = np.bincount(which, minlength=len(bins)); has = count > 0
    if has.mean() < .85: return None
    off = gaussian_filter(np.interp(np.arange(len(bins)), np.flatnonzero(has), np.bincount(which, right, len(bins))[has] / count[has]), 5, mode='nearest')
    centre = shapely.get_coordinates(shapely.line_interpolate_point(nearest, bins + .5)); p = resample(centre + aside_of(centre) * off[:, None])
    # the road is on the left of the driver
    if side < 0: p = p[::-1]
    ahead, trim = side, int(strip['trim'] / pace); p = p[trim:-trim]
    feet = []
    for q, way in ((p[0], -ahead), (p[-1], ahead)):
        s = nearest.project(Point(q)) + way * 2.3 * nearest.distance(Point(q)); foot = np.array(nearest.interpolate(np.clip(s, 0, nearest.length)).coords[0])
        feet.append(foot if 0 < s < nearest.length and read(spare, resample([q, foot])).min() > -.1 else None)
    return None if feet[0] is None and feet[1] is None else (p, feet)
# metres: the shortest strip worth a lane, how far from the road line it may lie, and what is left for driving in and out at each end
strip = dict(shortest=18, deepest=14, trim=4)
extras = []
for _ in range(30):
    spots = find_lonely(20)
    if not spots: break
    search, total = search_from(np.argwhere(line_cells & (cost > 0)))
    for spot in spots:
        lanes = strip_ways(spot)
        for lane, served in lanes:
            points = np.array([q for q in (lane[1][0], *lane[0], lane[1][1]) if q is not None]); c = cells(resample(points, .3)); line_cells[c[:, 0], c[:, 1]] = True
            extras.append((points, lane[1]))
            # one lane is enough for a strip
            given_up[served[:, 0], served[:, 1]] = True
        if lanes: continue
        path = farthest(search, total, spot); joins = path is not None
        # it starts at the last way that it meets, which may be one of this round
        if joins: path = path[np.flatnonzero(line_cells[path[:, 0], path[:, 1]]).max():]
        else:
            # a place of its own: the longest way across it
            far = farthest(*search_from([spot[0]]), spot)[-1]; path = farthest(*search_from([far]), spot)
        # nobody turns square into a narrow strip beside the road
        if len(path) * cell < 9: given_up[spot[:, 0], spot[:, 1]] = True; continue
        line_cells[path[:, 0], path[:, 1]] = True
        extras.append((metres(path), joins))
def follows(a, b):
    """Whether a car can go straight on from the end of one strip to the start of the next"""
    (p, (_, p_foot)), (q, (q_foot, _)) = a, b; inner, other = p[-2 if p_foot is not None else -1], q[1 if q_foot is not None else 0]; way = other - inner; far = math.hypot(*way)
    return 1 < far < 40 and way @ (inner - p[len(p) // 2]) > .9 * far * math.dist(inner, p[len(p) // 2]) and read(spare, resample([inner, other])).min() > -.1
def merge_strips(strips):
    """Strips in one line become one, instead of leaving the road and coming back at once"""
    for i, a in enumerate(strips):
        for j, b in enumerate(strips):
            if i == j or not follows(a, b): continue
            one = np.concatenate([a[0][:-1] if a[1][1] is not None else a[0], b[0][1:] if b[1][0] is not None else b[0]])
            return merge_strips([s for k, s in enumerate(strips) if k not in (i, j)] + [(one, [a[1][0], b[1][1]])])
    return strips
extras = [e for e in extras if not isinstance(e[1], list)] + merge_strips([e for e in extras if isinstance(e[1], list)])
extra_road = dict(kind='extra', width=4.2)
def split_nearest(point):
    """Cut the line nearest to a point there, and return the place on it"""
    i = min(range(len(all_lines)), key=lambda i: all_lines[i][0].distance(Point(point))); nearest, r = all_lines.pop(i)
    s = nearest.project(Point(point)); foot = tuple(np.round(nearest.interpolate(s).coords[0], 3)); coords = list(nearest.coords); at = [nearest.project(Point(c)) for c in coords]
    halves = [c for c, a in zip(coords, at) if a < s - .3] + [foot], [foot] + [c for c, a in zip(coords, at) if a > s + .3]
    all_lines.extend((LineString(c), r) for c in halves if len(c) > 1)
    return foot
all_lines = list(roads)
for points, joins in extras:
    line = LineString(points).simplify(.35)
    if isinstance(joins, list):
        coords = list(line.coords)
        for end, foot in zip((0, -1), joins):
            if foot is not None: coords[end] = split_nearest(foot)
        all_lines.append((LineString(coords), dict(extra_road, isOneWay=True))); continue
    if joins:
        # start exactly on the line it leaves
        foot = split_nearest(points[0])
        rest = [c for c in line.coords[1:] if math.dist(foot, c) > 1.5]
        if not rest: continue
        line = LineString([foot, *rest])
    # the bumper stops before the kerb
    if line.length > 9: line = shapely.ops.substring(line, 0, line.length - 1.2)
    all_lines.append((line, extra_road))
print(clock(), 'ways of their own', len(extras), 'metres', round(sum(LineString(p).length for p, _ in extras)), flush=True)
edges = [Edge(p, r) for p, r in cut_at_nodes(all_lines) if LineString(p).length > .6]

print(clock(), 'edges', len(edges), flush=True)

# ---------- lanes along every edge, aside of what stands there
sides = np.arange(-7, 7.01, .1)
def walk_between(line, edge):
    """The easiest offset at every point of the line, and how far the free space around it reaches"""
    n, m = len(line), len(sides)
    slack = read(spare, line[:, None] + aside_of(line)[:, None] * sides[None, :, None]); limit = max(edge.width / 2 + (1.5 if edge.is_yard else .3), 1.2)
    blocked = (np.abs(sides)[None] > limit) | (np.abs(sides)[None] > .75 / np.maximum(bend(line), 1e-3)[:, None] + .5)
    price = .06 * sides[None] ** 2 + np.where(slack < 0, .6 + 14 * np.clip(-slack, 0, 1.5), .25 * np.clip(.25 - slack, 0, 1)) + np.where(blocked, 60, 0)
    best, back, moves = price[0].copy(), np.zeros((n, m), int), np.arange(-2, 3)
    for i in range(1, n):
        tries = np.stack([np.roll(best, k) + .35 * k * k + np.where((np.arange(m) - k < 0) | (np.arange(m) - k >= m), 1e6, 0) for k in moves])
        pick = tries.argmin(0); best = tries[pick, np.arange(m)] + price[i]; back[i] = np.arange(m) - moves[pick]
    middle = np.zeros(n, int); middle[-1] = best.argmin()
    for i in range(n - 1, 0, -1): middle[i - 1] = back[i, middle[i]]
    low, high, usable = np.zeros(n), np.zeros(n), (slack >= 0) & ~blocked
    for i, a in enumerate(middle):
        b = a
        if usable[i, a]:
            while a > 0 and usable[i, a - 1]: a -= 1
            while b < m - 1 and usable[i, b + 1]: b += 1
        low[i], high[i] = sides[a], sides[b]
    # where it is tight all follow the middle; where nothing fits the lanes keep their places, and are cut later
    is_closed = read(spare_least, line + aside_of(line) * sides[middle][:, None]) < 0; low[is_closed], high[is_closed] = -limit, limit
    return sides[middle], low, high
def noise(n, strong):
    """Soft wandering: nobody drives like a ruler"""
    s = np.arange(n) * pace
    return strong * sum(math.sqrt(length / 40) * np.sin(2 * math.pi * s / (length * rng.uniform(.85, 1.15)) + rng.uniform(0, 6.28)) for length in (13, 24, 41))
def held(target, low, high, stiff):
    """A soft line near target that stays between low and high"""
    aim, weight = target.clip(low, high), np.full(len(target), .02)
    for _ in range(12):
        x = smooth(aim, weight, stiff); is_out = (x < low - .02) | (x > high + .02)
        if not is_out.any(): break
        aim = np.where(is_out, x.clip(low, high), aim); weight = np.where(is_out, np.minimum(weight * 6, 60), weight)
    return x
# metres between the middles of two cars that pass each other
spacing = 2.5
# points of a line: the shortest stretch on which two lanes part, and how early they come together; and how softly lanes swing
calm = dict(together=round(45 / pace) | 1, early=round(9 / pace) | 1, stiff=2500) if options.tracks else dict(together=29, early=9, stiff=60)
# metres: the tightest turn
tightest_turn = 4.2 if options.tracks else 3.6
for edge in edges:
    line = edge.line = ease(edge.points); n, count = len(line), edge.lanes; middle, low, high = walk_between(line, edge)
    lane_width = (edge.width - .6) / count; offsets = (np.arange(count) - (count - 1) / 2) * lane_width; gap = min(spacing, lane_width)
    if count == 1: found = [held(middle + noise(n, .1), np.minimum(low, middle), np.maximum(high, middle), 40)]
    else:
        # how many lanes fit side by side; a gap between parked cars that is too short to use counts as closed
        fits = np.minimum(np.floor((high - low) / gap + 1e-6) + 1, count)
        fits = grey_erosion(grey_opening(np.pad(fits, 160, mode='edge'), min(calm['together'], max(n // 2 * 2 - 1, 1))), calm['early'])[160:-160]
        wanted = np.zeros((count, n))
        for i in range(n):
            k = int(fits[i]); group = np.arange(count) * k // count
            x = np.array([np.clip(0, low[i], high[i])]) if k == 1 else np.array([offsets[group == g].mean() for g in range(k)])
            for g in range(k): x[g] = max(x[g], low[i] if g == 0 else x[g - 1] + gap)
            for g in range(k - 1, -1, -1): x[g] = min(x[g], high[i] if g == k - 1 else x[g + 1] - gap)
            wanted[:, i] = x[group]
        shared = noise(n, .05)
        found = [held(wanted[k] + shared + noise(n, .07) * (fits > 1), np.minimum(low, wanted[k]), np.maximum(high, wanted[k]), calm['stiff']) for k in range(count)]
    # aside_of points to the right, where the lanes of the way ahead lie
    edge.lines = [dict(points=line + aside_of(line) * offset[:, None], forward=edge.one_way or count == 1 or offsets[k] > 0, both=count == 1 and not edge.one_way, order=abs(offsets[k]), edge=edge, cut=[0, 0]) for k, offset in enumerate(found)]

print(clock(), 'lanes', flush=True)

# ---------- junctions: ends that lie close together
ends = [(e, side) for e in edges for side in (0, 1)]
parent = list(range(len(ends)))
def root(i):
    while parent[i] != i: i = parent[i]
    return i
for i, (e, side) in enumerate(ends):
    for j, (other, its) in enumerate(ends[:i]):
        if np.linalg.norm(e.line[-side] - other.line[-its]) < .8: parent[root(i)] = root(j)
meeting = {}
for i in range(len(ends)): meeting[root(i)] = meeting.get(root(i), 0) + 1
joined_ends = [meeting[root(i)] > 1 for i in range(len(ends))]
for i, e in enumerate(edges):
    # a very short piece belongs to its junction
    e.swallowed = len(e.line) * pace < 6 and joined_ends[2 * i] and joined_ends[2 * i + 1]
    if e.swallowed: parent[root(2 * i)] = root(2 * i + 1)
junctions = {}
for i, (e, side) in enumerate(ends):
    if not e.swallowed: junctions.setdefault(root(i), []).append((e, side))
degree = {(id(e), side): len(group) for group in junctions.values() for e, side in group}
def seen_from(points, side): return points if side == 0 else points[::-1]
def curves(p0, t0, p1, t1, handle):
    """Bezier curves from one place to many others, each with its own handle"""
    reach = (np.linalg.norm(p1 - p0, axis=1) * handle)[:, None, None]; s = np.linspace(0, 1, 25)[None, :, None]; p1, t1 = p1[:, None], t1[:, None]
    return (1 - s) ** 3 * p0 + 3 * s * (1 - s) ** 2 * (p0 + t0 * reach) + 3 * s * s * (1 - s) * (p1 - t1 * reach) + s ** 3 * p1
def tightest(p):
    step = np.diff(p, axis=1); angle = np.unwrap(np.arctan2(step[..., 1], step[..., 0]), axis=1); long = np.linalg.norm(step, axis=2)
    return (np.abs(np.diff(angle, axis=1)) / np.maximum((long[:, 1:] + long[:, :-1]) / 2, 1e-9)).max(1)
def join(source, s_side, target, t_side):
    """The gentlest curve from one lane into another that keeps off kerbs and cars"""
    into, out = seen_from(source['points'], s_side), seen_from(target['points'], t_side); t_in, t_out = -tangents(into), tangents(out); best = None
    most = [min(len(p) - 1, max((len(p) - 1) // 2, 3), 36) for p in (into, out)]
    ends_at, handles = (g.ravel() for g in np.meshgrid(np.arange(0, most[1] + 1, 2), (.33, .4, .5), indexing='ij'))
    for a in range(0, most[0] + 1, 2):
        gap = out[ends_at] - into[a]
        good = (a + ends_at >= 3) & (gap @ t_in[a] >= 0) & ((gap * t_out[ends_at]).sum(1) >= 0) & ((gap * gap).sum(1) >= .6)
        if not good.any(): continue
        b = ends_at[good]; p = curves(into[a], t_in[a], out[b], t_out[b], handles[good]); k = tightest(p); tight = np.clip(-read(spare, p), 0, 2)
        price = 60 * np.maximum(k - 1 / 6.5, 0) + 4 * k + 9 * tight.max(1) + 3 * tight.mean(1) + .012 * (a + b); i = int(price.argmin())
        if best is None or price[i] < best[0]: best = (float(price[i]), a, int(b[i]), p[i], float(k[i]))
    return best
def turn_between(a, b): return (b['heading'] - a['heading'] + 2 * math.pi) % (2 * math.pi) - math.pi  # 0 straight on, positive to the right
bends, refused = [], []
for group in junctions.values():
    if len(group) < 2: continue
    arms = []
    for e, side in group:
        out = seen_from(e.line, side); far = out[min(len(out) - 1, 14)] - out[0]
        arms.append(dict(id=(id(e), side), side=side, heading=math.atan2(far[1], far[0]), leaving=sorted((l for l in e.lines if l['both'] or l['forward'] == (side == 0)), key=lambda l: l['order']), coming=sorted((l for l in e.lines if l['both'] or l['forward'] == (side == 1)), key=lambda l: l['order'])))
    done = set()
    for a in arms:
        for b in arms:
            if a is b or not a['coming'] or not b['leaving']: continue
            turn = turn_between(a, b)
            if abs(turn) > math.radians(150): continue
            both = a['coming'][0]['both'] and b['leaving'][0]['both']; pair = frozenset((a['id'], b['id']))
            if both and pair in done: continue
            done.add(pair)
            n, m = len(a['coming']), len(b['leaving'])
            # where two roads run into one, the wider or straighter one keeps the lanes and the other joins at the edge
            def rank(x, y): return (-len(x['coming']) - len(y['leaving']), abs(turn_between(x, y)))
            others = [(x, b) for x in arms if x is not b and x['coming'] and abs(turn_between(x, b)) < math.radians(28)] + [(a, y) for y in arms if y is not a and y['leaving'] and abs(turn_between(a, y)) < math.radians(28)]
            if abs(turn) < math.radians(28) and any(rank(*other) < rank(a, b) for other in others): pairs = [(n - 1, m - 1)]
            elif abs(turn) < math.radians(28): pairs = sorted({(k, min(k, m - 1)) for k in range(n)} | {(min(k, n - 1), k) for k in range(m)})
            else: pairs = [(n - 1, m - 1) if turn > 0 else (0, 0)]
            for i, j in pairs:
                source, target = a['coming'][i], b['leaving'][j]; got = join(source, a['side'], target, b['side']); where = tuple(float(v) for v in np.round(seen_from(source['points'], a['side'])[0], 1))
                if got is None: refused.append((where, round(math.degrees(turn)), 'no curve')); continue
                _, x, y, p, k = got; tight = [name for name in fields if read(fields[name], p).min() < least[name]]
                if tight or k > 1 / tightest_turn: refused.append((where, round(math.degrees(turn)), f"{'+'.join(tight) or 'too tight'}, radius {1 / max(k, 1e-3):.1f}")); continue
                bends.append(dict(points=p, turn=turn, ends=((source, a['side'], x), (target, b['side'], y)), radius=1 / max(k, 1e-3), both=both))
print(clock(), 'bends', len(bends), flush=True)
# a lane is drawn up to where its first bend leaves; the others follow it a little further
for b in bends:
    for lane, side, x in b['ends']: lane['cut'][side] = max(lane['cut'][side], x)

# ---------- how much each piece is used, by the kind of road: a guess
strong = dict(primary=1., primary_link=.95, secondary=1., secondary_link=.9, tertiary=.95, tertiary_link=.9, residential=.92, unclassified=.9, living_street=.85, service=.78, extra=.55)
def leaves_area(p): return abs(p[0]) > half_x - 3 or abs(p[1]) > half_z - 3
# the avenue goes on below the bridges
def is_dead_end(e, side): return e.kind != 'primary' and degree.get((id(e), side), 2) == 1 and not leaves_area(e.line[-side])
def strength_of(e): return strong[e.kind] * (.8 if e.kind != 'extra' and (is_dead_end(e, 0) or is_dead_end(e, 1)) else 1)
pieces = []
for e in edges:
    if e.swallowed: continue
    for k, lane in enumerate(e.lines):
        points = lane['points']; n = len(points); (first, last), level = lane['cut'], np.full(n, strength_of(e)); along = np.arange(n) * pace
        for side in (0, 1):
            if is_dead_end(e, side): level *= np.clip(((along if side == 0 else along[::-1]) + .3) / 5, .05, 1)
        # lanes that fall together are one pair of ruts, drawn once
        same = np.zeros(n, bool)
        for other in e.lines[:k]: same |= np.linalg.norm(other['points'] - points, axis=1) < .12
        lane['same'] = same
        level = np.where(grey_erosion(same.astype(int), 5) > 0, 0, level)
        if first + last < n - 1: pieces.append(dict(points=points[first:n - last], level=level[first:n - last], kind='lane', order=k, road=e.kind))
# points that a bend goes on along the lane, so that both are still whole where one ends
overlap = round(3 / pace)
for b in bends:
    tails = [seen_from(lane['points'], side)[x:lane['cut'][side] + 2 + overlap] for lane, side, x in b['ends']]
    each = [strength_of(lane['edge']) for lane, _, _ in b['ends']]
    is_turn = abs(b['turn']) > math.radians(28); depth = .68 + .08 * min(each)
    if is_turn: each = [min(each) * .75] * 2
    points = np.concatenate([tails[0][::-1][:-1], b['points'], tails[1][1:]])
    pieces.append(dict(points=points, level=np.linspace(*each, len(points)), kind='bend', order=0, **(dict(depth=depth) if is_turn else {})))

# ---------- leave out what would touch a car, a wall or a kerb, and fade towards it
def is_blocked(p): return np.logical_or.reduce([read(fields[name], p) < least[name] for name in fields]) | ~shapely.contains_xy(drive, p)
def round_off(p):
    """Widen the corners that are tighter than people turn, where the free space allows it"""
    sharp = np.flatnonzero(bend(p) > 1 / tightest_turn) if options.tracks else []
    for corner in np.split(sharp, np.flatnonzero(np.diff(sharp) > 6 / pace) + 1) if len(sharp) else []:
        for reach in (4, 6, 9):
            soft = np.clip((reach + 2 - np.abs(np.arange(len(p))[:, None] - corner[None]).min(1) * pace) / 3, 0, 1); soft[[0, -1]] = 0; q = p.copy()
            tightness = [bend(p)[soft > 0].max()]; found = p
            for _ in range(150):
                q[1:-1] += (q[:-2] + q[2:] - 2 * q[1:-1]) * .45 * soft[1:-1, None]
                if (is_blocked(q) & ~is_blocked(p)).any(): break
                now = bend(q)[soft > 0].max()
                if now < tightness[0]: tightness[0], found = now, q.copy()
                if now < 1 / tightest_turn: break
            p = found
            if tightness[0] < 1 / tightest_turn: break
    return p
ways, stubs = [], []
for piece in pieces:
    if lengths(piece['points'])[-1] < 1: continue
    p = round_off(resample(piece['points'])); share = lengths(piece['points']); level = np.interp(np.linspace(0, share[-1], len(p)), share, piece['level']); bad = np.flatnonzero(is_blocked(p))
    if len(bad): level = np.minimum(level, np.clip(np.abs(np.arange(len(p))[:, None] - bad[None]).min(1) * pace / 4, 0, 1))
    run = 0
    for i in range(len(p) + 1):
        if i < len(p) and level[i] > .001: continue
        # a short rest of a way that is cut looks like a hook
        if i - run > 5 and (run == 0 and i == len(p) or (i - run) * pace > 6): ways.append(dict(piece, points=p[run:i], level=level[run:i]))
        elif i - run > 5: stubs.append((*np.round(p[(run + i) // 2], 1).tolist(), round((i - run) * pace, 1)))
        run = i + 1

# ---------- three layers, so that the ruts of ways that cross do not wipe each other out
near = [[] for _ in ways]
way_boxes = [box(*(w['points'].min(0) - 1.2), *(w['points'].max(0) + 1.2)) for w in ways]; way_tree = STRtree(way_boxes)
for i, w in enumerate(ways):
    for j in way_tree.query(way_boxes[i]):
        if j >= i: continue
        d = np.linalg.norm(w['points'][:, None] - ways[j]['points'][None], axis=2).min(1)
        amount = ((d < 2.4) & (d > .1)).sum() * pace * min(w['level'].mean(), ways[j]['level'].mean())
        # a turn may share a layer with a lane; a lane that ends on another way would wipe its ruts out
        amount *= .3 if 'depth' in w or 'depth' in ways[j] else 1
        amount += 30 * sum(np.linalg.norm(b['points'] - a['points'][end], axis=1).min() < 2 for a, b in ((w, ways[j]), (ways[j], w)) if 'depth' not in a and 'depth' not in b for end in (0, -1))
        if amount > 0: near[i].append((j, amount)); near[j].append((i, amount))
layer = np.array([w['order'] % 2 if w['kind'] == 'lane' else 2 for w in ways])
for _ in range(20):
    moved = 0
    for i in rng.permutation(len(ways)):
        price = [sum(amount for j, amount in near[i] if layer[j] == l) for l in range(3)]; l = int(np.argmin(price))
        if price[l] < price[layer[i]] - 1e-6: layer[i] = l; moved += 1
    if not moved: break
left_over = sum(amount for i in range(len(ways)) for j, amount in near[i] if layer[i] == layer[j]) / 2

# ---------- write what is drawn
def thin(p, off=.03, longest=24):
    """Indices of few points that still follow the line; p may hold more columns than x and z"""
    kept, stack = {0, len(p) - 1}, [(0, len(p) - 1)]
    while stack:
        a, b = stack.pop()
        if b - a < 2: continue
        t = np.linspace(0, 1, b - a + 1)[:, None]; away = np.abs(p[a:b + 1] - (p[a] * (1 - t) + p[b] * t)).max(1); m = int(away.argmax())
        if away[m] <= off:
            if b - a <= longest: continue
            m = (b - a) // 2
        kept.add(a + m); stack += [(a, a + m), (a + m, b)]
    return sorted(kept)
def rounded(rows): return [[round(float(v), 2) for v in row] for row in rows]
quiet_roads, waiting = ('living_street', 'service', 'extra'), shapely.points(np.array([p[:2] for p in ground['signals']], float).reshape(-1, 2))
def use_of(w, chance):
    """Lanes of streets are used differently, and are wider where cars wait at lights: how much wider the tracks are along a way"""
    s, own = np.arange(len(w['points'])) * pace, chance.uniform(.92, 1.14)
    slow = sum(np.sin(2 * math.pi * s / (length * chance.uniform(.8, 1.25)) + chance.uniform(0, 6.28)) for length in (38, 90, 210)) / 3
    near_lights = shapely.distance(shapely.points(w['points'])[:, None], waiting[None]).min(1) if len(waiting) else np.full(len(s), 99.)
    return (own + .24 * slow + .3 * np.clip((38 - near_lights) / 26, 0, 1)).clip(.78, 1.5)
drawn = []
for i, (w, l) in enumerate(zip(ways, layer)):
    shown = w['level']
    if 'depth' not in w and w.get('road') not in quiet_roads + (None,): shown = shown * use_of(w, np.random.default_rng(i))
    if 'depth' in w:
        # a turn is pressed less deep than a lane, and runs out softly in the lanes that it joins
        s = np.arange(len(shown)) * pace; shown = w['depth'] * np.clip(np.minimum(s, s[-1] - s) / min(4, s[-1] / 3), 0, 1) * np.clip(shown / shown.max() * 1.5, 0, 1)
    rows = np.column_stack([w['points'], shown * .5]); kept = thin(rows); rows[:, 2] *= 2
    drawn.append(dict(layer=int(l), **(dict(isTurn=True) if 'depth' in w else {}), points=rounded(rows[kept])))
def save(value, name):
    path = os.path.join(options.out, name); json.dump(value, open(path, 'w'), separators=(',', ':')); return os.path.getsize(path)
drawn_bytes = save(drawn, 'car-ways.json') if options.tracks else 0

# ---------- write the net for moving cars: whole lanes, and bends that say where they leave one and enter another
speeds = dict(primary=60, primary_link=40, secondary=50, secondary_link=40, tertiary=45, tertiary_link=35, residential=35, unclassified=35, living_street=20, service=15, extra=7)
def kind_of(e): return 'parking' if e.is_aisle or e.kind == 'extra' else 'yard' if e.kind == 'service' and (is_dead_end(e, 0) or is_dead_end(e, 1)) else 'drive' if e.kind == 'service' else 'street'
def stretches(flags, points):
    """[from, to] in metres of every run of true"""
    s = lengths(points); marks = np.flatnonzero(np.diff(np.r_[0, flags.astype(int), 0])); return [[round(float(s[a]), 1), round(float(s[b - 1]), 1)] for a, b in zip(marks[::2], marks[1::2])]
net, lane_index = [], {}
for e in edges:
    if e.swallowed: continue
    for lane in e.lines:
        points = lane['points'] if lane['forward'] else lane['points'][::-1]; lane_index[id(lane)] = len(net); lane['travel'] = points
        way = dict(kind=kind_of(e), speed=speeds[e.kind], busy=round(strength_of(e) ** 3, 2), points=rounded(points[thin(points, .05, 60)]))
        if lane['both']: way['isShared'] = True
        blocked = stretches(is_blocked(points), points)
        if blocked: way['blocked'] = blocked
        net.append(way)
    for k, lane in enumerate(e.lines):
        for other in e.lines[:k]:
            if other['forward'] == lane['forward']: continue
            for a, b in ((lane, other), (other, lane)):
                close = np.linalg.norm(a['points'] - b['points'], axis=1) < 2.2
                if close.any(): net[lane_index[id(a)]].setdefault('narrow', []).append([lane_index[id(b)], *stretches(close if a['forward'] else close[::-1], a['travel'])])
def metres_on(lane, side, x):
    s = lengths(lane['travel']); from_start = (side == 0) == lane['forward']; return round(float(s[x] if from_start else s[len(s) - 1 - x]), 1)
for b in bends:
    (source, s_side, x), (target, t_side, y) = b['ends']; a, c = source['edge'], target['edge']; is_turn = abs(b['turn']) > math.radians(28)
    speed = min(speeds[a.kind], speeds[c.kind], round(3.6 * math.sqrt(2 * b['radius'])) if is_turn else 60)
    way = dict(kind='bend', speed=int(speed), busy=round(min(strength_of(a), strength_of(c)) ** 3 * (.4 if is_turn else 1), 2), turn=round(math.degrees(b['turn'])), points=rounded(b['points'][thin(b['points'], .03, 60)]), **{'from': [lane_index[id(source)], metres_on(source, s_side, x)], 'to': [lane_index[id(target)], metres_on(target, t_side, y)]})
    if b['both']: way['isShared'] = True
    net.append(way)
net_lines = [LineString(w['points']) for w in net]; net_tree = STRtree(net_lines)
def meeting_points(line, i):
    hit = line.intersection(net_lines[i]); return [p for p in getattr(hit, 'geoms', [hit]) if p.geom_type == 'Point' and not p.is_empty]
crossings = []
for i, line in enumerate(net_lines):
    for j in net_tree.query(line, 'intersects'):
        if j <= i or {i, j} & {net[i].get('from', [-1])[0], net[i].get('to', [-1])[0], net[j].get('from', [-1])[0], net[j].get('to', [-1])[0]}: continue
        crossings += [[i, round(line.project(p), 1), int(j), round(net_lines[j].project(p), 1)] for p in meeting_points(line, j)]
def over(lines, more=lambda k: []): return [[int(i), round(net_lines[i].project(p), 1), *more(k)] for k, l in enumerate(lines) for i in net_tree.query(l, 'intersects') for p in meeting_points(l, i)]
signals = [Point(c['at']) for c in ground['crossingPoints'] if c['hasSignals']] + [Point(p) for p in ground['signals']]
people = [LineString(p) for p in ground['crossings']]
for c in ground['crossingPoints']:
    # a crossing that is mapped as a point only lies across the road there
    spot = Point(c['at'])
    if any(l.distance(spot) < 4 for l in people): continue
    e = min((e for e in edges if not e.swallowed), key=lambda e: np.linalg.norm(e.line - c['at'], axis=1).min()); i = int(np.linalg.norm(e.line - c['at'], axis=1).argmin())
    if np.linalg.norm(e.line[i] - c['at']) < 3: across = aside_of(e.line)[i] * (e.width / 2 + .5); people.append(LineString([e.line[i] - across, e.line[i] + across]))
people_rows = over(people, lambda k: [int(any(people[k].distance(s) < 6 for s in signals))]); rail_rows = over([LineString(p) for p in ground['rails']])
net_bytes = 0 if options.tracks else save(dict(ways=net, crossings=crossings, people=people_rows, rails=rail_rows), 'car-network.json')

# ---------- wheels polish the asphalt and oil drips between them: the green of surface-kinds.png, from the wear without cars that bake-area.py leaves
wear_file = os.path.join(os.path.dirname(options.drive), 'wear.png')
if options.tracks and os.path.exists(wear_file):
    calm = np.asarray(Image.open(wear_file)).astype(float); rows, columns = calm.shape; per_metre = columns / (2 * area['halfX'])
    def paint_wear(half, aside):
        """Share of every pixel that lies under the given strips, drawn four times as fine"""
        picture = np.zeros((rows, columns)); fine_place = from_origin(-area['halfX'], -area['halfZ'], .25 / per_metre, -.25 / per_metre)
        strips = [(LineString(w['points'][:, :2] + aside_of(w['points']) * o).buffer(half, cap_style='flat'), round(255 * float(w['level'].mean()) ** 2)) for w in ways for o in aside]
        big = rasterize(sorted(strips, key=lambda s: s[1]), out_shape=(rows * 4, columns * 4), transform=fine_place, dtype='uint8')
        return big.reshape(rows, 4, columns, 4).mean((1, 3))
    asphalt = np.asarray(Image.open(os.path.join(options.out, 'surfaces.png')).convert('RGB').resize((columns, rows), Image.BOX)); is_road = (asphalt[..., 0] > 127) & (asphalt[..., 1] < 128)
    level = calm + (gaussian_filter(paint_wear(.3, (-half_track, half_track)), .75) * .42 - gaussian_filter(paint_wear(.35, (0,)), .75) * .22) * is_road
    kinds = np.asarray(Image.open(os.path.join(options.out, 'surface-kinds.png')).convert('RGB')).copy(); green = kinds[..., 1].copy(); kinds[..., 1] = ((level.clip(0, 255) / 15).round() * 15).astype('uint8')
    # where place.json lists kinds of paving, the green of paving is the number of its kind
    if place_here.settings.get('ground', {}).get('paving'): kinds[..., 1] = np.where(np.isin(green, (0, 128, 190, 255)) & ~is_road, green, kinds[..., 1])
    # the roads along the avenue are ploughed and salted like it: busier than streets, which the red tells
    main = [np.array(l.coords) for l, r in roads if r['kind'] == 'primary']; main_line = unary_union([LineString(c) for c in main]); beside = main_line.buffer(48, cap_style='flat')
    def runs_along(l):
        a, b = np.array(l.coords)[[0, -1]]; m = main_line.interpolate(main_line.project(l.centroid)); near_main = main_line.intersection(m.buffer(25)); part = max(getattr(near_main, 'geoms', [near_main]), key=lambda g: g.length); c, d = np.array(part.coords)[[0, -1]]
        return abs(np.dot(b - a, d - c)) > .8 * math.dist(a, b) * math.dist(c, d)
    pieces_beside = [(piece, r['width']) for l, r in roads if r['kind'] in ('secondary', 'secondary_link', 'primary_link') for piece in [l.intersection(beside)] if piece.geom_type == 'LineString' and piece.length > 12 and runs_along(piece)]
    print('roads along the avenue', len(pieces_beside), round(sum(l.length for l, _ in pieces_beside)), 'm')
    if pieces_beside:
        salted = rasterize([l.buffer(width / 2 + 1) for l, width in pieces_beside], out_shape=(rows, columns), transform=from_origin(-area['halfX'], -area['halfZ'], 1 / per_metre, -1 / per_metre), dtype='uint8') * 166.
        kinds[..., 0] = np.maximum(kinds[..., 0], gaussian_filter(salted, 2.5).round().astype('uint8'))
    Image.fromarray(kinds).save(os.path.join(options.out, 'surface-kinds.png'), optimize=True)

# ---------- checks
if not drawn: print('no ways for cars here'); sys.exit()
lines_drawn = [LineString([p[:2] for p in w['points']]) for w in drawn]
samples = shapely.points(np.concatenate([resample(l.coords, .25) for l in lines_drawn]))
gaps = car_tree.query_nearest(samples, return_distance=True, all_matches=False)[1] if car_shapes else np.full(len(samples), 99.)
print(len(drawn), 'ways', round(sum(l.length for l in lines_drawn)), 'm', sum(len(w['points']) for w in drawn), 'points', drawn_bytes, 'bytes; net', len(net), 'ways', len(crossings), 'crossings', len(people_rows), 'with people', len(rail_rows), 'with rails', net_bytes, 'bytes', {k: sum(w['kind'] == k for w in net) for k in ('street', 'drive', 'yard', 'parking', 'bend')})
print('samples', len(samples), '| closer than half a track to a parked car', int((gaps < half_track).sum()), '| tyre nearer than 0.1 m', int((gaps < half_track + half_tyre + .1).sum()), 'than 0.25 m', int((gaps < half_track + half_tyre + .25).sum()), 'than 0.35 m', int((gaps < half_track + half_tyre + .35).sum()), '| least', round(float(gaps.min()), 2))
print('off the asphalt', int((~shapely.contains(drive, samples)).sum()), 'in a building', int(shapely.contains(buildings, samples).sum()))
radii = np.array([b['radius'] for b in bends if abs(b['turn']) > .6])
print('bends', len(radii), 'radius under 5 m', int((radii < 5).sum()), 'under 4.5 m', int((radii < 4.5).sum()), 'median', round(float(np.median(radii)), 1) if len(radii) else None, '| overlap within a layer', round(left_over), 'm | refused', len(refused))
print('short rests left out', len(stubs), stubs)
for r in refused: print('  refused', *r)
taken = unary_union([l.buffer(2.3) for l in lines_drawn] + car_shapes)
bare = drive.intersection(seen).difference(taken).buffer(-.6).buffer(.6)
print('places over 30 m2 without a way:')
for g in sorted(getattr(bare, 'geoms', [bare]), key=lambda g: -g.area):
    if g.area <= 30: continue
    c = g.representative_point(); inside = shapely.maximum_inscribed_circle(g).length; free = float((open_here & paint([g])[::coarse, ::coarse]).sum() * cell * cell)
    print(f'  {c.x:.0f},{c.y:.0f} {g.area:.0f} m2, widest {2 * inside:.1f} m, {free:.0f} m2 where a car fits')
if options.overview:
    s = 8; picture = Image.new('RGB', (int(2 * half_x * s), int(2 * half_z * s)), '#c9d6bf'); draw = ImageDraw.Draw(picture)
    def on(points): return [((x + half_x) * s, (z + half_z) * s) for x, z in points]
    for g in getattr(drive, 'geoms', [drive]):
        draw.polygon(on(g.exterior.coords), fill='#8c8c8c')
        for ring in g.interiors: draw.polygon(on(ring.coords), fill='#c9d6bf')
    for g in getattr(buildings, 'geoms', [buildings]): draw.polygon(on(g.exterior.coords), fill='#b79c86')
    for w, l in zip(ways, layer):
        for side in (-half_track, half_track):
            q = on(w['points'] + aside_of(w['points']) * side)
            for i in range(len(q) - 1): draw.line([q[i], q[i + 1]], fill=('#ffffff', '#ffe08a', '#9fe3ff')[l], width=max(1, round(2.6 * w['level'][i])))
    for g in car_shapes: draw.polygon(on(g.exterior.coords), fill='#1d2433')
    picture.save(options.overview)
