"""Cut the net of car ways into directed pieces for moving cars, with routes through the area and the places where cars get into each other's way; run after bake-car-ways.py and bake-walks.py: python scripts/bake-traffic.py [--place folder] [--data folder] [--drive drive.json] [--plan picture.png]

public/data/traffic.json:
  pieces   speed (km/h), rank (who has priority: the higher one), turn (degrees, to the right), nodes [x, z, heading ...] about every 2 m; a cell lies between two nodes
  routes   kind, share, widths (the widest half of a body up to 4.7 m and of a longer one that fits), and the pieces from one edge of the area to another; no other places are ever driven to
  meets    pairs of cells in which two cars would touch, as differences: [cell, number, cells...]
  splits   pairs of cells of two arms just after a fork that lie over each other
  crossings, rails   cells that lie on a crossing of walk-network.json or on tram tracks
"""
import argparse, collections, heapq, json, math, os, sys
import numpy as np, shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree

from derived_place import DerivedPlace, add_place_options
parser = argparse.ArgumentParser()
add_place_options(parser)
parser.add_argument('--data', help='folder to read and write instead of public/data of the place')
parser.add_argument('--drive', help='asphalt for cars, from bake-area.py or bake-place.py')
parser.add_argument('--plan', help='picture of the result')
parser.add_argument('--nudge', action='store_true', help='move parked cars that leave no room for others up to half a metre to their side, or take them away, in parked-cars.json')
parser.add_argument('--ways', help='car-ways.json of bake-car-ways.py: cars keep to these drawn tracks, and where they have to go further aside the tracks move with them into car-ways.json of the data folder')
options = parser.parse_args()
place_here = DerivedPlace(options.place, out=options.data, osm=options.osm); own = place_here.derived.get('traffic', {})
options.data = str(place_here.out); options.drive = options.drive or str(place_here.baked / 'drive.json')
def write_empty(reason):
    """A place without streets that lead through it still needs the file"""
    json.dump(dict(pieces=[], routes=[], meets=[], splits=[], crossings=[], rails=[]), open(os.path.join(options.data, 'traffic.json'), 'w'), separators=(',', ':')); print('no cars drive here:', reason); sys.exit()
def load(name): return json.load(open(os.path.join(options.data, name), encoding='utf8'))
net, area, parked, walks = load('car-network.json'), load('area.json'), load('parked-cars.json')['cars'], load('walk-network.json')
ground = json.load(open(options.drive, encoding='utf8'))
ways = net['ways']
if not ways: write_empty('no ways of cars')

pace = 2.
# half of a car with its mirrors folded into the paint, wheelbase, and room that two moving cars keep to each side
half_width, half_length, base, air = .93, 2.35, 2.7, .12
# the slimmest body that drives (half of it), and half the length of short and long ones
slim, short, long_one = .82, 2.1, 2.7
# metres between a driving body and a parked one, and how much more that is than the room to everything else
beside_parked = .5
more_room = beside_parked - .16
half_x, half_z = area['halfX'], area['halfZ']
seen_x, seen_z = half_x + 4, half_z + 5
rng = np.random.default_rng(11)

# ---------- lines
def lengths(p): return np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
class Line:
    def __init__(self, points):
        p = np.array(points, float); keep = np.r_[True, np.hypot(*np.diff(p, axis=0).T) > 1e-6]; self.p = p[keep]; self.s = lengths(self.p); self.length = self.s[-1]
    def at(self, m): return np.stack([np.interp(m, self.s, self.p[:, k]) for k in (0, 1)], -1)
    def way(self, m, reach=.6):
        """Direction as an angle, x to z"""
        d = self.at(np.minimum(np.asarray(m) + reach, self.length)) - self.at(np.maximum(np.asarray(m) - reach, 0)); return np.arctan2(d[..., 1], d[..., 0])
lines = [Line(w['points']) for w in ways]
def leaves(p): return abs(p[0]) > seen_x or abs(p[1]) > seen_z

# ---------- directed roads: every way along its points, shared ones also against them; bends lead from one to another
def rank_of(speed, kind): return {'parking': 0, 'yard': 0, 'drive': 1}.get(kind, 5 if speed >= 60 else 4 if speed >= 50 else 3 if speed >= 45 else 2)
links = []  # (road from, metres, road to, metres, points, speed, turn)
def angle(a, b): return (b - a + math.pi) % (2 * math.pi) - math.pi
def heads(way, m, direction): return abs(angle(lines[way].way(m), direction)) < math.pi / 2
for i, w in enumerate(ways):
    if w['kind'] != 'bend': continue
    (a, m), (b, n) = w['from'], w['to']; line = lines[i]
    start, end = float(line.way(0.)), float(line.way(line.length))
    along_a, along_b = heads(a, m, start), heads(b, n, end)
    if (along_a or ways[a].get('isShared')) and (along_b or ways[b].get('isShared')): links.append(((a, along_a), m if along_a else lines[a].length - m, (b, along_b), n if along_b else lines[b].length - n, line.p, w['speed'], w['turn']))
    if w.get('isShared') and ways[a].get('isShared') and ways[b].get('isShared'): links.append(((b, not along_b), lines[b].length - n if along_b else n, (a, not along_a), lines[a].length - m if along_a else m, line.p[::-1], w['speed'], -w['turn']))
