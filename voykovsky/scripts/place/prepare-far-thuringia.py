"""Survey data of Thueringen (CC BY 4.0) far beyond the edge, once per place: python scripts/place/prepare-far-thuringia.py <place> <folder with dgm-*, dom-*, lod2-*, dop-*>
data/reference/far-houses.json (real roofs of the LoD2 models, as area.beyond.blocks wants them) and data/reference/canopy-wide.tif (surface minus ground beside houses, 2 m)"""
import argparse, json, math, re
from pathlib import Path
import numpy as np, rasterio, shapely
from rasterio.features import rasterize
from rasterio.merge import merge
from rasterio.warp import transform
from rasterio.windows import from_bounds
from scipy.ndimage import grey_opening
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from far_houses import far_house, look_of, pick, solid, tidy
from far_surroundings import far_rules, smallest
from measured import add_roof_colour
from place_settings import Place, polygons_of

survey = 'EPSG:25832'
roof_kinds = {'1000': 'flat', '2100': 'skillion', '3100': 'gabled', '3200': 'hipped', '3300': 'half-hipped', '3400': 'mansard', '3500': 'pyramidal'}

def main():
    parser = argparse.ArgumentParser(); parser.add_argument('place'); parser.add_argument('survey')
    args = parser.parse_args(); place, folder = Place(args.place), Path(args.survey); rules = far_rules(place)
    texts = [p.read_text('utf8') for p in sorted(folder.glob('lod2-*/*.gml'))]
    houses = [h for text in texts for h in read_solids(place, text)]
    print(len(houses), 'solids'); write_canopy(place, folder, houses)
    photos = [rasterio.open(p) for p in sorted(folder.glob('dop-*/*.tif'))]
    reach = reach_of(place, houses, rules['reach']); zone = shapely.box(*reach); world, found = place.world, []
    for h in houses:
        shape = h['outline']; gap = shape.distance(world)
        # the bake cuts those at the edge from the map itself
        if gap == 0 or not zone.contains(shape) or shape.area < smallest(rules, gap): continue
        found.append(simple(h, rules, photos, place) if gap > rules['plainFrom'] else exact(h, rules, photos, place))
    for p in photos: p.close()
    about = 'LoD2 house models of Freistaat Thueringen (CC BY 4.0) beyond the edge: eaves height, outline, roof corners [x, z, height above the eaves], faces of the roof and the gables. Roof colours: the closest of the list by the orthophoto where it reaches, walls are guesses'
    (place.reference / 'far-houses.json').write_text(json.dumps(dict(about=about, reach=reach, buildings=found), separators=(',', ':')).replace('},{', '},\n{'), 'utf8')
    print(len(found), 'houses to', reach)

def reach_of(place, houses, most):
    """The box in which the models lie close to each other, not beyond the reach of the rules"""
    b = np.array([h['outline'].bounds for h in houses])
    return [round(float(v)) for v in (max(np.quantile(b[:, 0], .005), -most), max(np.quantile(b[:, 1], .005), -most), min(np.quantile(b[:, 2], .995), most), min(np.quantile(b[:, 3], .995), most))]

def read_solids(place, text):
    """One entry per building or part with a roof of its own, in local metres; the file is large and even, so it is read as text"""
    found = []
    for body in re.findall(r'<bldg:Building(?:Part)? gml:id.*?(?=<bldg:BuildingPart gml:id|</bldg:Building(?:Part)?>)', text, re.S):
        surfaces = {kind: rings_of(''.join(re.findall(rf'<bldg:{kind}Surface.*?</bldg:{kind}Surface>', body, re.S))) for kind in ('Roof', 'Ground', 'Wall')}
        if not surfaces['Roof'] or not surfaces['Ground']: continue
        flat = [q for rings in surfaces.values() for r in rings for q in r]
        e, n, h = (np.array(v) for v in zip(*flat)); x, z = place.to_local(*(np.array(v) for v in transform(survey, 'EPSG:4326', e, n))); spots = iter(zip(x, h, z))
        local = {kind: [[next(spots) for _ in r] for r in rings] for kind, rings in surfaces.items()}
        outline = unary_union([Polygon([(a, c) for a, _, c in r]).buffer(0) for r in local['Ground'] if len(r) > 3])
        outline = max(polygons_of(outline, 1), key=lambda g: g.area, default=None)
        if outline is None: continue
        kind, storeys = re.search(r'roofType>(\d+)', body), re.search(r'storeysAboveGround>(\d+)', body)
        found.append(dict(outline=outline, roofs=local['Roof'], walls=local['Wall'], base=min(q[1] for r in local['Ground'] for q in r), kind=roof_kinds.get(kind and kind[1]), storeys=int(storeys[1]) if storeys else None))
    return found

