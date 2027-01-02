"""Shared by the geometry scripts: the area in local metres, OSM shapes and raster sampling, with the same maths as bake-area.py"""
import json, math, os
import numpy as np, rasterio, shapely
from rasterio.warp import transform
from scipy.ndimage import gaussian_filter, map_coordinates, percentile_filter
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union

W, S, E, N = 37.497559, 55.814979, 37.507698, 55.819952
lon0, lat0 = (W + E) / 2, (S + N) / 2
kx, kz = 111320 * math.cos(math.radians(lat0)), 111320.0
half_x, half_z = 420, 380
world = box(-half_x, -half_z, half_x, half_z)
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.normpath(os.path.join(here, '..'))
raw = os.path.join(root, 'data/raw')
reference = os.path.join(root, 'data/reference')
road_widths = dict(primary=14, primary_link=7, secondary=7, secondary_link=5, tertiary=7, tertiary_link=5, residential=6.5, living_street=6, unclassified=6, service=4.2)
path_widths = dict(pedestrian=5, footway=2.4, path=1.6, cycleway=2.4, steps=2.6, track=3)

def to_local(lon, lat): return (lon - lon0) * kx, (lat0 - lat) * kz

def number(value):
    try: return float(str(value).split(';')[0].replace('m', ''))
    except ValueError: return None

def load_json(path):
    with open(path, encoding='utf8') as f: return json.load(f)

def load_osm(path):
    """Tagged shapes as (kind, id, geometry in local metres, tags)"""
    shapes = []
    for e in load_json(path)['elements']:
        geometry = osm_geometry(e)
        if geometry is not None and not geometry.is_empty: shapes.append((e['type'], e['id'], geometry, e.get('tags', {})))
    return shapes

def osm_geometry(e):
    if e['type'] == 'node': return Point(to_local(e['lon'], e['lat']))
    if e['type'] == 'way':
        points = [to_local(p['lon'], p['lat']) for p in e['geometry'] if p]
        if len(points) < 2: return None
        tags = e.get('tags', {})
        closed = len(points) > 3 and points[0] == points[-1] and not ('highway' in tags and tags.get('area') != 'yes') and 'barrier' not in tags
        return shapely.make_valid(Polygon(points)) if closed else LineString(points)
    if e.get('tags', {}).get('type') != 'multipolygon': return None
    rings = dict(outer=[], inner=[])
    for m in e['members']:
        points = [to_local(p['lon'], p['lat']) for p in m.get('geometry', []) if p]
        if len(points) > 1: rings['inner' if m['role'] == 'inner' else 'outer'].append(LineString(points))
    outer, inner = (unary_union(list(polygonize(unary_union(r)))) if r else Polygon() for r in (rings['outer'], rings['inner']))
    return outer.difference(inner)

def is_building(tags): return ('building' in tags or 'building:part' in tags) and tags.get('building') not in ('roof', 'construction', 'no') and tags.get('disused') != 'yes'

def surfaces_of(shapes):
    """Where no trunk can stand: buildings, drives, paths, play areas and tracks"""
    drive, walk, play, rails, blocks = [], [], [], [], []
    for kind, _, g, t in shapes:
        area = g.geom_type in ('Polygon', 'MultiPolygon')
        if kind != 'node' and is_building(t) and area: blocks.append(g)
        if t.get('railway') in ('tram', 'rail') and not area: rails.append(g)
        if area and t.get('leisure') in ('playground', 'pitch', 'track', 'fitness_station', 'dog_park'): play.append(g)
        if area and t.get('amenity') == 'parking' and t.get('parking') not in ('underground', 'multi-storey'): drive.append(g)
        h = t.get('highway')
        if (number(t.get('layer')) or 0) < 0 or t.get('tunnel') in ('yes', 'building_passage'): continue
        if area and (h in path_widths or t.get('area:highway') in ('footway', 'pedestrian')): walk.append(g)
        if area or kind == 'node': continue
        lanes = number(t.get('lanes'))
        if h in road_widths:
            width = number(t.get('width')) or (lanes * 3.4 + .6 if lanes else 6 if t.get('service') == 'parking_aisle' else road_widths[h])
            drive.append(g.buffer(width / 2))
        if h in path_widths: walk.append(g.buffer((number(t.get('width')) or path_widths[h]) / 2))
    return dict(drive=unary_union(drive), walk=unary_union(walk), play=unary_union(play), rails=unary_union(rails), blocks=unary_union(blocks))

def canopy_sampler(path):
    """Heights at local x, z; order 0 gives the untouched values"""
    with rasterio.open(path) as d: heights, t, crs = d.read(1).astype(float), d.transform, d.crs
    def sample(x, z, order=0, smooth=0):
        mx, my = transform('EPSG:4326', crs, (np.ravel(x) / kx + lon0), (lat0 - np.ravel(z) / kz))
        source = gaussian_filter(heights, smooth) if smooth else heights
        return map_coordinates(source, [(np.array(my) - t.f) / t.e - .5, (np.array(mx) - t.c) / t.a - .5], order=order).reshape(np.shape(x))
    return sample

def surface_above_ground(x, z):
    """Copernicus surface height minus the ground estimate that bake-area.py uses; 30 m cells, so only a rough check"""
    path = os.path.join(raw, 'terrain.tif')
    with rasterio.open(path) as d: dsm, t = d.read(1).astype(float), d.transform
    ground = gaussian_filter(percentile_filter(dsm, 25, size=5), 1.3)
    at = [((lat0 - np.asarray(z) / kz) - t.f) / t.e - .5, (np.asarray(x) / kx + lon0 - t.c) / t.a - .5]
    return map_coordinates(dsm, at, order=1, mode='nearest') - map_coordinates(ground, at, order=1, mode='nearest')