roads = {}
for i, w in enumerate(ways):
    if w['kind'] == 'bend': continue
    roads[(i, True)] = lines[i]
    if w.get('isShared'): roads[(i, False)] = Line(lines[i].p[::-1])
# the avenue goes on over the bridge, where the net has a gap
fast = [i for i, w in enumerate(ways) if w['speed'] == 60 and w['kind'] == 'street']
for i in fast:
    end = lines[i].p[-1]; taken = {l[2][0] for l in links if l[1] == lines[l[0][0]].length and l[3] == 0. and l[5] == 60}
    if leaves(end) or any(l[0][0] == i and lines[i].length - l[1] < 30 for l in links): continue
    way = float(lines[i].way(lines[i].length)); ahead = np.array([math.cos(way), math.sin(way)]); best = None
    for j in fast:
        gap = lines[j].p[0] - end; far = gap @ ahead; aside = abs(gap @ [-ahead[1], ahead[0]])
        if j not in taken and 20 < far < 140 and aside < 2.5 and (best is None or aside < best[0]): best = (aside, j)
    if best: links.append(((i, True), lines[i].length, (best[1], True), 0., np.array([end, lines[best[1]].p[0]]), 60, 0)); print('bridge', i, best[1], round(best[0], 2))

# ---------- roads outside, so that cars come from further away than the edge
outside = [np.array(r['points'], float) for r in area['beyond']['roads'] if len(r['points']) > 1]
def drop_twins(points):
    """Without points on the same spot as the one before: a way that ends with two of them has no direction there and is drawn at no place"""
    kept = points[:1]
    for point in points[1:-1]:
        if math.dist(point[:2], kept[-1][:2]) > .02: kept.append(point)
    if len(kept) > 1 and math.dist(points[-1][:2], kept[-1][:2]) <= .02: kept.pop()
    return kept + points[-1:]


def carry_on(end, way, reach):
    """Points beyond the end of a road, beside the road that is drawn there"""
    best = None
    for p in outside:
        for q in (p, p[::-1]):
            line = LineString(q); here_at = line.project(Point(end)); foot = np.array(line.interpolate(here_at).coords[0])
            if np.hypot(*(foot - end)) > 11 or line.length - here_at < 25: continue
            ahead = np.array(line.interpolate(here_at + 6).coords[0]) - foot; turn = abs(angle(math.atan2(ahead[1], ahead[0]), way))
            if turn < math.radians(25) and (best is None or turn < best[0]): best = (turn, line, here_at)
    if not best: return None
    _, line, at = best; s = np.arange(0, min(reach, line.length - at - 3), 3.); c = np.array([line.interpolate(at + v).coords[0] for v in s]); t = np.gradient(c, axis=0); t /= np.maximum(np.hypot(*t.T), 1e-9)[:, None]
    aside = np.stack([-t[:, 1], t[:, 0]], -1); off = float((end - c[0]) @ aside[0]); p = c + aside * off; p += (end - p[0]) * np.clip(1 - s / 20, 0, 1)[:, None]
    for _ in range(6): p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
    return p[1:]
reach_out = {60: 130, 50: 110, 45: 110, 35: 80}
for key in list(roads):
    i, forward = key; w = ways[i]; line = roads[key]
    if w['kind'] == 'street' and w['speed'] in reach_out:
        reach = reach_out[w['speed']]; more = carry_on(line.p[-1], float(line.way(line.length)), reach) if leaves(line.p[-1]) else None
        before = carry_on(line.p[0], float(line.way(0.)) + math.pi, reach) if leaves(line.p[0]) else None
        if more is not None: line = Line(np.concatenate([line.p, more]))
        if before is not None:
            old = line; line = Line(np.concatenate([before[::-1], line.p])); shift = line.length - old.length
            links = [(a, m + shift if a == key else m, b, n + shift if b == key else n, *rest) for a, m, b, n, *rest in links]
        roads[key] = line

# ---------- what stands in the way
def body(x, z, h, long, wide): c, s = math.cos(h), math.sin(h); return Polygon([(x + c * a - s * b, z + s * a + c * b) for a, b in ((-long, -wide), (long, -wide), (long, wide), (-long, wide))])
bodies = [(4.15, 1.76), (4.68, 1.80), (4.6, 1.87), (4.95, 1.93), (4.62, 1.80), (3.62, 1.64), (5.35, 2.0), (3.97, 1.72), (4.52, 1.78), (4.4, 1.8), (4.12, 1.62), (4.25, 1.7), (4.34, 1.82), (5.35, 2.0), (4.36, 1.94)]
street = area['street']
roomy = {'kiosk', 'press-kiosk', 'ticket-kiosk', 'bus-shelter', 'glass-shelter', 'arched-shelter', 'helsinki-shelter', 'tram-shelter', 'waste-shelter', 'waste-yard', 'garage', 'toilet', 'stele'}
def corner(p, end, k):
    points = area['buildings'][p['building']]['rings'][end['ring']]['points']; return LineString([points[end['edge']], points[(end['edge'] + 1) % len(points)]]).interpolate(end['at'][k]).coords[0]
