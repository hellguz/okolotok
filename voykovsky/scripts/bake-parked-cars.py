"""Infer parked cars from roads and parking areas into public/data/parked-cars.json; run after bake-area.py: python scripts/bake-parked-cars.py [--place folder] [--out folder] [--overview picture.png]

The positions are NOT observed: they are a seeded guess that follows curbs, mapped parking areas and parking rules.
A place whose data/reference/parked-cars.json lists the cars that photos show gets those, and with them the cars in private yards.
"""
import argparse, json, math, os, random, sys
from collections import Counter
import numpy as np, shapely
from photo_cars import apply_photo_cars
from PIL import Image, ImageDraw
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
from derived_place import DerivedPlace, add_place_options, outline
import yards
from yards import no_parking, parking_gaps, with_yards, yard_asphalt, yard_parking

random.seed(41)
parser = argparse.ArgumentParser(); add_place_options(parser)
parser.add_argument('--out', help='folder with the result of bake-area.py, public/data of the place by default')
parser.add_argument('--overview', help='picture of the result')
parser.add_argument('--keep', help='earlier parked-cars.json: only the yards are filled again, every other car stays')
options = parser.parse_args()
place = DerivedPlace(options.place, options.out, options.osm); parking = place.derived.get('parking', {})
data = place.out
yards.yards[:] = place.corrections('yards', {'yards': []})['yards']
observed = place.corrections('parked-cars', None)
if observed:
    cars = observed['cars'] + (json.loads((place.baked / 'yard-cars.json').read_text('utf8')) if (place.baked / 'yard-cars.json').exists() else [])
    json.dump(dict(cars=cars), open(data / 'parked-cars.json', 'w'), separators=(',', ':'))
    print(len(cars), 'cars, all from photos or in private yards'); sys.exit()
area = json.load(open(os.path.join(data, 'area.json'), encoding='utf8'))
half_x, half_z = area['halfX'], area['halfZ']
world = box(-half_x + 3, -half_z + 3, half_x - 3, half_z - 3)
els = place.elements()
mask = np.asarray(Image.open(os.path.join(data, 'surfaces.png')).convert('RGB'))
px = mask.shape[1] / (2 * half_x)

# length, width, share; the order matches parkedVehicles in src/geometry/parked-vehicles.ts
bodies = [(4.15, 1.76, .22), (4.68, 1.80, .27), (4.6, 1.87, .30), (4.95, 1.93, .05), (4.62, 1.80, .06), (3.62, 1.64, .06), (5.35, 2.0, .04)]
# share per paint; the order matches paints in src/world/create-parked-cars.ts
paints = [.25, .20, .14, .15, .08, .05, .05, .03, .03, .02, 0, 0]

local = place.local
def num(v):
    try: return float(str(v).split(';')[0].replace('m', ''))
    except ValueError: return None
def parts(g, kind): return [p for p in getattr(g, 'geoms', [g]) if p.geom_type == kind and not p.is_empty]

# ---------- the drivable surface, with the same widths as bake-area.py
widths = dict(primary=14, primary_link=7, secondary=7, secondary_link=5, tertiary=7, tertiary_link=5, residential=6.5, living_street=6, unclassified=6, service=4.2)
foot = {'footway', 'path', 'cycleway', 'steps', 'pedestrian', 'track'}
roads, walks, rails, lots = [], [], [], []
for e in els:
    if e['type'] != 'way': continue
    pts, t = [local(p) for p in e['geometry'] if p], e.get('tags', {})
    if len(pts) < 2 or (num(t.get('layer', 0)) or 0) < 0: continue
    line, h = LineString(pts), t.get('highway')
    if not line.intersects(world): continue
    if t.get('railway') in ('tram', 'rail'): rails.append(line)
    if h in foot: walks.append((line, t))
    if h in widths:
        lanes = num(t.get('lanes'))
        w = num(t.get('width')) or (lanes * 3.4 + .6 if lanes else 6 if t.get('service') == 'parking_aisle' else widths[h])
        roads.append((line, w, h, t))
    if t.get('amenity') == 'parking' and t.get('parking') not in ('underground', 'multi-storey') and len(pts) > 3:
        lots.append((shapely.make_valid(Polygon(pts)), t))
