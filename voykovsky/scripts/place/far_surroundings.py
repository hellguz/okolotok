"""What stands beyond the edge, in more than plain blocks: houses with roofs, storeys and colours, roads and woods of a wider map, crowns of the canopy raster and the colours of fields, woods and yards. Returns area.beyond with the keys of surroundings.py and land"""
import json, math
from pathlib import Path
from random import Random
import numpy as np, rasterio, shapely
from rasterio.warp import transform
from scipy.ndimage import gaussian_filter, maximum_filter
from shapely.geometry import LineString, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from far_houses import far_house
from osm_map import OsmMap, closed, shape_of
from place_settings import lines_of, merged, number, polygons_of, r2, rounded
from road_net import foot_kinds

rules_file = Path(__file__).parent / 'rules/far.json'
no_houses = (None, 'roof', 'construction', 'no', 'ruins')

def read_far_surroundings(place, osm):
    """Data that is used when it is there: osm-wide.json (a wider extract), canopy-wide.tif (both in data/reference or data/raw) and data/reference/far-houses.json; prepare-far-thuringia.py writes the last two"""
    rules = far_rules(place); wide = with_wide_map(place, osm); reach = rules['reach']
    near = shapely.box(-reach, -reach, reach, reach).difference(place.world)
    roads = far_roads(place, wide, near)
    blocks = houses(place, wide, rules, near)
    land = grounds(place, wide, rules, near, blocks)
    trees = crowns(place, wide, rules, roads, blocks)
    own = place.corrections('far-buildings', {})
    blocks += [{k: b[k] for k in ('height', 'points', 'rows', 'glass') if k in b} for b in own.get('buildings', [])]
    print('beyond', dict(roads=len(roads), blocks=len(blocks), trees=len(trees), land=len(land), corners=sum(len(b['points']) * 4 + len(b.get('faces', b['points'])) for b in blocks)))
    return dict(roads=roads, blocks=blocks, trees=trees, land=land, **{k: rules[k] for k in ('closeTrees', 'lawnReach', 'crowns') if k in rules}, **({'builtRoads': own['builtRoads']} if 'builtRoads' in own else {}))

def found_file(place, name): return next((p for p in (place.reference / name, place.raw / name) if p.exists()), None)

def far_rules(place):
    kinds = json.loads(rules_file.read_text('utf8'))
    return merged(merged(kinds['common'], kinds.get(place.language, kinds['de'])), place.rules.get('far', {}))

def with_wide_map(place, osm):
    """Things of the wider extract that the map of the place lacks"""
    path = found_file(place, 'osm-wide.json')
    if path is None: return osm
    changes = place.corrections('osm-changes', {})
    known = {i for part in (osm.nodes, osm.ways, osm.areas) for i, *_ in part} | set(changes.get('remove', []))
    ways, areas = [], []
    for e in json.loads(path.read_text('utf8'))['elements']:
        tags = e.get('tags', {})
        if e['id'] in known or not tags: continue
        if e['type'] == 'relation' and tags.get('type') == 'multipolygon':
            shape = shape_of(e, place)
            if shape is not None: areas.append((e['id'], shape, tags))
        elif e['type'] == 'way':
            points = [place.to_local(p['lon'], p['lat']) for p in e.get('geometry', []) if p]
            if len(points) < 2: continue
            ways.append((e['id'], points, tags)); shape = closed(points)
            if shape is not None: areas.append((e['id'], shape, tags))
    return OsmMap(osm.nodes, osm.ways + ways, osm.areas + areas)

def far_roads(place, osm, near):
    widths, found = {**place.rules['pathWidths'], **place.rules['roadWidths']}, []
    for _, points, t in osm.ways:
        kind = t.get('highway')
        if kind not in widths or kind in foot_kinds and kind != 'pedestrian' or t.get('tunnel') or (number(t.get('layer'), 0) or 0) < 0: continue
        lanes = number(t.get('lanes')); width = r2(lanes * place.rules['laneWidth'] + .6 if lanes else widths[kind])
        for line in lines_of(LineString(points).intersection(near), 4):
            gap = line.distance(place.world)
            # ways in distant yards are thinner than a pixel
            if gap > 450 and width < 5: continue
            found.append(dict(width=width, points=rounded(shapely.segmentize(line, 12).coords if gap < 200 else line.simplify(1).coords)))
    return found

