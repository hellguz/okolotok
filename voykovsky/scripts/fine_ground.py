"""Fine height grids where the 10 m terrain is too coarse: round kerbs and raised paving that photos show. Offsets are added to the terrain and fall to zero at the border"""
import json, math, os
import numpy as np
import shapely
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from shapely.geometry import LineString, Point, Polygon
from ground_marks import ground_shift

fine_step, cell = .5, 2.5   # cell is the grid of create-ground.ts, whose squares a patch replaces
margin = 6                  # metres over which a patch runs out into the terrain
fade = 1.3                  # metres in which an offset falls to a third beside the given heights
kerb_height = .13
under = .05                 # the ground stays this far below a pavement that is built from facade-details.json

def fine_grounds(buildings, reference, ground_at, half_x, half_z):
    """One grid for each pavement of facade-details.json and for each raised area of ground-marks.json; those that overlap share one"""
    shapes = [s for b in buildings for w in b.get('details', []) for i in w['items'] if i['kind'] == 'pavement' for s in [pavement_shape(b, w, i)]]
    shapes += raised_shapes(reference, ground_at)
    boxes = [snapped(s['area'].buffer(margin).bounds, half_x, half_z) for s in shapes]
    groups = []
    for shape, box in zip(shapes, boxes):
        found = [g for g in groups if g['box'].intersects(box)]
        merged = dict(shapes=[shape] + [s for g in found for s in g['shapes']], box=shapely.box(*shapely.union_all([box] + [g['box'] for g in found]).bounds))
        groups = [g for g in groups if g not in found] + [merged]
    return [solve(g['shapes'], g['box'].bounds, ground_at) for g in groups]

def pavement_shape(building, wall, item):
    ring = building['rings'][wall['ring']]['points']
    start, end = np.array(ring[wall['edge']]), np.array(ring[(wall['edge'] + 1) % len(ring)])
    along = (start - end) / np.linalg.norm(start - end); out = np.array([-along[1], along[0]])
    if Polygon(ring).contains(Point((start + end) / 2 + out * .2)): out = -out
    place = lambda spots: [(*(end + along * u + out * d), y) for u, y, d in spots]
    kerb, inner = place(item['path']), place(item['outline'])
    return dict(area=shapely.make_valid(Polygon([p[:2] for p in kerb + inner[::-1]])), kerb=kerb, inner=inner, drop=item.get('kerbHeight', kerb_height), under=under)

def raised_shapes(reference, ground_at):
    """Paving that lies higher than the road beside it: edge is its kerb and back the far side, both x, z and height"""
    with open(os.path.join(reference, 'ground-marks.json'), encoding='utf8') as f: listed = json.load(f).get('raised', [])
    shapes = []
    for r in listed:
        by = ground_shift(r, ground_at)
        kerb, inner = ([(x, z, y + by) for x, z, y in r[k]] for k in ('edge', 'back'))
        shapes.append(dict(area=shapely.make_valid(Polygon([p[:2] for p in kerb + inner[::-1]])), kerb=kerb, inner=inner, drop=r['drop'], under=0))
    return shapes

def snapped(bounds, half_x, half_z):
    low = lambda v, half: math.floor((v + half) / cell) * cell - half
    high = lambda v, half: math.ceil((v + half) / cell) * cell - half
    return shapely.box(low(bounds[0], half_x), low(bounds[1], half_z), high(bounds[2], half_x), high(bounds[3], half_z))

def solve(shapes, box, ground_at):
    """Smoothest offsets that meet the given heights, like a sheet of rubber"""
    x0, z0, x1, z1 = box
    columns, rows = round((x1 - x0) / fine_step) + 1, round((z1 - z0) / fine_step) + 1
    entries, values = [], []
    def add(terms, value, weight):
        for k, w in terms: entries.append((len(values), k, w * weight))
        values.append(value * weight)
    for r in range(rows):
        for c in range(columns):
            k = r * columns + c
            if r in (0, rows - 1) or c in (0, columns - 1): add([(k, 1)], 0, 1000)
            if c + 1 < columns: add([(k, 1), (k + 1, -1)], 0, 1)
            if r + 1 < rows: add([(k, 1), (k + columns, -1)], 0, 1)
            x, z = x0 + c * fine_step, z0 + r * fine_step
            target = height_near(shapes, x, z)
            if target is None: add([(k, 1)], 0, fine_step / fade)
            else: add([(k, 1)], target - ground_at(x, z), 12)
    r, c, v = np.array(entries).T
    A = coo_matrix((v, (r.astype(int), c.astype(int))), (len(values), rows * columns)).tocsc()
    offsets = spsolve(A.T @ A, A.T @ np.array(values))
    print('fine ground', columns, 'x', rows, 'at', (x0, z0), 'offsets', round(float(offsets.min()), 2), 'to', round(float(offsets.max()), 2))
    return dict(x=round(x0, 2), z=round(z0, 2), step=fine_step, columns=columns, rows=rows, heights=[round(float(o), 3) + 0 for o in offsets])

def height_near(shapes, x, z):
    p = Point(x, z)
    for s in shapes:
        if not s['area'].contains(p): continue
        line = LineString([q[:2] for q in s['kerb']])
        # the step up to the pavement lies out of sight behind the kerb stone
        return height_on(s['kerb'], line, p) - s['drop'] if s['under'] and line.distance(p) < fine_step * 1.5 else surface(s, p) - s['under']
    for s in shapes:
        line = LineString([q[:2] for q in s['kerb']])
        if line.distance(p) < fine_step * 1.6: return height_on(s['kerb'], line, p) - s['drop']
    return None

def surface(shape, p):
    kerb, inner = (LineString([q[:2] for q in shape[k]]) for k in ('kerb', 'inner'))
    a, b = kerb.distance(p), inner.distance(p)
    return (height_on(shape['kerb'], kerb, p) * b + height_on(shape['inner'], inner, p) * a) / max(a + b, .01)

def height_on(spots, line, p):
    reach = np.cumsum([0] + [math.dist(a[:2], b[:2]) for a, b in zip(spots, spots[1:])])
    return float(np.interp(line.project(p), reach, [q[2] for q in spots]))