passages = unary_union([Polygon([corner(p, end, k) for end in p['ends'] for k in (0, 1)]).convex_hull.buffer(.3) for p in area['passages']])
stands = [body(x, z, -a, bodies[b][0] / 2, bodies[b][1] / 2) for x, z, a, b, *_ in parked]
solids = [*[Polygon(b['rings'][0]['points'], [r['points'] for r in b['rings'][1:]]).buffer(0).difference(passages) for b in area['buildings']], *[LineString(b['points']) for b in street['barriers'] if not b.get('onDeck')], *[LineString(s) if len(s) == 2 else Polygon(s) for s in street['solids'] + street['screens']], *[Polygon(p['outline']) for p in street['pavilions']],
          *[Point(t[1], t[2]).buffer(.2) for t in area['trees']], *[Point(l[0], l[1]).buffer(.12) for l in area['lamps']], *[Point(x, z).buffer(1.6 if kind in roomy else .3) for kind, x, z, *_ in street['objects']], *[Point(c[0], c[1]).buffer(c[2]) for c in street['columns']]]
things = STRtree(stands + solids)
kept_parking, kept_zone = Polygon(), Polygon()
if 'keptYard' in own:
    # a house with its parking and garden: the parked cars around it are checked against photos, so none of them moves or goes
    kept = own['keptYard']; yard = json.loads((place_here.reference / kept['file']).read_text('utf8'))
    kept_parking = Polygon(yard['parking']['asphalt']['points'])
    kept_zone = unary_union([Polygon(next(b for b in area['buildings'] if b['id'] == kept['building'])['rings'][0]['points']), kept_parking, Polygon(yard['garden']['outline']['points'])]).buffer(kept['reach'])
def is_kept(car): return kept_zone.contains(Point(car[:2]))
def own_box(name): return shapely.box(*own[name]) if name in own else Polygon()
# where the fast road is on a bridge, and its deck
bridge, deck = own_box('bridge'), own_box('deck')

# ---------- a little aside where a parked car or a tree comes too close
asphalt = unary_union([Polygon(r[0], r[1:]) for r in ground['drive']]).buffer(.05); shapely.prepare(asphalt)
rim = asphalt.boundary
def boxes(p, h, long, near, far):
    """Strips beside the middle line of the body, from near to far to the right"""
    c, s = np.cos(h), np.sin(h); corners = [(-long, near), (long, near), (long, far), (-long, far)]
    return shapely.polygons(np.stack([np.stack([p[:, 0] + c * a - s * b, p[:, 1] + s * a + c * b], -1) for a, b in corners], 1))
def run_after(line_way, step):
    out = [line_way[0]]
    for a, b in zip(line_way, line_way[1:]):
        h = out[-1]
        for t in (.25, .5, .75, 1): h += math.sin(a + angle(a, b) * t - h) * step / 4 / (base / 2)
        out.append(h)
    return np.array(out)
drawn = json.load(open(options.ways, encoding='utf8')) if options.ways else []
def flat(w): return np.array(w['points'], float)[:, :2]
def follow(line, tree, reach, both=False, fixed=False):
    """Metres at which the nearest line in the tree that runs the same way lies aside, smoothed along the line"""
    n = max(3, round(line.length)); s = np.linspace(0, line.length, n + 1); p, way = line.at(s), line.way(s); side = np.stack([-np.sin(way), np.cos(way)], -1); goal = np.zeros(n + 1); weight = np.full(n + 1, .02)
    for i in range(n + 1):
        cut = LineString([p[i] - side[i] * reach, p[i] + side[i] * reach]); best = None
        for j in tree.query(cut, 'intersects'):
            for hit in shapely.get_coordinates(cut.intersection(tree.geometries[j])):
                other = tree.geometries[j]; m = other.project(Point(hit)); a, b = (np.array(other.interpolate(v).coords[0]) for v in (max(0, m - 1), m + 1)); turn = math.sin(angle(math.atan2(*(b - a)[::-1]), way[i])); off = float((hit - p[i]) @ side[i])
                if abs(turn) < .22 and (best is None or abs(off) < abs(best)): best = off
        if best is not None: goal[i], weight[i] = best, 1.
    if fixed: weight[[0, -1]] = 50; goal[[0, -1]] = 0
    if weight.max() < 1: return line, goal
    system = np.diag(weight); bend = np.diff(np.eye(n + 1), 2, axis=0); system += 12 * bend.T @ bend; aside = np.linalg.solve(system, weight * goal)
    return Line(p + side * aside[:, None]), aside