def houses(place, osm, rules, near):
    survey, measured = place.corrections('far-houses', {}), place.corrections('houses-measured', {}).get('buildings', {})
    known = survey.get('buildings', []); covered = shapely.box(*survey['reach']) if known else Polygon()
    found = list(known); shapely.prepare(covered)
    for i, shape, t in osm.areas:
        if t.get('building') in no_houses or not shape.intersects(near) or shape.intersection(place.world).area > .3 * shape.area or place.world.contains(shape.representative_point()): continue
        if covered.contains(shape) and not shape.intersects(place.world): continue
        gap = shape.distance(place.world)
        if shape.area < smallest(rules, gap): continue
        for g in polygons_of(shape.difference(place.world), 12): found.append(far_house(g, t, measured.get(str(i)), rules, int(gap > rules['plainFrom'])))
    return found

def smallest(rules, gap): return next(size for reach, size in rules['smallest'] if gap <= reach)

def grounds(place, osm, rules, near, blocks):
    """Colours of the ground, larger pieces first, so that the smaller ones lie on them"""
    kinds, found, rng = rules['land'], [], Random(3)
    for _, shape, t in osm.areas:
        kind = kind_of_land(t)
        if kind is None or not shape.intersects(near) or shape.area < 250: continue
        colour = kinds[kind][int(shape.area) % len(kinds[kind])]
        found += [(g.area, colour, g) for g in polygons_of(shape.intersection(near).simplify(2.5), 200)]
    around, least = rules['yards']['around'], rules['yards']['smallest']
    yards = unary_union([Polygon(b['points']).buffer(around, quad_segs=1) for b in blocks if Polygon(b['points']).is_valid] or [Polygon()]).buffer(-around * .45, quad_segs=1).difference(place.world)
    found += [(0, kinds['yard'][0], g) for g in polygons_of(yards.simplify(3), least)]
    for _, points, t in osm.ways:
        if t.get('railway') != 'rail' or not LineString(points).intersects(near): continue
        found += [(-1, kinds['track'][0], g) for g in polygons_of(LineString(points).intersection(near).buffer(3.2, cap_style='flat').simplify(.5), 60)]
    found.sort(key=lambda f: -f[0])
    return [dict(colour=colour, points=[[round(x), round(z)] for x, z in g.exterior.coords[:-1]]) for _, colour, g in found]

def kind_of_land(t):
    use, nature = t.get('landuse'), t.get('natural')
    if use == 'forest' or nature == 'wood': return 'wood'
    if nature == 'water': return 'water'
    if use in ('farmland', 'orchard', 'vineyard'): return 'field'
    if use in ('meadow', 'grass', 'recreation_ground', 'cemetery') or nature in ('grassland', 'scrub') or t.get('leisure') == 'park': return 'meadow'
    if use in ('allotments', 'farmyard'): return 'garden'
    if use in ('industrial', 'commercial', 'retail', 'garages', 'military', 'construction') or t.get('amenity') == 'parking': return 'hard'
    return None

def crowns(place, osm, rules, roads, blocks):
    """Trees [x, z, height, crown radius]: peaks of the canopy raster, then a jittered grid in the mapped woods, then loose ones; the further, the wider and fewer"""
    own, trees = rules['trees'], []
    rails = [LineString(p).buffer(4) for _, p, t in osm.ways if t.get('railway') == 'rail']
    clear = unary_union([LineString(r['points']).buffer(r['width'] / 2 + 2) for r in roads] + [Polygon(b['points']).buffer(1.5) for b in blocks] + rails); shapely.prepare(clear)
    woods = unary_union([g.buffer(0) for _, g, t in osm.areas if t.get('natural') == 'wood' or t.get('landuse') == 'forest'] or [Polygon()]); shapely.prepare(woods)
    open_land = unary_union([g.buffer(0) for _, g, t in osm.areas if kind_of_land(t) in ('field', 'water', 'hard')] or [Polygon()]); shapely.prepare(open_land)
    known, seen_reach = canopy_of(place), Polygon()
    if known: seen, seen_reach = known; shapely.prepare(seen_reach)
    mapped = shapely.box(*place.corrections('far-houses', {}).get('reach', [0, 0, 0, 0])).union(shapely.box(-place.half_x - 300, -place.half_z - 300, place.half_x + 300, place.half_z + 300))
    if found_file(place, 'osm-wide.json'): mapped = shapely.box(-3000, -3000, 3000, 3000)
    shapely.prepare(mapped); inner = 3
    for outer, step, share in own['bands']:
        rng = np.random.default_rng(int(outer))
        if known: trees += peaks(place, seen, seen_reach, clear, (inner, outer), step, own['lowest'])
        half_x, half_z = place.half_x + outer, place.half_z + outer
        gx, gz = np.meshgrid(np.arange(-half_x, half_x, step), np.arange(-half_z, half_z, step))
        x, z = (v.ravel() + rng.uniform(-.42, .42, v.size) * step for v in (gx, gz)); chance = rng.uniform(0, 1, x.size)
        gap = np.maximum(np.abs(x) - place.half_x, np.abs(z) - place.half_z); spots = shapely.points(x, z)
        isFree = (gap > inner) & (gap <= outer) & ~shapely.contains(clear, spots) & ~shapely.contains(seen_reach, spots)
        isWood = shapely.contains(woods, spots); isMapped = shapely.contains(mapped, spots); isOpen = shapely.contains(open_land, spots)
        # where no map reaches, groves are guessed in wide patches
        grove = (np.sin(x * .0052 + 1) + np.cos(z * .0061 - x * .0021) + .5 * np.sin((x + z) * .013)) / 2.5
        wanted = np.where(isWood, share, np.where(isOpen, 0, np.where(isMapped, own['looseShare'], np.where(grove > 1 - 2 * own['farWoods'], share, .04))))
        for k in np.nonzero(isFree & (chance < wanted))[0]:
            isDense = isWood[k] or not isMapped[k]; low, high = own['wood'] if isDense else own['loose']
            height = rng.uniform(low, high); radius = step * rng.uniform(.5, .68) if isDense else height * rng.uniform(.28, .4)
            trees.append([r1(x[k]), r1(z[k]), r1(height), r1(radius)])
        inner = outer
    return trees