def rings_of(part):
    rings = []
    for text in re.findall(r'<gml:exterior>\s*<gml:LinearRing.*?<gml:posList[^>]*>([^<]+)<', part, re.S):
        v = [float(n) for n in text.split()]; rings.append([tuple(v[i:i + 3]) for i in range(0, len(v) - 3, 3)])
    return rings

def describe(h, rules, photos, place):
    """Tags as the map would have them"""
    zs = [q[1] for r in h['roofs'] for q in r]; low, high = min(zs), max(zs)
    slopes = [(Polygon([(a, c) for a, _, c in r]).area, newell(r)) for r in h['roofs'] if len(r) > 2]
    steep = [(a, math.degrees(math.acos(min(abs(n[1]), 1)))) for a, n in slopes if a > .1 and abs(n[1]) < .985]
    isFlat = not steep or sum(a for a, _ in steep) < .3 * sum(a for a, _ in slopes)
    eaves = float(np.average([np.mean([q[1] for q in r]) for r in h['roofs']], weights=[max(a, .01) for a, _ in slopes])) if isFlat else low
    height = eaves - h['base']; tall = height > 3.8 or h['outline'].area > 60
    storeys = max(round(height / 3.3), 1)
    kind = 'garage' if not tall else 'industrial' if h['outline'].area > 1100 and height < 11 else 'apartments' if height > 11 else 'house'
    tags = {'building': kind, 'building:levels': str(storeys), 'roof:shape': 'flat' if isFlat else h['kind'] if h['kind'] not in (None, 'flat') else 'gabled'}
    colour = photo_colour(h['outline'].buffer(-.8), photos, place)
    if colour: add_roof_colour(tags, colour, place.rules.get('measured', {}))
    seen = dict(eaves=eaves, base=h['base'], ridge=high, storeys=storeys, shape=tags['roof:shape'])
    if not isFlat: seen['pitch'] = sum(a * s for a, s in steep) / sum(a for a, _ in steep)
    return tags, seen

def simple(h, rules, photos, place):
    tags, seen = describe(h, rules, photos, place)
    if tags['roof:shape'] == 'mansard': seen['pitch'] = 64
    return far_house(h['outline'], tags, seen, rules, 1)

def exact(h, rules, photos, place):
    tags, seen = describe(h, rules, photos, place); drawn = far_house(h['outline'], tags, seen, rules, 0)
    if tags['roof:shape'] == 'flat': return drawn
    eaves = seen['eaves']; roof = [t for r in h['roofs'] for t in triangles(r)]
    raised = [[(x, max(y, eaves), z) for x, y, z in r] for r in h['walls'] if max(q[1] for q in r) > eaves + .15]
    lift = lambda t: [(x, y - eaves, z) for x, y, z in t]
    outline = orient(Polygon(h['outline'].exterior), 1).simplify(.02)
    return solid(outline, eaves - h['base'], [lift(t) for t in roof], [lift(t) for r in raised for t in triangles(r)], drawn['levels'], drawn['wall'], drawn['cover'])