def ease_aside(line, least=.16, most=1.1, passes=40, fixed=False):
    n = max(3, round(line.length)); s = np.linspace(0, line.length, n + 1); p, way = line.at(s), line.way(s); side = np.stack([-np.sin(way), np.cos(way)], -1); aside = np.zeros(n + 1); inside = ~shapely.contains_xy(bridge, p) & (np.abs(p[:, 0]) < half_x + 20) & (np.abs(p[:, 1]) < half_z + 20)
    window = np.hanning(9)[1:-1]; window /= window.sum(); best = None; ease = np.minimum(1, np.minimum(s, line.length - s) / 3) if fixed else 1.
    for turn in range(passes):
        q = p + side * aside[:, None]; now = Line(q); h = run_after(now.way(now.s), 1.) if len(now.s) == n + 1 else way; push = np.zeros(n + 1)
        rooms = []
        for sign in (-1, 1):
            # how far something reaches into the strip beside the body
            strips = boxes(q, h, half_length + .15, 0, sign * (half_width + 1.2)); room = np.full(n + 1, 1.); at, found = things.query(strips, 'intersects')
            if len(at):
                far = shapely.distance(shapely.linestrings(np.stack([q[at] - np.stack([np.cos(h[at]), np.sin(h[at])], -1) * (half_length + .15), q[at] + np.stack([np.cos(h[at]), np.sin(h[at])], -1) * (half_length + .15)], 1)), things.geometries[found]); np.minimum.at(room, at, far - half_width - np.where(found < len(stands), more_room, 0))
            wheel = q + np.stack([-np.sin(h), np.cos(h)], -1) * sign * .84; room = np.minimum(room, np.where(shapely.contains_xy(asphalt, wheel), least + .02, 0) + 0.); rooms.append(room)
        left, right = rooms; low = np.minimum(left, right); need = (low < least) & inside; bad = float((np.clip(least - low, 0, None) * inside).sum() + 4 * (np.clip(.05 - low, 0, None) * inside).sum())
        if best is None or bad < best[0] - 1e-6: best = (bad, aside)
        if not need.any(): break
        push = np.where(need, np.clip(np.where(left < right, 1, -1) * np.minimum(least - low + .02, np.abs(left - right) / 2 + .004), -.25, .25), 0) * (1 if turn < 12 else .4)
        if np.abs(push).max() < .005: break
        wide = np.array([push[max(0, i - 2):i + 3][np.abs(push[max(0, i - 2):i + 3]).argmax()] for i in range(n + 1)]); aside = np.clip(aside + np.convolve(np.pad(wide, 3, 'edge'), window, 'valid'), -most, most) * ease
    return line if not best[1].any() else Line(p + side * best[1][:, None])
if drawn:
    shown = STRtree([LineString(flat(w)) for w in drawn])
    for key in list(roads):
        if not key[1]: continue
        near, aside = follow(roads[key], shown, 1.7)
        grown = near.length / roads[key].length; roads[key] = near
        if (key[0], False) in roads: roads[(key[0], False)] = Line(near.p[::-1])
        links = [(a, m * grown if a[0] == key[0] else m, b, n * grown if b[0] == key[0] else n, *rest) for a, m, b, n, *rest in links]
if options.nudge:
    moved = {}; still = STRtree(solids); most_aside = .55
    for turn in range(4):
        for key, line in roads.items():
            if not key[1] or ways[key[0]]['kind'] not in ('drive', 'yard') and ways[key[0]]['speed'] > 50: continue
            eased = ease_aside(line); s = np.arange(0, eased.length, 1.); at = eased.at(s); h = run_after(eased.way(s), 1.)
            for i in range(len(s)):
                axis = LineString([at[i] - np.array([math.cos(h[i]), math.sin(h[i])]) * half_length, at[i] + np.array([math.cos(h[i]), math.sin(h[i])]) * half_length])
                for j in things.query(axis.buffer(half_width + beside_parked - .02), 'intersects'):
                    lack = half_width + beside_parked - .02 - axis.distance(things.geometries[j])
                    if j >= len(stands) or lack < .01 or lack > .9 or is_kept(parked[j]): continue
                    x, z, a, b = parked[j][:4]; away = np.array([-math.sin(h[i]), math.cos(h[i])]); away *= math.copysign(1, away @ (np.array([x, z]) - at[i])); old = moved.get(j, (0., 0.)); new = np.array(old) + away * lack
                    if np.hypot(*new) > most_aside: new *= most_aside / np.hypot(*new)
                    home = np.array([x, z]) - np.array(old); spot = body(*(home + new), -a, bodies[b][0] / 2, bodies[b][1] / 2)
                    if any(still.geometries[n].intersects(spot) for n in still.query(spot)) or any(n != j and stands[n].buffer(.12).intersects(spot) and not stands[n].buffer(.12).intersects(stands[j]) for n in np.nonzero(np.hypot(*(np.array([q[:2] for q in parked]) - home).T) < 8)[0]): continue
                    moved[j] = tuple(new); parked[j][0], parked[j][1] = round(float(home[0] + new[0]), 2), round(float(home[1] + new[1]), 2); stands[j] = spot
        things = STRtree(stands + solids)
    # two cars that stand opposite each other still close a way: one of them goes
    gone = set()
    for turn in range(3):
        for key, line in roads.items():
            if not key[1] or ways[key[0]]['kind'] not in ('drive', 'yard'): continue
            for _ in range(8):
                eased = ease_aside(line); s = np.arange(0, eased.length, 1.); at = eased.at(s); h = run_after(eased.way(s), 1.); worst = (.03, None)
                for i in range(len(s)):
                    ahead = np.array([math.cos(h[i]), math.sin(h[i])]) * short; axis = LineString([at[i] - ahead, at[i] + ahead])
                    for j in things.query(axis.buffer(slim + beside_parked - .02), 'intersects'):
                        lack = slim + beside_parked - .02 - axis.distance(things.geometries[j])
                        if j < len(stands) and lack > worst[0] and not is_kept(parked[j]): worst = (lack, j)
                if worst[1] is None: break
                gone.add(int(worst[1])); stands[worst[1]] = Point(9e3, 9e3).buffer(.1); things = STRtree(stands + solids)
    stands = [s for j, s in enumerate(stands) if j not in gone]; parked = [c for j, c in enumerate(parked) if j not in gone]; things = STRtree(stands + solids); print('parked cars taken away', len(gone))
    whole_file = load('parked-cars.json'); whole_file['cars'] = parked; json.dump(whole_file, open(os.path.join(options.data, 'parked-cars.json'), 'w'), separators=(',', ':'))
    print('parked cars moved', len(moved), 'most', round(max((math.hypot(*v) for v in moved.values()), default=0), 2), 'mean', round(float(np.mean([math.hypot(*v) for v in moved.values()] or [0])), 2))