def r1(value): return round(float(value), 1) + 0.

def canopy_of(place):
    """Heights of crowns, how to sample them, and the part of the world that they cover"""
    path = found_file(place, 'canopy-wide.tif') or found_file(place, 'canopy.tif')
    if path is None: return None
    with rasterio.open(path) as d: heights, t, crs = d.read(1).astype('float32'), d.transform, d.crs
    heights[~np.isfinite(heights) | (heights > 60) | (heights < 0)] = 0
    rows, columns = heights.shape
    corners = [t * c for c in ((0, 0), (columns, 0), (columns, rows), (0, rows))]
    x, z = place.to_local(*(np.array(v) for v in transform(crs, 'EPSG:4326', *zip(*corners))))
    return (heights, t, crs), Polygon(list(zip(x, z))).buffer(-2)

def peaks(place, seen, reach, clear, band, step, lowest):
    """The highest spot within every circle of the step"""
    heights, t, crs = seen; cell = 1 if step < 10 else 2 if step < 20 else 4
    x0, z0, x1, z1 = reach.bounds; x0, x1 = max(x0, -place.half_x - band[1]), min(x1, place.half_x + band[1]); z0, z1 = max(z0, -place.half_z - band[1]), min(z1, place.half_z + band[1])
    if x1 - x0 < step or z1 - z0 < step: return []
    x, z = np.meshgrid(np.arange(x0, x1, cell), np.arange(z0, z1, cell))
    longitude, latitude = place.to_earth(x.ravel(), z.ravel()); e, n = (np.array(v) for v in transform('EPSG:4326', crs, longitude, latitude))
    i, j = ((e - t.c) / t.a).astype(int), ((n - t.f) / t.e).astype(int)
    isIn = (i >= 0) & (j >= 0) & (i < heights.shape[1]) & (j < heights.shape[0])
    smooth = gaussian_filter(heights, 1.2 * cell / abs(t.a) * .7)
    h = np.where(isIn, smooth[j.clip(0, heights.shape[0] - 1), i.clip(0, heights.shape[1] - 1)], 0).reshape(x.shape)
    size = max(int(step * .85 / cell) | 1, 3); wide = maximum_filter(h, size)
    gap = np.maximum(np.abs(x) - place.half_x, np.abs(z) - place.half_z)
    isPeak = (h >= lowest) & (h == wide) & (gap > band[0]) & (gap <= band[1]); found = []
    # how full the surroundings are tells a wood from a single tree
    full = gaussian_filter((h >= lowest).astype('float32'), step * .5 / cell)
    for a, b in zip(*np.nonzero(isPeak)):
        spot = shapely.points(x[a, b], z[a, b])
        if clear.contains(spot) or not reach.contains(spot): continue
        height = float(h[a, b]) * 1.06; radius = min(max(height * .3, step * .62 * float(full[a, b]) ** .5), max(step * .7, 3))
        found.append([r1(x[a, b]), r1(z[a, b]), r1(height), r1(max(radius, 1.2))])
    return found