widened = Polygon(outline(parking['widened'])).buffer(1) if 'widened' in parking else Polygon()
lots += [(Polygon(outline(lot)), dict(orientation='perpendicular')) for lot in parking.get('lots', [])]
drive = unary_union([l.buffer(w / 2) for l, w, _, _ in roads] + [g for g, _ in lots] + [*[Polygon(outline(lane)) for lane in parking.get('lanes', [])], widened.buffer(-1)]).buffer(2).buffer(-2).intersection(world)
carriageway = {id(r): r[0].buffer(r[1] / 2 + .2) for r in roads}
shapely.prepare(drive)

# ---------- places where nobody parks
ends = Counter()
for l, *_ in roads: ends.update({(round(x, 1), round(z, 1)) for x, z in l.coords})
rank = {}
for l, w, h, _ in roads:
    for x, z in l.coords: rank[round(x, 1), round(z, 1)] = max(rank.get((round(x, 1), round(z, 1)), 0), w)
def is_junction(p):
    """A node shared by ways that meet at an angle, not just one street split into pieces"""
    meets = [l for l, *_ in roads if l.distance(Point(p)) < .2]
    dirs = [math.atan2(b[1] - a[1], b[0] - a[0]) for l in meets for a, b in zip(l.coords, l.coords[1:]) if Point(p).distance(Point(a)) < .2 or Point(p).distance(Point(b)) < .2]
    return any(abs(math.sin(a - dirs[0])) > .45 for a in dirs)
junctions = [Point(p).buffer(rank[p] / 2 + 3.5) for p, c in ends.items() if c > 1 and is_junction(p)]
crossings = [Point(local(e)).buffer(6) for e in els if e['type'] == 'node' and e.get('tags', {}).get('highway') == 'crossing']
buildings = unary_union([Polygon(b['rings'][0]['points'], [r['points'] for r in b['rings'][1:]]).buffer(0) for b in area['buildings']])
# nobody starts nose to nose with a car
views = [Point(view['from']).buffer(7) for view in [place.settings['start']['place'], *place.settings['views']] if not parking.get('carsAtViews')]
def painted(x, z, dx, dz, length, width): return LineString([(x - dx * length / 2, z - dz * length / 2), (x + dx * length / 2, z + dz * length / 2)]).buffer(width / 2 + .05, cap_style='flat')
def corner(p, end, k):
    points = area['buildings'][p['building']]['rings'][end['ring']]['points']
    return LineString([points[end['edge']], points[(end['edge'] + 1) % len(points)]]).interpolate(end['at'][k]).coords[0]
# ways through buildings and the space in front of them
passages = [Polygon([corner(p, end, k) for end in p['ends'] for k in (0, 1)]).buffer(5, join_style='mitre') for p in area['passages']]
street = area['street']
barred = [
    *passages,
    *views,
    *[painted(*m[:6]) for m in area['marks']], *[painted(*a[:4], 5.4, 2.6) for a in area['arrows']],
    buildings.buffer(.7),
    *[l.buffer(2.1) for l in rails],
    *[Point(t[1], t[2]).buffer(.35) for t in area['trees']],
    *[Point(l[0], l[1]).buffer(.35) for l in area['lamps']],
    *[Point(b[0], b[1]).buffer(1) for b in area['benches']],
    *[LineString(b['points']).buffer(.3) for b in street['barriers']], *[LineString(h).buffer(.6) for h in street['hedges']],
    *[Polygon(s) for s in street['solids'] + street['screens'] if len(s) > 2], *[Polygon(p['outline']).buffer(1.5) for p in street['pavilions']],
    *[LineString(s) for s in street['screens'] if len(s) == 2], *[Point(x, z).buffer(2) for kind, x, z, *_ in street['objects'] if kind not in ('garage',)], *[Point(c[0], c[1]).buffer(c[2] + .4) for c in street['columns']],
    *[LineString(l).buffer(6.5) for l in parking.get('emptyKerbs', [])],
    # the road under an overpass and its decks stay free
    *[box(*b) for b in parking.get('emptyBoxes', [])], *[Polygon([(s[0], s[1]) for s in d['sections']] + [(s[2], s[3]) for s in reversed(d['sections'])]).buffer(1) for d in street['decks']],
]
things = [g for g in barred if not g.is_empty]
# parking rules; a car park seen in a photo overrides them
rules = [*junctions, *crossings, *[l.intersection(drive).buffer(1.4) for l, t in walks if t.get('footway') == 'crossing' or l.crosses(drive)]]
barred = things + [g for g in rules if not g.is_empty]
barred_tree = STRtree(barred)
primary = unary_union([l.buffer(w / 2 + .1) for l, w, h, _ in roads if h.startswith('primary')])

