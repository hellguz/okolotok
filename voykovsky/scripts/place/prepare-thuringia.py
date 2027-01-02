"""Weimar's survey data (Freistaat Thueringen, CC BY 4.0) to what the bake reads: python scripts/place/prepare-thuringia.py <place> <folder with dgm-*, dom-*, lod2-*, dop-*>
data/raw/terrain.tif (ground, 1 m), data/raw/canopy.tif (surface minus ground beside houses), data/reference/houses-measured.json (eaves, ridge, slope, floors, roof kind and roof colour per OpenStreetMap house)"""
import argparse, json, math, re
from collections import defaultdict
from pathlib import Path
import numpy as np, rasterio, shapely
from rasterio.features import rasterize
from rasterio.merge import merge
from rasterio.warp import transform
from rasterio.windows import from_bounds
from scipy.ndimage import distance_transform_edt, grey_opening
from shapely.geometry import MultiPoint, Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
from osm_map import read_osm
from place_settings import Place, r2

survey = 'EPSG:25832'
roof_kinds = {'1000': 'flat', '2100': 'skillion', '3100': 'gabled', '3200': 'hipped', '3300': 'half-hipped', '3400': 'mansard', '3500': 'pyramidal'}

def main():
    parser = argparse.ArgumentParser(); parser.add_argument('place'); parser.add_argument('survey'); parser.add_argument('--margin', type=float, default=300)
    args = parser.parse_args(); place, folder = Place(args.place), Path(args.survey)
    limits = bounds_of(place, args.margin)
    ground, known, t = merged_tiles(folder.glob('dgm-*/*.tif'), limits); surface, _, _ = merged_tiles(folder.glob('dom-*/*.tif'), limits)
    save(place.raw / 'terrain.tif', ground, t)
    solids = [s for path in sorted(folder.glob('lod2-*/*.gml')) for s in read_solids(path, limits)]
    houses = rasterize([(s['outline'].buffer(1.2), 1) for s in solids], ground.shape, transform=t).astype(bool)
    # thin wires and lone cells go, crowns stay
    crowns = grey_opening(np.where(houses | ~known, 0, (surface - ground).clip(0, 45)), 2)
    save(place.raw / 'canopy.tif', crowns, t)
    found = measure(place, solids, folder)
    about = 'Measured from LoD2 house models and orthophotos of Freistaat Thueringen (CC BY 4.0). eaves, ridge: metres above sea level; pitch in degrees; roof: colour of the sunny side in the photo'
    (place.reference / 'houses-measured.json').write_text(json.dumps(dict(about=about, buildings=found), separators=(',', ':')).replace('},', '},\n'), 'utf8')
    print(len(solids), 'house models,', len(found), 'houses measured; crowns over 3 m on', int((crowns > 3).sum()), 'm²')

def bounds_of(place, margin):
    x, z = place.half_x + margin, place.half_z + margin
    e, n = transform('EPSG:4326', survey, *place.to_earth(np.array([-x, x, x, -x]), np.array([-z, -z, z, z])))
    return math.floor(min(e)), math.floor(min(n)), math.ceil(max(e)), math.ceil(max(n))

def merged_tiles(paths, limits):
    tiles = [rasterio.open(p) for p in sorted(paths)]
    if not tiles: raise FileNotFoundError('tiles of the survey are missing')
    data, t = merge(tiles, bounds=limits)
    for tile in tiles: tile.close()
    data = data[0].astype('float32'); known = data > -100
    if not known.all(): print(f'WARNING: {(~known).mean():.0%} of the survey raster is empty'); data = data[tuple(distance_transform_edt(~known, return_distances=False, return_indices=True))]
    return data, known, t

def save(path, data, t):
    path.parent.mkdir(parents=True, exist_ok=True)
    with rasterio.open(path, 'w', driver='GTiff', width=data.shape[1], height=data.shape[0], count=1, dtype='float32', crs=survey, transform=t, compress='deflate') as f: f.write(data.astype('float32'), 1)