for key in list(roads):
    if not key[1]: continue
    eased = ease_aside(roads[key])
    if (key[0], False) in roads:
        # both directions of a shared way stay on one line, but the metres of its bends count along each
        roads[(key[0], False)] = Line(eased.p[::-1])
    grown = eased.length / roads[key].length; roads[key] = eased
    links = [(a, m * grown if a[0] == key[0] else m, b, n * grown if b[0] == key[0] else n, *rest) for a, m, b, n, *rest in links]

# ---------- pieces between the places where cars turn off or join
pieces, starts, ends = [], {}, {}
def nodes_of(line, a, b):
    n = max(1, round((b - a) / pace)); s = np.linspace(a, b, n + 1); return np.column_stack([line.at(s), line.way(s)])
def add(line, a, b, **more): pieces.append(dict(nodes=nodes_of(line, a, b), next=[], length=b - a, **more)); return len(pieces) - 1
for key, line in roads.items():
    marks = sorted({0., line.length, *(min(l[1], line.length) for l in links if l[0] == key), *(min(l[3], line.length) for l in links if l[2] == key)})
    kept = [marks[0]]
    for m in marks[1:]:
        if m - kept[-1] > .35: kept.append(m)
    kept[-1] = line.length
    w = ways[key[0]]; before = None
    for a, b in zip(kept, kept[1:]):
        k = add(line, a, b, way=key[0], kind=w['kind'], speed=w['speed'], rank=rank_of(w['speed'], w['kind']), turn=0)
        starts[key, kept.index(a)] = k; ends[key, kept.index(b)] = k
        if before is not None: pieces[before]['next'].append(k)
        before = k
    roads[key].marks = np.array(kept)
for a, m, b, n, points, speed, turn in links:
    i, j = int(np.abs(roads[a].marks - m).argmin()), int(np.abs(roads[b].marks - n).argmin())
    if (a, i) not in ends or (b, j) not in starts: continue
    source, target = pieces[ends[a, i]], pieces[starts[b, j]]; p = np.array(points); s = lengths(p) / max(lengths(p)[-1], 1e-9)
    # both ends exactly on the pieces they join
    p = p + (source['nodes'][-1, :2] - p[0]) * (1 - s)[:, None] + (target['nodes'][0, :2] - p[-1]) * s[:, None]; line = Line(p) if speed == 60 and lengths(p)[-1] > 60 else ease_aside(follow(Line(p), shown, 1.2, fixed=True)[0] if drawn and len(p) > 3 else Line(p), fixed=True); rank = min(source['rank'], target['rank']) - (.5 if abs(turn) > 28 else 0) - (.25 if turn < -28 else 0)
    k = add(line, 0., line.length, way=-1, kind='bend', speed=speed, rank=rank, turn=turn); pieces[k]['nodes'][0, 2] = source['nodes'][-1, 2]; pieces[k]['nodes'][-1, 2] = target['nodes'][0, 2]
    pieces[k]['next'].append(starts[b, j]); source['next'].append(k)
came = collections.defaultdict(list)
for k, p in enumerate(pieces):
    for j in p['next']: came[j].append(k)

# ---------- where the body goes: the middle of the wheelbase follows the line, the rear wheels run after it
def headings(nodes, before):
    """Heading of the body at each node"""
    rows = np.concatenate([before[-4:-1], nodes]) if before is not None and len(before) > 3 else nodes; out = [rows[0, 2]]
    for a, b in zip(rows, rows[1:]):
        h = out[-1]
        for t in np.linspace(.1, 1, 10): h += math.sin(a[2] + angle(a[2], b[2]) * t - h) * math.hypot(*(b[:2] - a[:2])) / 10 / (base / 2)
        out.append(h)
    return np.array(out[-len(nodes):])
