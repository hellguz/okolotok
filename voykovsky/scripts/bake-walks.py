"""Where people can walk: public/data/walk-network.json (ways, crossings and the ends of trips) and walk-field.png (free room around every half metre).
Reads what the other bakes wrote (area.json, parked-cars.json, water-ground.png), the drives of cars (drive.json of bake-car-ways.py) and the footways of data/raw/osm-pad.json.
python scripts/bake-walks.py [--place folder] [--drive path/to/drive.json] [--out folder] [--plan picture.png] [--keep-field, for changes to the ways only]"""
import argparse, json, math, re, time
from pathlib import Path
import numpy as np, shapely, shapely.prepared
from PIL import Image, ImageDraw
from affine import Affine
from rasterio.features import rasterize
from scipy import ndimage as nd
from shapely.geometry import LineString, MultiPoint, Point, Polygon, box
from shapely.ops import substring, unary_union
from shapely.strtree import STRtree
from derived_place import DerivedPlace, add_place_options
from walk_graph import Graph, find_way

root = Path(__file__).resolve().parent.parent
options = argparse.ArgumentParser(); add_place_options(options); options.add_argument('--drive'); options.add_argument('--out'); options.add_argument('--plan'); options.add_argument('--keep-field', action='store_true')
options = options.parse_args(); here = DerivedPlace(options.place, osm=options.osm); data = here.out; out = Path(options.out) if options.out else data; own = here.derived.get('walks', {})
def read(path): return json.loads(Path(path).read_text(encoding='utf8'))
area = read(data / 'area.json'); street = area['street']; half_x, half_z = area['halfX'], area['halfZ']
cars = read(data / 'parked-cars.json')['cars']; ways_of_cars = read(options.drive or here.baked / 'drive.json')
osm = here.elements()
cell = .5; columns, rows = int(half_x * 2 / cell), int(half_z * 2 / cell)
began = time.time()
def say(*words): print(f'{time.time() - began:5.0f} s', *words, flush=True)

# ---------- helpers
place = here.local
def along_edge(points, edge, metres):
    a, b = points[edge], points[(edge + 1) % len(points)]; n = math.dist(a, b); ux, uz = (b[0] - a[0]) / n, (b[1] - a[1]) / n
    return a[0] + ux * metres, a[1] + uz * metres, ux, uz
def grid_height(g, x, z, first_x, first_z):
    u, v = (x - first_x) / g['step'], (z - first_z) / g['step']
    if not (0 <= u < g['columns'] - 1 and 0 <= v < g['rows'] - 1): return 0
    c, r = int(u), int(v); u -= c; v -= r; h = g['heights']; i = r * g['columns'] + c; j = i + g['columns']
    return (h[i] * (1 - u) + h[i + 1] * u) * (1 - v) + (h[j] * (1 - u) + h[j + 1] * u) * v
def ground(x, z):
    t = area['terrain']; x, z = min(max(x, -half_x), half_x - .1), min(max(z, -half_z), half_z - .1)
    return grid_height(t, x, z, -half_x, -half_z) + sum(grid_height(g, x, z, g['x'], g['z']) for g in [street['rise'], *t.get('fine', [])])
def deck_parts(deck): return [(Polygon([a[:2], a[2:4], b[2:4], b[:2]]), a, b) for a, b in zip(deck['sections'], deck['sections'][1:])]
def quad(x, z, angle, length, width):
    c, s = math.cos(angle), math.sin(angle)
    return Polygon([(x + c * l - s * w, z - s * l - c * w) for l, w in ((-length / 2, -width / 2), (length / 2, -width / 2), (length / 2, width / 2), (-length / 2, width / 2))])

# ---------- decks: the upper level
parts = [(shape, a, b, deck['kind']) for deck in street['decks'] for shape, a, b in deck_parts(deck) if shape.is_valid and shape.area > .01]
deck_tree = STRtree([p[0] for p in parts])
def deck_height(x, z, kinds=None):
    best = None
    for i in deck_tree.query(Point(x, z), predicate='intersects'):
        _, a, b, kind = parts[i]
        if kinds and kind not in kinds: continue
        la, lb = LineString([a[:2], a[2:4]]), LineString([b[:2], b[2:4]]); da, db = la.distance(Point(x, z)), lb.distance(Point(x, z)); h = a[4] + (b[4] - a[4]) * da / max(da + db, 1e-6)
        best = h if best is None else max(best, h)
    return best
footed = {'path', 'walkway', 'stairs', 'wing', 'platform'}
deck_all = unary_union([p[0].buffer(.02) for p in parts]); deck_walk = unary_union([p[0].buffer(.02) for p in parts if p[3] in footed]).difference(unary_union([p[0] for p in parts if p[3] in ('lane',)]))
samples = [(p[0], (p[1][4] + p[2][4]) / 2) for p in parts]
# below a bridge people need room for their heads; a deck that lies on its ground is ground for the lower level too, if it is not a railway
def lift(shape, height): c = shape.representative_point(); return height - ground(c.x, c.y)
low_decks = unary_union([p[0].buffer(.02) for p in parts if .35 < lift(p[0], (p[1][4] + p[2][4]) / 2) < 2.6 or p[3] in ('tram', 'ballast', 'slabs') and lift(p[0], (p[1][4] + p[2][4]) / 2) < 2.6])