cars, shapes = [], []
def footprint(x, z, dx, dz, length, width, pad=0.):
    l, w = length / 2 + pad, width / 2 + pad
    return Polygon([(x + dx * a - dz * b, z + dz * a + dx * b) for a, b in ((-l, -w), (l, -w), (l, w), (-l, w))])
def on_asphalt(shape):
    for x, z in shape.exterior.coords:
        c, r = int((x + half_x) * px), int((z + half_z) * px)
        if not (0 <= r < mask.shape[0] and 0 <= c < mask.shape[1]) or mask[r, c, 0] < 128 or mask[r, c, 1] > 128: return False
    return True
def try_park(x, z, dx, dz, body, lane=None):
    """Add a car unless it would overlap anything; lane is a free strip that has to stay open next to it"""
    length, width, _ = bodies[body]
    shape = footprint(x, z, dx, dz, length, width)
    if not world.contains(shape) or not drive.contains(shape) or not on_asphalt(shape) or shape.intersects(primary): return False
    if any(barred[i].intersects(shape) for i in barred_tree.query(shape)): return False
    roomy = footprint(x, z, dx, dz, length, width, .2)
    if any(roomy.intersects(o) for o in shapes): return False
    if lane is not None and any(lane.intersects(o) for o in shapes): return False
    shapes.append(shape)
    cars.append([round(x, 2), round(z, 2), round(math.atan2(-dz, dx), 4), body, random.choices(range(len(paints)), paints)[0]])
    return True
def pick_body(): return random.choices(range(len(bodies)), [b[2] for b in bodies])[0]
def at(line, s):
    a, b = line.interpolate(max(s - .5, 0)), line.interpolate(min(s + .5, line.length)); d = math.hypot(b.x - a.x, b.y - a.y) or 1
    p = line.interpolate(s); return p.x, p.y, (b.x - a.x) / d, (b.y - a.y) / d
def reach(x, z, nx, nz, far=14):
    """Distance from the road axis to the curb in one direction"""
    hit = [g for g in parts(LineString([(x, z), (x + nx * far, z + nz * far)]).intersection(drive), 'LineString') if g.distance(Point(x, z)) < .05]
    return hit[0].length if hit else 0.

# ---------- mapped parking areas: bays in rows (first, so that rows along curbs respect them)
def turned(dx, dz, a): return dx * math.cos(a) - dz * math.sin(a), dx * math.sin(a) + dz * math.cos(a)
def fill_bay(a, u, v, long, short):
    """Street-side bay: slanted cars, noses at the curb, tails reaching a little into the road"""
    probe = Point(a[0] + u[0] * long / 2 - v[0], a[1] + u[1] * long / 2 - v[1])
    curb, inward = (0, 1) if not drive.contains(probe) else (short, -1)
    slant = math.radians(48 if short > 4.2 else 35)
    s = 2.5
    while s < long - 2:
        body = pick_body(); length, width, _ = bodies[body]
        if random.random() < .86:
            depth = (length * math.sin(slant) + width * math.cos(slant)) / 2 + .2 + random.random() * .15
            nose, off = slant + random.gauss(0, .025), curb + inward * depth
            dx, dz = u[0] * math.cos(nose) - v[0] * inward * math.sin(nose), u[1] * math.cos(nose) - v[1] * inward * math.sin(nose)
            try_park(a[0] + u[0] * s + v[0] * off, a[1] + u[1] * s + v[1] * off, dx, dz, body)
        s += (1.87 + .75) / math.sin(slant)
