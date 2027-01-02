"""Trees [kind, x, z, height, crown radius, 1 when guessed]: mapped ones, crowns of the canopy raster when there is one, else guessed gardens and woods"""
import math
from random import Random
import numpy as np, rasterio, shapely
from rasterio.warp import transform
from scipy.ndimage import gaussian_filter, maximum_filter
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from place_settings import number, r2

kind_of_genus = {'tilia': 'linden', 'acer': 'maple', 'betula': 'birch', 'fraxinus': 'ash', 'populus': 'poplar', 'picea': 'spruce', 'pinus': 'pine', 'aesculus': 'chestnut', 'larix': 'larch', 'prunus': 'bird-cherry', 'robinia': 'ash', 'platanus': 'maple', 'quercus': 'maple', 'gleditsia': 'ash', 'sorbus': 'bird-cherry', 'malus': 'bird-cherry', 'corylus': 'linden', 'carpinus': 'linden', 'fagus': 'linden', 'taxus': 'spruce', 'abies': 'spruce'}
# usual height range and crown radius as a share of the height
sizes = {'birch': (9, 17, .24), 'linden': (9, 17, .3), 'maple': (8, 15, .33), 'ash': (8, 16, .3), 'boxelder': (5, 10, .42), 'poplar': (13, 22, .18), 'spruce': (7, 16, .2), 'pine': (11, 18, .2), 'forest-pine': (9, 17, .21), 'chestnut': (8, 15, .34), 'larch': (10, 17, .2), 'bird-cherry': (3.5, 7, .4), 'apple': (3, 5, .48), 'street-cherry': (5.5, 7.5, .29), 'lombardy-poplar': (20, 30, .12), 'shrub': (1.2, 2.4, .6)}