def newell(ring):
    p = np.array(ring); q = np.roll(p, -1, 0)
    n = np.array([((p[:, 1] - q[:, 1]) * (p[:, 2] + q[:, 2])).sum(), ((p[:, 2] - q[:, 2]) * (p[:, 0] + q[:, 0])).sum(), ((p[:, 0] - q[:, 0]) * (p[:, 1] + q[:, 1])).sum()])
    return n / (np.linalg.norm(n) or 1)

def triangles(ring):
    """Triangles of a flat ring in space with its own direction, cut in the plane that shows it largest"""
    n = newell(ring); drop = int(np.argmax(np.abs(n)))
    if abs(n[drop]) < 1e-6: return []
    keep = [k for k in range(3) if k != drop]; corners = {}
    for q in ring: corners.setdefault((round(q[keep[0]], 4), round(q[keep[1]], 4)), q)
    if len(corners) < 3: return []
    shape = Polygon([(round(q[keep[0]], 4), round(q[keep[1]], 4)) for q in ring])
    if shape.area < .05 or not shape.is_valid: return []
    found = []
    for tri in shapely.constrained_delaunay_triangles(shape).geoms:
        t = [corners.get((round(a, 4), round(b, 4))) for a, b in list(tri.exterior.coords)[:3]]
        if None in t: continue
        if np.dot(np.cross(np.subtract(t[1], t[0]), np.subtract(t[2], t[0])), n) < 0: t.reverse()
        found.append(t)
    return found

def photo_colour(shape, photos, place):
    """Median of the brighter half, so without the shaded side; it only picks one of the listed roof colours"""
    if shape.is_empty: return None
    x0, z0, x1, z1 = shape.bounds; spots = []
    mine = shapely.transform(shape, lambda c: np.column_stack(transform('EPSG:4326', survey, *place.to_earth(c[:, 0], c[:, 1])))); x0, y0, x1, y1 = mine.bounds
    for photo in photos:
        b = photo.bounds; e0, n0, e1, n1 = max(x0, b.left), max(y0, b.bottom), min(x1, b.right), min(y1, b.top)
        if e1 - e0 < .5 or n1 - n0 < .5: continue
        window = from_bounds(e0, n0, e1, n1, photo.transform).round_offsets().round_lengths(); data = photo.read([1, 2, 3], window=window)
        isInside = rasterize([mine], data.shape[1:], transform=photo.window_transform(window)).astype(bool); spots.append(data[:, isInside])
    spots = np.concatenate(spots, 1) if spots else np.zeros((3, 0))
    if spots.shape[1] < 20: return None
    light = spots.mean(0); r, g, b = (int(v) for v in np.median(spots[:, light >= np.median(light)], 1))
    return f'#{r:02x}{g:02x}{b:02x}'

def write_canopy(place, folder, houses):
    ground, surface = (merged_tiles(folder.glob(f'{kind}-*/*.tif')) for kind in ('dgm', 'dom')); (ground, t), (surface, _) = ground, surface
    outlines = [shapely.transform(h['outline'], lambda c: np.column_stack(transform('EPSG:4326', survey, *place.to_earth(c[:, 0], c[:, 1])))).buffer(1.2) for h in houses]
    isHouse = rasterize(outlines, ground.shape, transform=t).astype(bool); isKnown = (ground > -100) & (surface > -100)
    crowns = grey_opening(np.where(isHouse | ~isKnown, 0, (surface - ground).clip(0, 45)), 2)
    rows, columns = (v // 2 * 2 for v in crowns.shape); coarse = crowns[:rows, :columns].reshape(rows // 2, 2, columns // 2, 2).max((1, 3))
    with rasterio.open(place.reference / 'canopy-wide.tif', 'w', driver='GTiff', width=coarse.shape[1], height=coarse.shape[0], count=1, dtype='uint8', crs=survey, transform=t * t.scale(2), compress='deflate') as f: f.write(coarse.round().astype('uint8'), 1)

def merged_tiles(paths):
    tiles = [rasterio.open(p) for p in sorted(paths)]
    data, t = merge(tiles)
    for tile in tiles: tile.close()
    return data[0].astype('float32'), t

main()