for k, p in enumerate(pieces):
    before = pieces[came[k][0]]['nodes'] if came[k] else None; p['body'] = headings(p['nodes'], before)
    n = p['nodes']; room, roomy_long, kerb, sweep = [], [], [], []
    for i in range(len(n) - 1):
        # the middle of the wheelbase passes the cell; what counts for others is the strip that belongs to this cell alone
        spots = [n[i, :2] * (1 - t) + n[i + 1, :2] * t for t in (0, .5, 1)]; turned = [p['body'][i] + angle(p['body'][i], p['body'][i + 1]) * t for t in (0, .5, 1)]
        for reach, out in ((short, room), (long_one, roomy_long)):
            whole = unary_union([body(*q, h, reach, slim) for q, h in zip(spots, turned)]).convex_hull
            out.append(1. if p['speed'] == 60 and bridge.contains(Point(spots[1])) else min((whole.distance(things.geometries[j]) - (beside_parked - .04 if j < len(stands) else 0) for j in things.query(whole.buffer(1.5))), default=1.))
        wheels = body(*spots[1], turned[1], base / 2, .82); kerb.append(0. if leaves(spots[1]) or not (abs(spots[1][0]) < half_x - 2 and abs(spots[1][1]) < half_z - 2) or bridge.contains(Point(spots[1])) else wheels.difference(asphalt).area)
        long = math.hypot(*(n[i + 1, :2] - n[i, :2])) / 2; sweep.append(unary_union([body(*q, h, 0.05, half_width + air + min(.45, half_length ** 2 / 2.8 * abs(angle(n[i, 2], n[i + 1, 2])) / max(2 * long, .3))) for q, h in zip(spots, turned)]).convex_hull)
    p.update(room=np.array(room), roomy_long=np.array(roomy_long), kerb=np.array(kerb), sweep=sweep)
def swept(p, reach):
    """What the body covers in each cell"""
    n, turned = p['nodes'], p['body']; return [unary_union([body(*(n[i, :2] * (1 - t) + n[i + 1, :2] * t), turned[i] + angle(turned[i], turned[i + 1]) * t, reach, slim) for t in (0, .5, 1)]).convex_hull for i in range(len(n) - 1)]
if options.nudge:
    # one or two parked cars that alone close a yard way or a bend go as well
    whole_file = load('parked-cars.json')
    for turn in range(3):
        away, why = set(), collections.Counter()
        for p in pieces:
            p['isEased'] = False
            if p['room'].min() > .03 and p['kerb'].max() < .2 or p['kind'] == 'parking': continue
            near = {int(j) for whole in swept(p, short) for j in things.query(whole.buffer(beside_parked)) if whole.distance(things.geometries[j]) < (beside_parked if j < len(stands) else .04)}
            cars = {j for j in near if j < len(stands)}; cause = 'kerb' if p['kerb'].max() >= .2 else 'kept' if any(is_kept(parked[j]) for j in cars) else 'solid' if cars != near else 'many' if len(cars) > 2 else 'parked'; why[p['kind'], cause] += 1
            if cause == 'parked': away |= cars; p['isEased'] = True
        print('closed by', dict(why), 'parked cars taken away for them', len(away))
        if not away: break
        parked = [c for j, c in enumerate(parked) if j not in away]; stands = [c for j, c in enumerate(stands) if j not in away]; things = STRtree(stands + solids)
        for p in pieces:
            if p['isEased']: p['room'], p['roomy_long'] = (np.array([min((w.distance(things.geometries[j]) - (beside_parked - .04 if j < len(stands) else 0) for j in things.query(w.buffer(1.5))), default=1.) for w in swept(p, reach)]) for reach in (short, long_one))
    whole_file['cars'] = parked; json.dump(whole_file, open(os.path.join(options.data, 'parked-cars.json'), 'w'), separators=(',', ':'))
# between walls 2.6 m apart nobody on foot gets past a car, and both would wait for ever
narrow = own_box('narrow')
# that parking is a dead end with one entrance from the south, and nobody drives through it
kept_lane = kept_parking.buffer(-2)
for k, p in enumerate(pieces): p['isOpen'] = p['room'].min() > .03 and p['kerb'].max() < .2 and not (p['kind'] in ('drive', 'bend') and p['speed'] < 45 and LineString(p['nodes'][:, :2]).intersects(narrow)) and not (p['speed'] < 45 and LineString(p['nodes'][:, :2]).intersects(kept_lane))
closed = [k for k, p in enumerate(pieces) if not p['isOpen']]
print(len(pieces), 'pieces', len(links), 'links; closed', len(closed), collections.Counter(pieces[k]['kind'] for k in closed))
for k in closed:
    p = pieces[k]
    if p['rank'] >= 1.4: i = int(p['room'].argmin()); j = int(p['kerb'].argmax()); print('  closed', p['kind'], p['speed'], p['turn'], 'room', round(p['room'][i], 2), np.round(p['nodes'][i, :2], 1), 'kerb', round(p['kerb'][j], 2), np.round(p['nodes'][j, :2], 1), 'near', [('parked' if n < len(stands) else 'solid', n - len(stands), np.round(things.geometries[n].centroid.coords[0], 1).tolist(), round(things.geometries[n].area, 2)) for n in things.query(Point(p['nodes'][i, :2]).buffer(1.6), 'intersects')])

# ---------- routes from edge to edge
def far_out(p, at): return leaves(p['nodes'][at, :2])
sources = [k for k, p in enumerate(pieces) if not came[k] and far_out(p, 0) and p['isOpen']]
# where two lanes lie on each other from the edge on, only the longer one lets cars in
def is_double(k):
    first = pieces[k]['nodes'][0]
    return any(j != k and LineString(pieces[j]['nodes'][:, :2]).distance(Point(first[:2])) < 1.2 and math.dist(pieces[j]['nodes'][0, :2], first[:2]) > .5 and abs(angle(pieces[j]['nodes'][0, 2], first[2])) < .5 for j in sources)