class Planting:
    def __init__(self, place, blocked):
        self.place, self.blocked = place, blocked
        self.trees, self.cells = [], {}
        shapely.prepare(blocked)

    def is_free(self, x, z, radius, share=.55):
        if self.blocked.contains(Point(x, z)) or not self.place.world.contains(Point(x, z)): return False
        i, j = int(x // 12), int(z // 12)
        return all(math.hypot(a - x, b - z) > max(share * (radius + r), 1.6) for di in (-1, 0, 1) for dj in (-1, 0, 1) for a, b, r in self.cells.get((i + di, j + dj), []))

    def add(self, kind, x, z, height, radius, guessed):
        self.trees.append([kind, r2(x), r2(z), r2(height), r2(radius), int(guessed)])
        self.cells.setdefault((int(x // 12), int(z // 12)), []).append((x, z, radius))

    def near(self, x, z, height, radius, kind, guessed, reach):
        """Moves a trunk to the nearest open ground"""
        for r in np.arange(0, reach + .1, .5):
            for a in range(max(int(r * 8), 1)):
                turn = a / max(int(r * 8), 1) * math.tau; u, w = x + math.cos(turn) * r, z + math.sin(turn) * r
                if self.is_free(u, w, radius): self.add(kind, u, w, height, radius, guessed); return True
        return False

def plant(place, osm, blocked, built, hard):
    p, own, canopy = Planting(place, blocked), place.corrections('added-objects', {}), Canopy(place) if (place.raw / 'canopy.tif').exists() else None
    if canopy is None: print(f'WARNING: {place.raw / "canopy.tif"} is missing, heights and unmapped trees are guesses')
    dropped = 0
    mapped = [(p2.x, p2.y, t, 1.5) for _, p2, t in osm.nodes if t.get('natural') == 'tree' and place.world.contains(p2)]
    for _, points, t in osm.ways:
        if t.get('natural') != 'tree_row' or not LineString(points).intersects(place.world): continue
        line = LineString(points); count = max(round(line.length / 7), 1)
        mapped += [(q.x, q.y, t, 1) for k in range(count) if place.world.contains(q := line.interpolate((k + .5) * line.length / count))]
    mapped += [(t['x'], t['z'], {'kind': t.get('kind'), 'height': t.get('height'), 'radius': t.get('radius')}, 0) for t in own.get('trees', [])]
    for x, z, t, reach in mapped:
        kind, height, radius, guessed = measured(place, x, z, t, canopy)
        if p.near(x, z, height, radius, kind, guessed, reach): continue
        # a mapped tree stands where it is mapped, also when a neighbour is close
        if built.contains(Point(x, z)): dropped += 1
        else: p.add(kind, x, z, height, radius, guessed)
    counts = dict(mapped=len(p.trees), dropped=dropped)
    # places whose crowns were all read off photos have them in added-objects.json
    if canopy and not place.rules.get('ownTreesOnly'): from_canopy(place, p, canopy)
    if canopy and place.rules.get('streetTrees') == 'mapped':
        paved = streets(place); p.trees[counts['mapped']:] = [t for t in p.trees[counts['mapped']:] if not paved.contains(Point(t[1:3]))]
    if canopy and not place.rules.get('ownTreesOnly'): counts['from canopy'] = len(p.trees) - counts['mapped']
    unknown = place.world.difference(canopy.reach()) if canopy else place.world
    if unknown.area > 100:
        if canopy: print(f'WARNING: canopy.tif leaves {unknown.area / place.world.area:.0%} of the area open, trees there are guesses')
        guess(place, osm, p, hard, unknown)
    counts['others'] = len(p.trees) - counts['mapped']
    gone = [g for g in own.get('remove', []) if g['what'] == 'tree']
    trees = [t for t in p.trees if not any(math.dist(t[1:3], (g['x'], g['z'])) < g.get('radius', 1.5) for g in gone)]
    print('trees', counts)
    return trees

def draw(place, rng):
    kinds = place.rules['guessedTrees']['kinds']
    return rng.choices(list(kinds), list(kinds.values()))[0]

def draw_for(place, rng, height):
    """A kind that reaches this height: a crown of 12 m is no bird-cherry"""
    kinds = place.rules['guessedTrees']['kinds']
    tallest = max(sizes[kind][1] for kind in kinds)
    return next(kind for kind in iter(lambda: draw(place, rng), None) if sizes[kind][1] * 1.3 >= min(height, tallest))

def of_kind(kind, rng):
    low, high, share = sizes.get(kind, sizes['linden'])
    height = rng.uniform(low, high)
    return height, height * share * rng.uniform(.85, 1.15)

def measured(place, x, z, t, canopy):
    rng = Random(f'{x:.1f} {z:.1f}')
    genus = (t.get('genus') or t.get('species') or t.get('taxon') or '').split(' ')[0].lower()
    kind = t.get('kind') or ('boxelder' if 'negundo' in t.get('species', '') else kind_of_genus.get(genus)) or ('spruce' if t.get('leaf_type') == 'needleleaved' else draw(place, rng))
    height, radius = of_kind(kind, rng); given = number(t.get('height')); crown = number(t.get('diameter_crown'))
    seen = canopy.top(x, z) if canopy else 0
    final = given or (seen if seen > 3 else height)
    radius = number(t.get('radius')) or (crown / 2 if crown else radius * final / height)
    return kind, final, max(radius, .6), not given and not seen

class Canopy:
    """data/raw/canopy.tif: crown heights in metres, 1 m cells or finer"""
    def __init__(self, place):
        self.place = place
        with rasterio.open(place.raw / 'canopy.tif') as d: self.heights, self.t, self.crs = d.read(1).astype(float), d.transform, d.crs
        self.heights[~np.isfinite(self.heights) | (self.heights > 60) | (self.heights < 0)] = 0

    def reach(self):
        """The part of the world the raster knows"""
        rows, columns = self.heights.shape
        e, n = zip(self.t * (0, 0), self.t * (columns, rows))
        (x0, x1), (z0, z1) = (self.place.to_local(*(np.array(v) for v in transform(self.crs, 'EPSG:4326', e, n))))
        return shapely.box(min(x0, x1) + 1, min(z0, z1) + 1, max(x0, x1) - 1, max(z0, z1) - 1)

    def sample(self, x, z):
        longitude, latitude = self.place.to_earth(np.asarray(x, float), np.asarray(z, float))
        gx, gz = (np.array(v) for v in transform('EPSG:4326', self.crs, longitude.ravel(), latitude.ravel()))
        i, j = ((gx - self.t.c) / self.t.a).astype(int), ((gz - self.t.f) / self.t.e).astype(int)
        isIn = (i >= 0) & (j >= 0) & (i < self.heights.shape[1]) & (j < self.heights.shape[0])
        return np.where(isIn, self.heights[j.clip(0, self.heights.shape[0] - 1), i.clip(0, self.heights.shape[1] - 1)], 0).reshape(np.shape(x))

    def top(self, x, z):
        a, b = np.meshgrid(np.arange(-2, 2.1), np.arange(-2, 2.1))
        return float(self.sample(x + a, z + b).max())

def from_canopy(place, p, canopy):
    fill = place.rules.get('canopyFill'); drives = driveways(place) if fill else None
    x, z = np.meshgrid(np.arange(-place.half_x, place.half_x), np.arange(-place.half_z, place.half_z))
    heights = gaussian_filter(canopy.sample(x + .5, z + .5), .8)
    peak = (heights >= 3) & (heights == maximum_filter(heights, 5))
    for j, i in sorted(zip(*np.nonzero(peak)), key=lambda c: (-heights[c], c)):
        a, b, height = float(x[j, i] + .5), float(z[j, i] + .5), float(heights[j, i]); rng = Random(f'{a} {b}')
        if fill and drives.contains(Point(a, b)): continue
        kind = draw_for(place, rng, height); share = sizes[kind][2]
        p.near(a, b, height, max(min(height * share * (1.25 if fill else 1), 6), 1), kind, True, 4)
    if fill: fill_canopy(place, p, x + .5, z + .5, heights, fill)

def fill_canopy(place, p, x, z, heights, rules):
    """Roadside thicket grows as one wall: trees and bushes wherever the raster shows leaves and no crown stands yet, highest first"""
    lowest, clear = rules.get('lowest', 2.5), clear_of(place, rules)
    open_ground = np.ones(heights.shape, bool)
    for _, a, b, _, r, _ in p.trees: open_ground &= np.hypot(x - a, z - b) > r * .8
    for j, i in sorted(zip(*np.nonzero(open_ground & (heights >= lowest))), key=lambda c: (-heights[c], c)):
        if not open_ground[j, i]: continue
        a, b, height = float(x[j, i]), float(z[j, i]), float(heights[j, i]); rng = Random(f'fill {a} {b}')
        if clear.contains(Point(a, b)): continue
        kind = draw_for(place, rng, height); height = max(height * rng.uniform(1.05, 1.3), 2.4) if kind == 'shrub' else max(height * rng.uniform(1.05, 1.3), 3.5)
        radius = min(max(height * sizes[kind][2] * 1.25, 1.4), 5)
        if p.near(a, b, height, radius, kind, True, 1): a, b = p.trees[-1][1:3]
        open_ground &= np.hypot(x - a, z - b) > radius * .8

def driveways(place):
    """Ground before gates, with room for the trunks beside it"""
    return unary_union([Polygon(a['points']).buffer(2.5) for a in place.corrections('added-areas', {}).get('areas', []) if a.get('name', '').startswith('driveway')])

def clear_of(place, rules):
    return unary_union([driveways(place), *[shapely.box(*box) for box in rules.get('clear', [])]])

def guess(place, osm, p, hard, where):
    rules, rng = place.rules['guessedTrees'], Random(7)
    woods = unary_union([g for _, g, t in osm.areas if t.get('natural') == 'wood' or t.get('landuse') == 'forest'] or [Polygon()]).intersection(where)
    scrub = unary_union([g for _, g, t in osm.areas if t.get('natural') == 'scrub'] or [Polygon()]).intersection(where)
    open_ground = [g for _, g, t in osm.areas if t.get('leisure') in ('pitch', 'playground') or t.get('natural') == 'water' or t.get('landuse') in ('railway', 'construction')]
    gardens = where.difference(unary_union([woods, scrub, hard.buffer(.8), *open_ground]))
    for shape, share, near in ((woods, rules['woods'], .42), (gardens, rules['gardens'], .6)):
        for _ in range(int(shape.area * share)):
            spot = inside(shape, rng)
            if not spot: continue
            kind = draw(place, rng); height, radius = of_kind(kind, rng)
            if p.is_free(*spot, radius, near): p.add(kind, *spot, height, radius, True)
    for shape, share in ((scrub, .06), (gardens, rules['gardens'] * .35), (woods, .012)):
        for _ in range(int(shape.area * share)):
            spot = inside(shape, rng); height, radius = of_kind('shrub', rng)
            if spot and p.is_free(*spot, radius, .8): p.add('shrub', *spot, height, radius, True)

def inside(shape, rng):
    if shape.is_empty: return None
    x0, z0, x1, z1 = shape.bounds; shapely.prepare(shape)
    return next(((x, z) for _ in range(40) if shape.contains(Point(x := rng.uniform(x0, x1), z := rng.uniform(z0, z1)))), None)


def streets(place):
    """Roads and pavings of added-areas.json: in an old town a raster crown there is the edge of a house"""
    return unary_union([Polygon(a['points']).buffer(.5) for a in place.corrections('added-areas', {}).get('areas', []) if a['kind'] in ('drive', 'paving')])