def read_solids(path, limits):
    """One entry per building or part with a roof of its own; the file is large and even, so it is read as text"""
    text = path.read_text('utf8'); x0, y0, x1, y1 = limits; found = []
    for body in re.findall(r'<bldg:Building(?:Part)? gml:id.*?(?=<bldg:BuildingPart gml:id|</bldg:Building(?:Part)?>)', text, re.S):
        surfaces = {kind: [points_of(p) for p in re.findall(r'<gml:exterior>\s*<gml:LinearRing.*?<gml:posList[^>]*>([^<]+)<', part, re.S)] for kind in ('Roof', 'Ground') for part in [''.join(re.findall(rf'<bldg:{kind}Surface.*?</bldg:{kind}Surface>', body, re.S))]}
        if not surfaces['Roof'] or not surfaces['Ground']: continue
        e, n = surfaces['Ground'][0][0][:2]
        if not (x0 < e < x1 and y0 < n < y1): continue
        outline = unary_union([Polygon([q[:2] for q in p]).buffer(0) for p in surfaces['Ground'] if len(p) > 3])
        kind, storeys = re.search(r'roofType>(\d+)', body), re.search(r'storeysAboveGround>(\d+)', body)
        found.append(dict(outline=outline, roofs=surfaces['Roof'], base=min(q[2] for p in surfaces['Ground'] for q in p), kind=roof_kinds.get(kind and kind[1]), storeys=int(storeys[1]) if storeys else None))
    return found

def points_of(text):
    v = [float(n) for n in text.split()]
    return [tuple(v[i:i + 3]) for i in range(0, len(v), 3)]

def measure(place, solids, folder):
    photos = [rasterio.open(p) for p in sorted(folder.glob('dop-*/*.tif'))]
    tree, found = STRtree([s['outline'] for s in solids]), {}
    for i, shape, tags in read_osm(place).areas:
        if not ('building' in tags or 'building:part' in tags) or not shape.intersects(place.world.buffer(300)): continue
        mine = shapely.transform(shape, lambda c: np.column_stack(transform('EPSG:4326', survey, *place.to_earth(c[:, 0], c[:, 1]))))
        parts = sorted(((solids[k]['outline'].intersection(mine).area, k) for k in tree.query(mine)), reverse=True)
        parts = [(a, solids[k]) for a, k in parts if a > .08 * mine.area]
        if sum(a for a, _ in parts) < .4 * mine.area: continue
        found[str(i)] = describe(parts, mine, photos)
    for p in photos: p.close()
    return found

def describe(parts, mine, photos):
    """The largest solid under the house rules; its slopes are weighed by their area"""
    area, main = parts[0]
    faces = [(Polygon([q[:2] for q in r]).area, slope_of(r), r) for r in main['roofs']]
    steep = [(a, s) for a, s, _ in faces if s > 8]
    zs = [q[2] for r in main['roofs'] for q in r]
    isFlat = not steep or sum(a for a, _ in steep) < .35 * sum(a for a, _, _ in faces)
    eaves = float(np.average([q for q in [np.mean([q[2] for q in r]) for r in main['roofs']]], weights=[max(a, .01) for a, _, _ in faces])) if isFlat else min(zs)
    seen = dict(eaves=r2(eaves), ridge=r2(max(zs)), base=r2(main['base']), shape='flat' if isFlat else main['kind'] if main['kind'] != 'flat' else None)
    if not isFlat: seen['pitch'] = round(sum(a * s for a, s in steep) / sum(a for a, _ in steep), 1)
    if main['storeys']: seen['storeys'] = main['storeys']
    colour = roof_colour(mine.buffer(-.8), photos)
    if colour: seen['roof'] = colour
    return {k: v for k, v in seen.items() if v is not None}

def slope_of(ring):
    p = np.array(ring); q = np.roll(p, -1, 0)
    normal = np.array([((p[:, 1] - q[:, 1]) * (p[:, 2] + q[:, 2])).sum(), ((p[:, 2] - q[:, 2]) * (p[:, 0] + q[:, 0])).sum(), ((p[:, 0] - q[:, 0]) * (p[:, 1] + q[:, 1])).sum()])
    return math.degrees(math.atan2(math.hypot(normal[0], normal[1]), abs(normal[2]) or 1e-9))

def roof_colour(shape, photos):
    """Median of the brighter half, so without the shaded side"""
    if shape.is_empty: return None
    spots = []
    for photo in photos:
        x0, y0, x1, y1 = shape.bounds; b = photo.bounds
        x0, y0, x1, y1 = max(x0, b.left), max(y0, b.bottom), min(x1, b.right), min(y1, b.top)
        if x1 - x0 < .5 or y1 - y0 < .5: continue
        window = from_bounds(x0, y0, x1, y1, photo.transform).round_offsets().round_lengths()
        data = photo.read([1, 2, 3], window=window)
        inside = rasterize([shape], data.shape[1:], transform=photo.window_transform(window)).astype(bool)
        spots.append(data[:, inside])
    spots = np.concatenate(spots, 1) if spots else np.zeros((3, 0))
    if spots.shape[1] < 20: return None
    light = spots.mean(0); r, g, b = (int(v) for v in np.median(spots[:, light >= np.median(light)], 1))
    return f'#{r:02x}{g:02x}{b:02x}'

main()