def fill_lot(lot, tags):
    rect = list(lot.minimum_rotated_rectangle.exterior.coords)
    sides = sorted(((math.dist(rect[i], rect[i + 1]), i) for i in (0, 1)), reverse=True)
    (long, i), (short, _) = sides
    a, b, c = rect[i], rect[i + 1], rect[(i + 2) % 4]
    ux, uz, vx, vz = (b[0] - a[0]) / long, (b[1] - a[1]) / long, (c[0] - b[0]) / short, (c[1] - b[1]) / short
    if tags.get('orientation') == 'diagonal': return fill_bay(a, (ux, uz), (vx, vz), long, short)
    # rows: centre across the lot, and which way the noses point
    rows, y = [], 2.75
    if short < 13: rows = [(short / 2 if short < 8 else 2.9, 1)]
    else:
        while y + 2.6 < short: rows.append((y, len(rows) % 2)); y += 11.2 if len(rows) % 2 else 5.3
    for across, facing in rows:
        busy = tags['busy'] if 'busy' in tags else random.uniform(.68, .9) if tags.get('access') != 'private' else random.uniform(.45, .65)
        s = 1.6 + random.random()
        while s < long - 1.3:
            if random.random() < busy:
                angle = math.pi / 2 + (0 if facing else math.pi) + (math.pi if random.random() < tags.get('reversed', .22) else 0) + random.gauss(0, .02)
                dx, dz = turned(ux, uz, angle)
                off, along = across + random.gauss(0, .12), s + random.gauss(0, .06)
                try_park(a[0] + ux * along + vx * off, a[1] + uz * along + vz * off, dx, dz, pick_body())
            s += 2.55
for lot, tags in lots: fill_lot(lot, tags)
in_lots = len(cars)
lot_zone = unary_union([g for g, _ in lots])

# ---------- rows along curbs
share = dict(residential=.8, living_street=.8, unclassified=.7, service=.52, tertiary=.6, secondary=.42)
def fill_curb(road, side):
    line, w, h, t = road
    one_way = t.get('oneway') == 'yes'
    s, parked = random.uniform(1, 6), random.random() < share[h]
    left = random.uniform(12, 45)
    while s < line.length - 1:
        if left <= 0:
            parked = random.random() < share[h]; left = random.uniform(14, 50) if parked else random.uniform(7, 24)
        if not parked: s += 3; left -= 3; continue
        body = pick_body(); length, width, _ = bodies[body]
        middle = s + length / 2
        if middle > line.length: break
        x, z, dx, dz = at(line, middle)
        nx, nz = -dz * side, dx * side
        edge, other = reach(x, z, nx, nz), reach(x, z, -nx, -nz)
        gap = max(.12, random.gauss(.27, .09))
        open_width = edge + other - gap - width
        # a widened spot is a junction or a yard, a narrow one has no room to pass
        room = 9 if widened.contains(Point(x + nx * edge, z + nz * edge)) else 1.2
        fits = w / 2 - .5 < edge < w / 2 + room and open_width > 2.15
        off = edge - gap - width / 2
        if fits:
            inner = off - width / 2
            strip = min(2.15 if h == 'service' else 2.9, open_width)
            cx, cz = x + nx * (inner - strip / 2 - .02), z + nz * (inner - strip / 2 - .02)
            lane = footprint(cx, cz, dx, dz, length, strip - .1)
            flip = -1 if (side < 0 and not one_way) != (h == 'service' and random.random() < .3) else 1
            wobble = random.gauss(0, .012)
            ax, az = turned(dx * flip, dz * flip, wobble)
            fits = try_park(x + nx * off, z + nz * off, ax, az, body, lane)
        step = length + max(.45, random.lognormvariate(-.15, .45)) if fits else 1.5
        if fits and random.random() < .09: step += random.uniform(2.5, 6)
        s += step; left -= step
for road in sorted(roads, key=lambda r: -r[1]):
    if road[2] not in share or road[3].get('tunnel') or road[3].get('bridge') or road[3].get('service') == 'parking_aisle': continue
    first = 1 if road[3].get('oneway') == 'yes' or random.random() < .6 else -1
    for side in (first, -first): fill_curb(road, side)