# ---------- things nobody walks through
text = (root / 'src/trees/tree-species.ts').read_text(encoding='utf8'); trunks = {}
for name, body in re.findall(r"^  '?([a-z-]+)'?: \{\n(.*?)^  \},", text, re.S | re.M):
    height, radius = re.search(r'height: ([\d.]+)', body), re.search(r'trunkRadius: ([\d.]+)', body)
    if height and radius: trunks[name] = float(height[1]), float(radius[1])
def trunk(kind, height): usual, radius = trunks.get(kind, (12, .15)); return min(radius * (height / usual) ** 1.15 * 1.32, .8)
def with_yards(rings):
    whole = None
    for ring in rings:
        shape = Polygon(ring['points']).buffer(0); whole = shape if whole is None else whole.symmetric_difference(shape)
    return whole
passages = []
for passage in area['passages']:
    corners = []
    for end in passage['ends']:
        points = area['buildings'][passage['building']]['rings'][end['ring']]['points']; corners += [along_edge(points, end['edge'], at)[:2] for at in end['at']]
    a, b, c, d = corners; middle = LineString([((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), ((c[0] + d[0]) / 2, (c[1] + d[1]) / 2)]); n = middle.length; (x0, z0), (x1, z1) = middle.coords
    long = LineString([(x0 - (x1 - x0) / n * 3, z0 - (z1 - z0) / n * 3), (x1 + (x1 - x0) / n * 3, z1 + (z1 - z0) / n * 3)])
    passages.append((Polygon(corners).buffer(.3, join_style='mitre'), long))
buildings = [with_yards(b['rings']).difference(unary_union([p[0] for p in passages])) for b in area['buildings']]
sizes = [(4.15, 1.76), (4.68, 1.8), (4.6, 1.87), (4.95, 1.93), (4.62, 1.8), (3.62, 1.64), (5.35, 2.), (3.97, 1.72), (4.52, 1.78), (4.4, 1.8), (4.12, 1.62), (4.25, 1.7), (4.34, 1.82), (5.35, 2.0), (4.36, 1.94)]
parked = [quad(x, z, angle, *sizes[body]) for x, z, angle, body, *_ in cars]
hard = [*buildings, *parked, *[Polygon(p).buffer(0) for p in street['solids']], *[LineString(l).buffer(.06) for l in street['screens']], *[LineString([p[:2] for p in l]).buffer(.06) for l in street.get('ledges', [])]]
hard += [LineString(b['points']).buffer(.08) for b in street['barriers'] if not b['onDeck'] and len(b['points']) > 1] + [LineString(h).buffer(.45) for h in street['hedges']]
hard += [Point(t[1:3]).buffer(trunk(t[0], t[3])) for t in area['trees'] if t[0] != 'shrub'] + [Point(t[1:3]).buffer(min(t[4], .9) * .7) for t in area['trees'] if t[0] == 'shrub']
hard += [Point(l[:2]).buffer(.16) for l in area['lamps'] if not l[4]] + [Point(m[:2]).buffer(.18) for m in street['masts']]
hard += [Point(c[:2]).buffer(c[2] * 1.3) for c in street['columns']] + [Point(b[:2]).buffer(.95) for b in area['benches']]
hard += [Point(d[1:3]).buffer(.35) for d in street['details'] if d[0] in ('traffic-light', 'block', 'lift-gate')] + [Polygon(p['outline']).buffer(.05) for p in street['pavilions']]
hard += [Point(o[1:3]).buffer({'flower-bed': 2.6, 'log-sandbox': 2.3}.get(o[0], .3)) for o in street['objects'] if o[0] in ('flower-bed', 'log-sandbox', 'notice', 'trunk-wrap')]
for p in street['props']:
    if p['kind'] == 'fence': hard.append(LineString([p['from'], p['to']]).buffer(.1))
    if p['kind'] == 'bars': hard += [LineString([(a[0], a[2]), (b[0], b[2])]).buffer(.05) for a, b in p['lines'] if math.dist((a[0], a[2]), (b[0], b[2])) > .05]
    if p['kind'] == 'box': hard.append(Point(p['at'][:2]).buffer(max(p['size'][0], p['size'][2]) / 2))
for wall in street['masonry']:
    for a, b in zip(wall, wall[1:]):
        if max(a[3] - a[2], b[3] - b[2]) > .4: hard.append(LineString([a[:2], b[:2]]).buffer(.15))
hard = [h for h in hard if not h.is_empty]
on_deck = [LineString(b['points']).buffer(.08) for b in street['barriers'] if b['onDeck']] + [Point(l[:2]).buffer(.16) for l in area['lamps'] if l[4]]

# ---------- streets and rails, open only at crossings
drive = unary_union([Polygon(rings[0], rings[1:]).buffer(0) for rings in ways_of_cars['drive']])
footways = unary_union([LineString([place(p) for p in e['geometry']]) for e in osm if e['type'] == 'way' and len(e['geometry']) > 1 and e.get('tags', {}).get('highway') in ('footway', 'path', 'pedestrian', 'cycleway')])
def is_shared(road):
    """People walk on yards and living streets, and at the side of quiet streets that have no footway for most of their length"""
    if road['kind'] in ('service', 'living_street', 'pedestrian', 'track'): return True
    if own.get('hasFootwaysEverywhere') or road['kind'] not in ('residential', 'unclassified'): return False
    line = LineString(road['points']); reach = road['width'] / 2 + 9; x0, z0, x1, z1 = line.bounds; near = shapely.clip_by_rect(footways, x0 - reach - 1, z0 - reach - 1, x1 + reach + 1, z1 + reach + 1)
    return line.intersection(near.buffer(reach)).length < line.length * .4
ways_streets = [r for r in ways_of_cars['roads'] if not is_shared(r)]
streets = unary_union([LineString(r['points']).buffer(r['width'] / 2 + 1.2, cap_style='flat') for r in ways_streets]).intersection(drive).buffer(.05)
# side pockets for parking belong to the street, yards do not
streets = unary_union([streets, *[p for p in shapely.get_parts(drive.difference(streets).buffer(-.05)) if p.area < 60 and p.distance(streets) < .2]])
stops = {}
for e in osm:
    tags = e.get('tags', {})
    if e['type'] == 'node' and (tags.get('railway') == 'tram_stop' or tags.get('highway') == 'bus_stop'): stops[place(e)] = 'tram' if 'railway' in tags else 'bus'
tram_lines = [t['points'] for t in area['tracks'] if t['kind'] == 'tram']
# a stop without a drawn track gets no tram
stops = {p: kind for p, kind in stops.items() if max(abs(p[0]) - half_x, abs(p[1]) - half_z) <= -5 and (kind == 'bus' and ways_streets or kind == 'tram' and min((LineString(l).distance(Point(p)) for l in tram_lines), default=9) < 1)}
def bearing(a, b): return math.atan2(b[1] - a[1], b[0] - a[0])
def swept(line):
    """Ground under a tram on a piece of track and on those that lead on: between two bogies, with both ends swinging out in curves"""
    def next_to(points):
        ways = [l[::d] for l in tram_lines for d in (1, -1) if math.dist(l[::d][0], points[-1]) < .3 and abs(math.remainder(bearing(l[::d][0], l[::d][1]) - bearing(points[-2], points[-1]), math.tau)) < .5]
        return [LineString(w) for w in ways]
    found = []
    ahead, behind = next_to(line) or [None], next_to(line[::-1]) or [None]
    for a in ahead:
        for b in behind:
            whole = LineString([*(substring(b, .1, 12).coords[::-1] if b else []), *line, *(substring(a, .1, 12).coords if a else [])])
            for k in range(int((whole.length - 7.5) / .5) + 1):
                (x0, z0), (x1, z1) = [whole.interpolate(k * .5 + at).coords[0] for at in (0, 7.5)]; found.append(quad((x0 + x1) / 2, (z0 + z1) / 2, -bearing((x0, z0), (x1, z1)), 14, 2.5))
    return unary_union(found)
around = box(-half_x - 20, -half_z - 20, half_x + 20, half_z + 20)
rails = unary_union([*[LineString(t['points']).buffer(1.7, cap_style='flat') for t in area['tracks'] if not t['onDeck']], *[LineString(t['points']).intersection(around).buffer(1.7, cap_style='flat') for t in area.get('railway', {}).get('tracks', [])]])
trams = unary_union([swept(t['points']) for t in area['tracks'] if t['kind'] == 'tram' and not t['onDeck']]).buffer(.95)
# where people get on and off they come closer
platforms = unary_union([Point(p).buffer(18) for p, kind in stops.items() if kind == 'tram'])
# trams also run on the ground below a bridge
tracks = unary_union([rails, trams.difference(platforms)]); wide_tracks = unary_union([rails, trams])
crossing_points = [(Point(c['at']), c['hasSignals']) for c in ways_of_cars['crossingPoints']]
tram_points = [Point(place(e)) for e in osm if e['type'] == 'node' and e.get('tags', {}).get('railway') in ('tram_crossing', 'crossing')]
bounds = box(-half_x + 2, -half_z + 2, half_x - 2, half_z - 2)

lines = []  # (line, kind, level)
special = own.get('ways', {})
def level_of(line):
    """1 where a way lies on a bridge above the ground it would have below"""
    if not line.intersects(deck_walk.buffer(1.5)): return None
    p = line.interpolate(.5, normalized=True); h = deck_height(p.x, p.y); return 1 if h is not None and h - ground(p.x, p.y) > .35 else None
for e in osm:
    tags = e.get('tags', {}); kind = tags.get('highway')
    if e['type'] != 'way' or kind not in ('footway', 'path', 'steps', 'pedestrian', 'cycleway', 'service') or tags.get('access') == 'no' and tags.get('foot') != 'yes': continue
    if float(tags.get('layer', 0)) < 0 or tags.get('tunnel') == 'yes': continue
    line = LineString(special.get(str(e['id']), [place(p) for p in e['geometry']]))
    if tags.get('tunnel') == 'building_passage': continue
    kind = 'drive' if kind == 'service' else 'steps' if kind == 'steps' else 'path' if kind == 'path' else 'footway'
    is_up = tags.get('bridge') == 'yes'
    for part in shapely.get_parts(line.intersection(bounds)):
        if part.length > .3: lines.append((part, 'marked' if tags.get('footway') == 'crossing' else kind, 1 if is_up else 0))
for _, middle in passages: lines.append((middle, 'passage', 0))
def side_of(road):
    """Where people walk on a street without a footway: at its left side, and in the middle where cars are guests"""
    line = LineString(road['points']); return line if road['kind'] in ('living_street', 'pedestrian') else line.offset_curve(-max(road['width'] / 2 - .7, 0))
def open_squares():
    """Outlines of the open areas that people cross in any direction"""
    found = []
    for e in osm:
        tags = e.get('tags', {})
        if e['type'] != 'way' or len(e['geometry']) < 4 or e['geometry'][0] != e['geometry'][-1]: continue
        if tags.get('highway') in ('pedestrian', 'footway') and tags.get('area') == 'yes' or tags.get('place') == 'square': found.append(Polygon([place(p) for p in e['geometry']]).buffer(0))
    return [*found, *[Polygon(q) for q in own.get('squares', [])]]
def mesh(square, step=11):
    """Ways along, across and askew over a square, so that nobody goes around it"""
    inner = square.buffer(-1.5)
    if inner.is_empty or inner.area < 150: return []
    corners = list(square.minimum_rotated_rectangle.exterior.coords); a, b = max(zip(corners, corners[1:]), key=lambda s: math.dist(*s)); turn = math.atan2(b[1] - a[1], b[0] - a[0]); middle = inner.centroid; far = math.dist(square.bounds[:2], square.bounds[2:])
    found = []
    for askew, gap in ((0, step), (math.pi / 2, step), (math.pi / 4, step * math.sqrt(2)), (-math.pi / 4, step * math.sqrt(2))):
        ux, uz = math.cos(turn + askew), math.sin(turn + askew); n = int(far / gap) + 1
        for k in range(-n, n + 1):
            x, z = middle.x - uz * k * gap, middle.y + ux * k * gap
            found += [q for q in shapely.get_parts(LineString([(x - ux * far, z - uz * far), (x + ux * far, z + uz * far)]).intersection(inner)) if q.geom_type == 'LineString' and q.length > step * .8]
    return found
if not own.get('hasFootwaysEverywhere'):
    for road in ways_of_cars['roads']:
        if is_shared(road) and road['kind'] != 'service': lines += [(q, 'drive', 0) for q in shapely.get_parts(side_of(road).intersection(bounds)) if q.length > .3]
    squares = unary_union(open_squares()); squares = squares.buffer(.4).buffer(-.4) if not squares.is_empty else squares
    lines += [(q, 'footway', 0) for square in shapely.get_parts(squares) if square.geom_type == 'Polygon' for line in mesh(square.intersection(bounds)) for q in shapely.get_parts(line) if q.length > .3]
def steep_ground():
    """Sides of banks that are too steep to walk on, apart from drawn ways and steps over them"""
    rise = street['rise']; size = rise['step']; heights = {}
    for r in range(rise['rows'] - 1):
        for c in range(rise['columns'] - 1): heights[c, r] = ground(rise['x'] + c * size, rise['z'] + r * size)
    slope = lambda a, b, c, d: math.hypot(b + d - a - c, c + d - a - b) / 2 / size
    cells = [box(rise['x'] + c * size, rise['z'] + r * size, rise['x'] + (c + 1) * size, rise['z'] + (r + 1) * size) for c, r in heights if (c + 1, r + 1) in heights and slope(heights[c, r], heights[c + 1, r], heights[c, r + 1], heights[c + 1, r + 1]) > .65]
    return list(shapely.get_parts(unary_union(cells).difference(unary_union([line.buffer(1.6) for line, kind, level in lines if not level]))))
steep = steep_ground(); hard += steep
say(len(lines), 'ways,', len(hard), 'obstacles', round(sum(p.area for p in steep)), 'm2 too steep')

# ---------- crossings: where a footway meets a street or a track at a place meant for it
openings = []; crossings = []
# elsewhere than on wide streets people also cross where a footway simply goes on
crosses_anywhere = not own.get('hasFootwaysEverywhere')
def add_crossing(piece, kind, has_signals):
    a, b = Point(piece.coords[0]), Point(piece.coords[-1])
    if a.distance(b) < 1 or any(o['line'].distance(piece) < 1 and o['line'].hausdorff_distance(piece) < 4 for o in crossings): return
    crossings.append(dict(line=LineString([a, b]), kind=kind, signals=has_signals))
def merge_crossings():
    """Two in a row without room to stand between them are one"""
    for i, c in enumerate(crossings):
        for d in crossings[i + 1:]:
            pairs = [(p, q) for p in (0, -1) for q in (0, -1)]; near, p, q = min((math.dist(c['line'].coords[p], d['line'].coords[q]), p, q) for p, q in pairs)
            a, m, n, b = c['line'].coords[-1 - p], c['line'].coords[p], d['line'].coords[q], d['line'].coords[-1 - q]
            if near > 1.6 or abs(math.remainder(bearing(a, m) - bearing(n, b), math.tau)) > .6: continue
            crossings.remove(d); c.update(line=LineString([a, b]), kind='road' if 'road' in (c['kind'], d['kind']) else c['kind'], signals=c['signals'] or d['signals']); return True
    return False
wall = unary_union([streets, tracks]); wide_wall = unary_union([streets, wide_tracks]); trams = trams.difference(streets)
for line, kind, level in lines:
    if level or kind in ('drive', 'passage'): continue
    for piece in shapely.get_parts(line.intersection(wide_wall)):
        if piece.geom_type != 'LineString' or piece.length < 1.2 or piece.length > 60: continue
        road = piece.intersection(streets).length > .5
        near = [s for p, s in crossing_points if p.distance(piece) < 5]
        if road and not (near or kind == 'marked' or crosses_anywhere) or not road and not any(p.distance(piece) < 5 for p in tram_points) and kind != 'marked': continue
        add_crossing(piece, 'road' if road else 'tram' if piece.intersects(trams) else 'rail', any(near))
while merge_crossings(): pass
# joining two in a row can give one that lies on another; the cells of a crossing belong to one number only, so the later one goes
def is_twin(c, d): return c['line'].distance(d['line']) < 3 and c['line'].hausdorff_distance(d['line']) < 4
kept = []
for c in crossings:
    twin = next((d for d in kept if is_twin(c, d)), None)
    if twin: twin['signals'] = twin['signals'] or c['signals']
    else: kept.append(c)
crossings = kept
def longer(line, more):
    (ax, az), (bx, bz) = line.coords[0], line.coords[-1]; n = math.dist((ax, az), (bx, bz)); ux, uz = (bx - ax) / n, (bz - az) / n
    return LineString([(ax - ux * more, az - uz * more), (bx + ux * more, bz + uz * more)])
opening = unary_union([longer(c['line'], .8).buffer(2, cap_style='flat') for c in crossings])
closed = wall.difference(opening)
say(len(crossings), 'crossings', sum(c['signals'] for c in crossings), 'with lights,', sum(c['kind'] == 'tram' for c in crossings), 'over tracks')

# ---------- room around every half metre, never more than there is (0.04 m), for both levels
fine = 4
def room(shapes, reach=box(-half_x, -half_z, half_x, half_z)):
    """Metres to the nearest shape at the middles of the cells, lowered so that mixing them stays true in between; measured on cells of 12.5 cm, which count as full when a shape touches them"""
    size = cell / fine; x0, z0, x1, z1 = reach.bounds
    full = rasterize([q for s in shapes for q in shapely.get_parts(s) if not q.is_empty], out_shape=(rows * fine + 1, columns * fine + 1), transform=Affine(size, 0, -half_x - size / 2, 0, size, -half_z - size / 2), all_touched=True, dtype='uint8')
    field = np.zeros((rows, columns)); tile = 256; edge = 11; worst = 0
    for r in range(0, rows, tile):
        for c in range(0, columns, tile):
            r0, c0, r1, c1 = max(r - edge, 0), max(c - edge, 0), min(r + tile + edge, rows), min(c + tile + edge, columns)
            if c1 * cell - half_x < x0 or c0 * cell - half_x > x1 or r1 * cell - half_z < z0 or r0 * cell - half_z > z1: continue
            part = full[r0 * fine:r1 * fine + 1, c0 * fine:c1 * fine + 1]
            true = np.minimum(nd.distance_transform_edt(part == 0) * size - .05, 5.1).clip(0) if part.any() else np.full(part.shape, 5.1)
            found, off = lower(true); worst = max(worst, off); field[r:r + tile, c:c + tile] = found[r - r0:r - r0 + tile, c - c0:c - c0 + tile]
    xs, zs = np.meshgrid(np.arange(columns) * cell - half_x + cell / 2, np.arange(rows) * cell - half_z + cell / 2)
    return np.where((xs >= x0) & (xs <= x1) & (zs >= z0) & (zs <= z1), field, 0), worst
def lower(true):
    """Posts are thinner than a cell, so the corners around them must come down"""
    field = true[fine // 2::fine, fine // 2::fine].copy(); m, n = field.shape; steps = range(fine + 1)
    for turn in range(16):
        cut = np.zeros(field.shape); worst = 0
        for i in steps:
            for j in steps:
                v, u = i / fine, j / fine; t = true[fine // 2 + i::fine, fine // 2 + j::fine][:m - 1, :n - 1]
                corners = [((1 - u) * (1 - v), 0, 0), (u * (1 - v), 0, 1), ((1 - u) * v, 1, 0), (u * v, 1, 1)]
                over = sum(w * field[a:a + m - 1, b:b + n - 1] for w, a, b in corners) - t - .04; worst = max(worst, float(over.max())); over = np.maximum(over, 0) / sum(w * w for w, a, b in corners)
                for w, a, b in corners: view = cut[a:a + m - 1, b:b + n - 1]; np.maximum(view, over * w, out=view)
        field = np.maximum(field - cut, 0)
    return field, worst
def cut_up(shape): return [q for q in shapely.get_parts(shape) if q.geom_type == 'Polygon']
if not options.keep_field: ground_room, off = room([*hard, closed, low_decks.difference(opening)]); say('ground level, still too wide by', round(off, 3))
x0, z0, x1, z1 = deck_all.buffer(8).bounds if parts else (0, 0, 0, 0); near_deck = box(max(x0, -half_x), max(z0, -half_z), min(x1, half_x), min(z1, half_z))
def drops():
    """Edges of the walkable decks where the ground beside lies lower, and all decks without a way for feet"""
    found = [*cut_up(deck_all.difference(deck_walk.buffer(.05)))]
    for ring in [r for p in shapely.get_parts(deck_walk) for r in (p.exterior, *p.interiors)]:
        for a, b in zip(ring.coords, ring.coords[1:]):
            steps = max(int(math.dist(a, b) / .5), 1)
            for k in range(steps):
                p, q = [(a[0] + (b[0] - a[0]) * t / steps, a[1] + (b[1] - a[1]) * t / steps) for t in (k, k + 1)]; m = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
                h = deck_height(*m); inner = deck_height(*m, footed)
                if h is None: h = inner = max(deck_height(m[0] + dx, m[1] + dz) or -9 for dx in (-.06, .06) for dz in (-.06, .06))
                if inner is not None and abs(h - ground(*m)) > .45: found.append(LineString([p, q]).buffer(.02))
    return found
def steps_between_decks():
    """Sides of stairs and bridges above another deck, such as a platform; whoever stands below is not on that level there"""
    found = []
    for shape, a, b, kind in parts:
        if kind not in footed: continue
        ring = shapely.geometry.polygon.orient(shape).exterior.coords
        for p, q in zip(ring, ring[1:]):
            n = math.dist(p, q); count = max(int(n / .25), 1)
            if n < .05: continue
            nx, nz = (q[1] - p[1]) / n * .06, -(q[0] - p[0]) / n * .06
            for k in range(count):
                s, e = [(p[0] + (q[0] - p[0]) * t / count, p[1] + (q[1] - p[1]) * t / count) for t in (k, k + 1)]; m = (s[0] + e[0]) / 2, (s[1] + e[1]) / 2
                inside, outside = deck_height(m[0] - nx, m[1] - nz), deck_height(m[0] + nx, m[1] + nz)
                if inside is not None and outside is not None and abs(inside - outside) > .45: found.append(LineString([s, e]).buffer(.02))
    return found
# metres of the doors from the middle of a car, as in src/trains/commuter-shape.ts
train_door_places = {'commuter-car': (-7.6, 0, 7.6), 'commuter-head': (-7.6, 0, 6.6)}
has_platforms = any(p[3] == 'platform' for p in parts)
above = [h.difference(deck_all) for h in hard if h.intersects(near_deck)] + cut_up(closed.intersection(near_deck).difference(deck_all))
if not options.keep_field and not parts: upper_room = np.zeros((rows, columns))
if not options.keep_field and parts: upper_room, off = room([*above, *on_deck, *drops(), *(steps_between_decks() if has_platforms else [])], near_deck); say('upper level, still too wide by', round(off, 3))

# puddles at their fullest in 16 steps, only where someone could walk
if not options.keep_field:
    puddle = np.asarray(Image.open(data / 'water-ground.png').convert('RGB'))[..., 0]
    wet = np.where((ground_room > .1) & (puddle > 84), np.round(puddle / 17) * 17, 0).astype(np.uint8)
    byte = lambda field: np.minimum(np.floor(field / .02), 255).astype(np.uint8)
    Image.fromarray(np.dstack([byte(ground_room), byte(upper_room), wet])).save(out / 'walk-field.png', optimize=True)
written_field = np.asarray(Image.open(out / 'walk-field.png')); fields = [written_field[..., 0] * .02, written_field[..., 1] * .02]

# ---------- network
def raster(shapes, reach):
    im = Image.new('1', (columns, rows)); d = ImageDraw.Draw(im)
    for l in shapes:
        for q in shapely.get_parts(l.buffer(reach)): d.polygon([((x + half_x) / cell, (z + half_z) / cell) for x, z in q.exterior.coords], fill=1)
    return np.asarray(im)
flat = [l for l, kind, level in lines if not level]
paved = raster([l for l, kind, level in lines if kind in ('footway', 'marked', 'path', 'steps', 'passage') and not level], 1.2)
im = Image.new('1', (columns, rows)); pen = ImageDraw.Draw(im)
for q in shapely.get_parts(drive.buffer(0)):
    pen.polygon([((x + half_x) / cell, (z + half_z) / cell) for x, z in q.exterior.coords], fill=1)
    for hole in q.interiors: pen.polygon([((x + half_x) / cell, (z + half_z) / cell) for x, z in hole.coords], fill=0)
asphalt = np.asarray(im)
def price(free, base): return np.where(free < .42, 0, base * np.where(free < .55, 3, np.where(free < .8, 1.5, 1)))
prices = [price(fields[0], np.where(paved, 1, np.where(asphalt, 1.5, 3.2))), price(fields[1], 1)]
graph = Graph(prices=prices, fields=fields, cell=cell, half=(half_x, half_z))

# noded by hand: all ways of the ground cut each other; streets and tracks are cut out, since only crossings lead over them
cut = unary_union([l for l in flat]).difference(closed.buffer(.3)).difference(unary_union([longer(c['line'], .5).buffer(1.5, cap_style='flat') for c in crossings]))
for piece in shapely.get_parts(shapely.line_merge(cut) if cut.geom_type != 'LineString' else cut):
    if piece.length < .4: continue
    kind = 'footway'; middle = piece.interpolate(.5, normalized=True)
    near = min(((l.distance(middle), order, k) for order, (l, k, level) in enumerate(lines) if not level), default=None)
    graph.add_line(piece.coords, dict(marked='footway').get(near[2], near[2]), 0)
for k, c in enumerate(crossings):
    line = longer(c['line'], .7); c['nodes'] = graph.add_line(line.coords, 'crossing', 0, crossing=k, is_straight=True)
for line, kind, level in lines:
    if level: graph.add_line(line.coords, 'footway', 1)
say(len(graph.nodes), 'nodes', len(graph.edges), 'edges')
# walks on banks and stairs: decks that OSM knows as ways of the ground
def deck_line(deck): return [((a[0] + a[2]) / 2, (a[1] + a[3]) / 2) for a in deck['sections']]
for deck in street['decks']:
    if deck['kind'] in ('path', 'stairs'):
        line = deck_line(deck); graph.add_line(line if deck['kind'] == 'path' else LineString(longer(LineString([line[0], line[-1]]), .4)).coords, 'steps' if deck['kind'] == 'stairs' else 'footway', 1)
    if deck['kind'] == 'platform':
        # only where no bridge or stair lies over it; the ends lie on the rim, where a rounded place can miss the deck
        open_run = []
        for a, p in [*zip(deck['sections'], deck_line(deck)), (None, None)]:
            if a and (deck_height(*p) or a[4]) - a[4] < .3: open_run.append(p); continue
            if len(open_run) > 1: graph.add_line(open_run, 'footway', 1)
            open_run = []
if has_platforms: graph.join_touching(1)
graph.join_levels(deck_height, ground, deck_all, has_platforms)
graph.join_near(3)
graph.join_parts(60); say(len(graph.nodes), 'nodes', len(graph.edges), 'edges,', graph.count_parts(), 'parts')

# ---------- ends of trips
ends = []
def add_end(kind, inside, outside, building=-1, level=0, **more):
    """A door: people come out of a place in the wall and go on from the free place before it"""
    node = next((n for n in (graph.join_point(outside, reach, kind, level) for reach in (30, 90)) if n is not None), None)
    if node is None: lost.append((kind, [round(v, 1) for v in outside])); return
    ends.append(dict(kind=kind, node=node, inside=[round(v, 2) for v in inside], building=building, **more))
lost = []
def outwards(points, edge, at):
    x, z, ux, uz = along_edge(points, edge, at); shape = Polygon(points).buffer(0); sign = 1 if not shape.contains(Point(x - uz * .1, z + ux * .1)) else -1
    return x, z, -uz * sign, ux * sign
for k, b in enumerate(area['buildings']):
    rings = [r['points'] for r in b['rings']]
    for door in b['doors']:
        x, z, nx, nz = outwards(rings[door['ring']], door['edge'], door['at']); nx, nz = (nx, nz) if door['ring'] == 0 else (-nx, -nz)
        add_end('home' if door['main'] else 'door', (x - nx * .4, z - nz * .4), (x + nx * 1.1, z + nz * 1.1), k)
    for shop in b['shops']:
        x, z, nx, nz = outwards(rings[shop['ring']], shop['edge'], shop['at']); nx, nz = (nx, nz) if shop['ring'] == 0 else (-nx, -nz)
        add_end('shop', (x - nx * .4, z - nz * .4), (x + nx * 1.1, z + nz * 1.1), k, name=shop['name'], trade=shop['kind'])
for p in street['pavilions']:
    n = math.dist(p['outline'][p['front']], p['outline'][(p['front'] + 1) % 4])
    x, z, nx, nz = outwards(p['outline'], p['front'], n / 2)
    add_end('metro', (x - nx * .5, z - nz * .5), (x + nx * 1.2, z + nz * 1.2), name=p['number'])
for x, z, angle in area['benches']:
    fx, fz = math.sin(angle), math.cos(angle); level = 1 if has_platforms and (deck_height(x, z, {'platform'}) or -9) - ground(x, z) > .8 else 0
    side = max((1, -1), key=lambda s: fields[level][graph.cell_of((x + fx * 1.3 * s, z + fz * 1.3 * s))])
    add_end('bench', (x, z), (x + fx * 1.2 * side, z + fz * 1.2 * side), level=level)
def train_doors():
    """Places on the edge of a platform before the doors of a passenger train that stands there: (inside, outside)"""
    edges = unary_union([p[0].buffer(.02) for p in parts if p[3] == 'platform']); found = []
    for train in area.get('railway', {}).get('trains', []):
        for model, x, z, angle in train['cars']:
            for along in train_door_places.get(model, []):
                foot, near = np.array(shapely.shortest_line(Point(x + math.cos(angle) * along, z - math.sin(angle) * along), edges).coords); away = math.dist(foot, near)
                if not .5 < away < 3: continue
                inwards = (near - foot) / away; outside = near + inwards * 1.1; low, high = deck_height(*outside, {'platform'}), deck_height(*outside)
                if low is not None and high - low < .3: found.append((near + inwards * .05, outside))
    return found
if has_platforms:
    # people go to the trains as elsewhere to the metro
    for inside, outside in train_doors(): add_end('metro', [float(v) for v in inside], [float(v) for v in outside], level=1, name='train')
for e in osm:
    tags = e.get('tags', {})
    if tags.get('leisure') == 'playground':
        shape = Polygon([place(p) for p in e['geometry']]).buffer(0) if e['type'] == 'way' else Point(place(e)).buffer(4)
        if not bounds.contains(shape): continue
        x0, z0, x1, z1 = shape.bounds; (r0, c0), (r1, c1) = graph.cell_of((x0, z0)), graph.cell_of((x1, z1)); rr, cc = np.nonzero(fields[0][r0:r1 + 1, c0:c1 + 1] > 1.2)
        inside = [p for p in (graph.middle((r + r0, c + c0)) for r, c in zip(rr, cc)) if shape.contains(Point(p))]
        if inside: spot = min(inside, key=lambda p: shape.centroid.distance(Point(p))); add_end('playground', spot, spot)
keep_out = shapely.prepared.prep(unary_union([trams.buffer(.3), drive.buffer(.3), *[longer(c['line'], 2).buffer(2.6, cap_style='flat') for c in crossings]]))
def waiting_places(at, start):
    """In two rows beside the track or kerb, beginning near the stop: off the ways of cars, off crossings and with a straight way from the place where people arrive"""
    dx, dz = start[0] - at[0], start[1] - at[1]; n = max(math.hypot(dx, dz), .1); dx, dz = dx / n, dz / n; found = []
    for row in (0, .9, 1.8):
        for step in range(-9, 10):
            p = start[0] - dz * step * .8 + dx * row, start[1] + dx * step * .8 + dz * row
            if graph.room(p, 0) > .5 and graph.is_free([start, p], 0, .3) and not keep_out.contains(Point(p)): found.append((abs(step) + row, row, step, [round(p[0], 2), round(p[1], 2)]))
    return [p for *_, p in sorted(sorted(found)[:20], key=lambda f: f[1:3])]
def is_door_side(at, spot):
    """Doors are on the right, and tracks are drawn in the direction of the trams"""
    line = min((LineString(l) for l in tram_lines), key=lambda l: l.distance(Point(at))); along = line.project(Point(at))
    a, b = line.interpolate(max(along - 1, 0)), line.interpolate(along + 1)
    return (spot[1] - at[1]) * (b.x - a.x) - (spot[0] - at[0]) * (b.y - a.y) > 0
for (x, z), kind in stops.items():
    # some maps put the stop on the pavement, but people look at the kerb
    if kind == 'bus':
        kerb = shapely.shortest_line(streets, Point(x, z)).coords[0]
        if math.dist(kerb, (x, z)) < 12: x, z = kerb
    # the free ground beside the track or the kerb where people stand and wait
    spots = [graph.near_point((x, z), 9, least) for least in (.8,)] + [graph.near_point((x + dx, z + dz), 5, .8) for dx in (-6, 0, 6) for dz in (-6, 0, 6)]
    spots = [(p, waiting_places((x, z), p)) for p in spots if p and math.dist(p, (x, z)) < 10 and (kind == 'bus' or is_door_side((x, z), p))]
    if not spots: lost.append((kind, (round(x), round(z)))); continue
    free, waits = max(spots, key=lambda s: min(len(s[1]), 8) - math.dist(s[0], (x, z)) * .7)
    if not waits: lost.append((kind, 'no place to wait', (round(x), round(z)))); continue
    add_end(kind, free, free, at=[round(x, 2), round(z, 2)], waits=waits)
for k, (x, z) in enumerate(graph.nodes):
    # on a platform people come from its other end, but nobody ends on a bridge
    if graph.levels[k] and not own.get('hasFootwaysEverywhere') and (deck_height(x, z) or 0) - ground(x, z) > 3: continue
    if max(abs(x) - half_x, abs(z) - half_z) > -6 and graph.degree(k): ends.append(dict(kind='edge', node=k, inside=[round(x, 2), round(z, 2)], building=-1))
say('ends found'); main = graph.keep_reachable(ends)
say(len(ends), 'ends', {k: sum(e['kind'] == k for e in ends) for k in dict.fromkeys(e['kind'] for e in ends)}, 'without a way:', lost)

# ---------- written
def height_of(p, level):
    if level: h = deck_height(*p); return h if h is not None else ground(*p)
    return 0
kinds = ['footway', 'path', 'drive', 'steps', 'passage', 'crossing', 'link']
written, number = graph.export(kinds, height_of)
for e in ends: e['node'] = number[e['node']]
signals = [Point(s) for s in ways_of_cars['signals']]
network = dict(kinds=kinds, nodes=written['nodes'], edges=written['edges'], ends=[e for e in ends],
    crossings=[dict(kind=c['kind'], hasSignals=c['signals'], a=[round(v, 2) for v in c['line'].coords[0]], b=[round(v, 2) for v in c['line'].coords[-1]]) for c in crossings], parts=main)
(out / 'walk-network.json').write_text(json.dumps(network, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
say('written', (out / 'walk-network.json').stat().st_size // 1024, 'kB and', (out / 'walk-field.png').stat().st_size // 1024, 'kB')

if options.plan:
    zoom = 4; im = Image.new('RGB', (half_x * 2 * zoom, half_z * 2 * zoom), '#dfe6d4'); d = ImageDraw.Draw(im); q = lambda p: ((p[0] + half_x) * zoom, (p[1] + half_z) * zoom)
    def fill(shape, colour):
        for p in shapely.get_parts(shape):
            if p.geom_type != 'Polygon': continue
            d.polygon([q(v) for v in p.exterior.coords], fill=colour)
            for h in p.interiors: d.polygon([q(v) for v in h.coords], fill='#dfe6d4')
    fill(drive, '#c9c9c9'); fill(streets, '#8f8f98'); fill(wide_tracks, '#c8b8d0'); fill(tracks, '#a08fa8'); fill(opening, '#f4e06a')
    for h in hard: fill(h, '#5a4a42')
    for s in parked: fill(s, '#2b2b3a')
    fill(deck_walk, '#e8c8a0')
    colours = dict(footway='#0a58c8', path='#0a9a9a', drive='#7a8a18', steps='#c02080', passage='#a000ff', crossing='#e00000', link='#ff8000')
    for e in written['edges']: d.line([q(p[:2]) for p in e['points']], fill=colours[kinds[e['kind']]], width=3)
    for e in ends:
        x, z = q(e['inside']); r = 6; d.ellipse([x - r, z - r, x + r, z + r], fill=dict(home='#00c040', door='#00c040', shop='#ff40c0', metro='#ff0000', tram='#ffffff', bus='#ffffff', bench='#ffff00', playground='#00ffff', edge='#000000')[e['kind']])
    im.save(options.plan)