sources = [k for k in sources if not is_double(k)]
sinks = {k for k, p in enumerate(pieces) if not p['next'] and far_out(p, -1) and p['isOpen']}
def price(p): return p['length'] / min(p['speed'], 45) * 3.6 + (4 if abs(p['turn']) > 28 else 0) + (3 if p['turn'] < -28 else 0) + (6 if p['kind'] == 'yard' or p['kind'] == 'parking' else 0)
def search(start, prices=None):
    best, prior, queue = {start: 0.}, {start: None}, [(0., start)]
    while queue:
        d, k = heapq.heappop(queue)
        if d > best[k]: continue
        for j in pieces[k]['next']:
            e = d + (prices or price)(pieces[j])
            if pieces[j]['isOpen'] and e < best.get(j, 1e9): best[j] = e; prior[j] = k; heapq.heappush(queue, (e, j))
    return best, prior
def trace(prior, k):
    out = []
    while k is not None: out.append(k); k = prior[k]
    return out[::-1]
def is_sound(route):
    """Nobody turns round on the spot or drives through the same place twice"""
    if len(set(route)) < len(route): return False
    back = collections.Counter()
    for k in route:
        if pieces[k]['way'] >= 0: back[pieces[k]['way']] |= 0
    keys = [(pieces[k]['way'], round(float(pieces[k]['nodes'][:, 0].mean()), 1), round(float(pieces[k]['nodes'][:, 1].mean()), 1)) for k in route if pieces[k]['way'] >= 0]
    return len(set(keys)) == len(keys)
routes, used = [], collections.Counter()
def note(route):
    if not is_sound(route) or any(r['pieces'] == route for r in routes): return False
    kinds = {pieces[k]['kind'] for k in route}; speeds = [pieces[k]['speed'] for k in route if pieces[k]['kind'] == 'street']; inside = sum(pieces[k]['length'] for k in route if pieces[k]['rank'] < 2 and pieces[k]['kind'] != 'bend')
    first, last = pieces[route[0]], pieces[route[-1]]
    kind = 'yard' if inside > 25 else 'avenue' if first['speed'] == 60 and last['speed'] == 60 else 'street'
    gone = math.dist(first['nodes'][0, :2], last['nodes'][-1, :2]); long = sum(pieces[k]['length'] for k in route)
    routes.append(dict(kind=kind, pieces=route, widths=[round(slim + min(float(pieces[k][name].min()) for k in route) - .03, 2) for name in ('room', 'roomy_long')], share=round(float(max(first['rank'], .3) * max(last['rank'], .3) * min(1, (gone + 60) / long) ** 2), 2), length=long)); used.update(route); return True
forward = {s: search(s) for s in sources}
for s in sources:
    best, prior = forward[s]
    # a few goals per source, nearer by price first, all avenue lanes keep to themselves
    for t in sorted(sinks & best.keys(), key=lambda t: best[t]): 
        route = trace(prior, t); long = sum(pieces[k]['length'] for k in route); gone = math.dist(pieces[s]['nodes'][0, :2], pieces[t]['nodes'][-1, :2])
        if long < 1.9 * gone + 40: note(route)
# and ways through yards that no quickest route takes
back = collections.defaultdict(list)
def search_back(goal):
    best, after, queue = {goal: 0.}, {goal: None}, [(0., goal)]
    while queue:
        d, k = heapq.heappop(queue)
        if d > best[k]: continue
        for j in came[k]:
            e = d + price(pieces[j])
            if pieces[j]['isOpen'] and e < best.get(j, 1e9): best[j] = e; after[j] = k; heapq.heappush(queue, (e, j))
    return best, after
backward = {t: search_back(t) for t in sinks}
inner = [k for k, p in enumerate(pieces) if p['isOpen'] and p['kind'] in ('drive', 'yard', 'parking', 'street') and p['length'] > 4]
for k in sorted(inner, key=lambda k: -pieces[k]['length']):
    if used[k]: continue
    found = []
    for s in sources:
        if k not in forward[s][0]: continue
        for t in sinks:
            if k in backward[t][0]: found.append((forward[s][0][k] + backward[t][0][k], s, t))
    for _, s, t in sorted(found)[:12]:
        first = trace(forward[s][1], k); after = backward[t][1]; j = after[k]
        while j is not None: first.append(j); j = after[j]
        if note(first): break