# ---------- car parks seen in photos, last, so that a new one moves no car elsewhere
random.seed(43)
if options.keep:
    cars = json.load(open(options.keep))['cars']
    shapes = [footprint(x, z, math.cos(a), -math.sin(a), *bodies[body][:2]) for x, z, a, body, *_ in cars]
cleared = unary_union([yard_asphalt(), *no_parking(), *[lot for lot, _ in yard_parking()]])
for i in [i for i, s in enumerate(shapes) if s.intersects(cleared) or any(barred[k].intersects(s) if k < len(things) else barred[k].contains(s.centroid) for k in barred_tree.query(s))][::-1]: del shapes[i], cars[i]
drive = unary_union([with_yards(drive), *[lot for lot, _ in yard_parking()]]); shapely.prepare(drive)
barred = things; barred_tree = STRtree(barred)
def fill_strip(strip, tags):
    """Cars one behind the other, noses towards a compass direction"""
    rect = list(strip.minimum_rotated_rectangle.exterior.coords)
    a, b, c = rect[:3] if math.dist(rect[0], rect[1]) > math.dist(rect[1], rect[2]) else rect[1:4]
    long, middle = math.dist(a, b), ((c[0] - b[0]) / 2, (c[1] - b[1]) / 2)
    ux, uz, nose, s = (b[0] - a[0]) / long, (b[1] - a[1]) / long, math.radians(tags['nose']), random.random()
    while s < long - 4.5:
        body = pick_body(); length = bodies[body][0]
        if random.random() < tags['busy']:
            dx, dz = turned(math.sin(nose), -math.cos(nose), random.gauss(0, .012)); off = random.gauss(0, .08)
            try_park(a[0] + ux * (s + length / 2) + middle[0] - uz * off, a[1] + uz * (s + length / 2) + middle[1] + ux * off, dx, dz, body)
        s += length + max(.6, random.gauss(1.1, .3))
for lot, tags in yard_parking(): (fill_strip if tags['orientation'] == 'parallel' else fill_lot)(lot, tags)

cars = apply_photo_cars(cars, place.reference)
# the ways between the cars from gardens to doors
ways_through = parking_gaps(); cars = [c for c in cars if not footprint(c[0], c[1], math.cos(c[2]), -math.sin(c[2]), *bodies[c[3]][:2]).intersects(ways_through)]
shapes = [footprint(x, z, math.cos(a), -math.sin(a), *bodies[body][:2]) for x, z, a, body, *_ in cars]
json.dump(dict(cars=cars), open(os.path.join(data, 'parked-cars.json'), 'w'), separators=(',', ':'))
print(len(cars), 'cars,', in_lots, 'in parking areas; bodies', Counter(c[3] for c in cars))
tree = STRtree(shapes)
print('overlapping pairs', sum(len(tree.query(s, 'intersects')) - 1 for s in shapes), '| on a barred place', sum(any(barred[i].intersects(s) for i in barred_tree.query(s)) for s in shapes))

if options.overview:
    zoom = 4
    im = Image.fromarray(np.where(mask.max(-1, keepdims=True) > 90, mask // 3 + 70, np.array([70, 105, 50], 'uint8')).astype('uint8')).resize((half_x * 2 * zoom, half_z * 2 * zoom)); d = ImageDraw.Draw(im)
    q = lambda p: ((p[0] + half_x) * zoom, (p[1] + half_z) * zoom)
    for b in area['buildings']: d.polygon([q(p) for p in b['rings'][0]['points']], fill='#c8b48c')
    for t in area['trees']: x, z = q(t[1:3]); d.ellipse([x - 2, z - 2, x + 2, z + 2], fill='#8f8')
    for m in area['marks']: d.line([q((m[0] - m[2] * m[4] / 2, m[1] - m[3] * m[4] / 2)), q((m[0] + m[2] * m[4] / 2, m[1] + m[3] * m[4] / 2))], fill='#aaa')
    for r in rails: d.line([q(p) for p in r.coords], fill='#44f', width=2)
    for shape, car in zip(shapes, cars):
        d.polygon([q(p) for p in shape.exterior.coords], fill='white', outline='black')
        d.line([q(car[:2]), q((car[0] + math.cos(car[2]) * 2, car[1] - math.sin(car[2]) * 2))], fill='red', width=2)
    im.save(options.overview)