never = [k for k in inner if not used[k]]
print(len(sources), 'sources', len(sinks), 'sinks', len(routes), 'routes', collections.Counter(r['kind'] for r in routes), '| pieces never driven', len(never), round(sum(pieces[k]['length'] for k in never)), 'm of', round(sum(pieces[k]['length'] for k in inner)))
if __name__ == '__main__':
    if not routes: write_empty('no way leads from edge to edge')
    kept = sorted(used); number = {k: i for i, k in enumerate(kept)}; first_cell = {}; total = 0
    for k in kept: first_cell[k] = total; total += len(pieces[k]['nodes']) - 1
    owner = [k for k in kept for _ in pieces[k]['sweep']]; sweeps = [s for k in kept for s in pieces[k]['sweep']]
    near_next = collections.defaultdict(set)
    for r in routes:
        for i, k in enumerate(r['pieces']):
            s = 0
            for j in r['pieces'][i + 1:]:
                near_next[k].add(j); near_next[j].add(k); s += pieces[j]['length']
                if s > 12: break
    tree = STRtree(sweeps); meets = collections.defaultdict(list); splits = []; place = {}; a, b = tree.query(sweeps, 'intersects')
    # the deck of the avenue passes over the street below it
    def is_high(k): return pieces[k]['speed'] == 60
    for k in kept:
        for i in range(len(pieces[k]['nodes']) - 1): place[first_cell[k] + i] = float(lengths(pieces[k]['nodes'][:, :2])[i])
    for i, j in zip(a, b):
        if i >= j or owner[i] == owner[j] or owner[j] in near_next[owner[i]]: continue
        if is_high(owner[i]) != is_high(owner[j]) and deck.contains(sweeps[i].centroid): continue
        if sweeps[i].intersection(sweeps[j]).area < .06: continue
        # just after a fork the car on the other arm is simply one in front
        if set(came[owner[i]]) & set(came[owner[j]]) and place[i] < 18 and abs(place[i] - place[j]) < 5: splits.append([int(i), int(j)]); continue
        meets[int(i)].append(int(j)); meets[int(j)].append(int(i))
    crossings, rails = [], []
    for c, w in enumerate(walks['crossings']):
        if w['kind'] != 'road': continue
        strip = LineString([w['a'], w['b']]).buffer(1.9, cap_style='flat')
        # drives under the bridge, lanes above it
        crossings += [[int(i), c] for i in tree.query(strip, 'intersects') if sweeps[i].intersection(strip).area > .3]
    tracks = [LineString(p) for p in ground['rails']]
    for t in tracks: rails += [int(i) for i in tree.query(t.buffer(1.5), 'intersects') if not (is_high(owner[i]) and deck.contains(sweeps[i].centroid))]
    rails = sorted(set(rails))
    out = dict(pieces=[dict(speed=pieces[k]['speed'], rank=pieces[k]['rank'], kind=pieces[k]['kind'], turn=pieces[k]['turn'], nodes=[v for row in pieces[k]['nodes'] for v in (round(row[0], 2), round(row[1], 2), round(math.atan2(math.sin(row[2]), math.cos(row[2])), 3))]) for k in kept],
               routes=[dict(kind=r['kind'], share=r['share'], widths=r['widths'], pieces=[number[k] for k in r['pieces']]) for r in routes], meets=[[i, *sorted(meets[i])] for i in sorted(meets)], splits=splits, crossings=crossings, rails=rails)
    path = os.path.join(options.data, 'traffic.json'); json.dump(out, open(path, 'w'), separators=(',', ':'))
    print(len(kept), 'pieces', total, 'cells', sum(len(m) for m in meets.values()) // 2, 'pairs', len(crossings), 'crossing cells', len(rails), 'rail cells', os.path.getsize(path), 'bytes; crossings used', sorted({c for _, c in crossings}))
    print('longest route', round(max(r['length'] for r in routes)), 'edges with cars', len(sources), len(sinks))
    if drawn:
        # the drawn tracks move with the cars
        driven = STRtree([LineString(pieces[k]['nodes'][:, :2]) for k in kept if len(pieces[k]['nodes']) > 1]); most = []
        for w in drawn:
            rows = np.array(w['points'], float); line = Line(rows[:, :2])
            if len(line.p) != len(rows): continue
            _, aside = follow(line, driven, .9); s = np.linspace(0, line.length, len(aside)); off = np.interp(line.s, s, aside); most.append(np.abs(aside).max())
            if most[-1] < .03: continue
            # between two points of the thinned line there may be a swing
            s = np.unique(np.r_[line.s, np.arange(0, line.length, 2.)]); way = line.way(s); p = line.at(s) + np.stack([-np.sin(way), np.cos(way)], -1) * np.interp(s, np.linspace(0, line.length, len(aside)), aside)[:, None]
            w['points'] = drop_twins([[round(float(x), 2), round(float(z), 2), round(float(v), 2)] for (x, z), v in zip(p, np.interp(s, line.s, rows[:, 2]))])
        path = os.path.join(options.data, 'car-ways.json'); json.dump(drawn, open(path, 'w'), separators=(',', ':')); print('tracks moved', sum(m > .1 for m in most), 'of', len(drawn), 'by more than 0.1 m, most', round(max(most), 2), os.path.getsize(path), 'bytes')
    if options.plan:
        from PIL import Image, ImageDraw
        s = 3 if half_x > 300 else 5; w, h = half_x * 2 + 300, half_z * 2 + 320; picture = Image.new('RGB', (w * s, h * s), '#f2f2ee'); draw = ImageDraw.Draw(picture)
        def on(p): return [((x + w / 2) * s, (z + h / 2) * s) for x, z in p]
        for b in area['buildings']: draw.polygon(on(b['rings'][0]['points']), fill='#d8c9bb')
        for g in stands: draw.polygon(on(g.exterior.coords), fill='#9aa')
        met = set(meets)
        for k in range(len(pieces)): draw.line(on(pieces[k]['nodes'][:, :2]), fill='#d33' if not pieces[k]['isOpen'] else '#ccc' if k not in used else {'avenue': '#000', 'street': '#247'}.get(pieces[k]['kind'], '#2a7'), width=3)
        for c in met: draw.point(on([sweeps[c].centroid.coords[0]]), fill='#f80')
        picture.save(options.plan)
