"""The OpenStreetMap extract of a place (data/raw/osm.json, Overpass `out geom`) in local metres, with the corrections of data/reference/osm-changes.json"""
from dataclasses import dataclass
import json
import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import polygonize, unary_union

@dataclass
class OsmMap:
    """nodes: (id, point, tags); ways: (id, points, tags); areas: (id, polygon, tags)"""
    nodes: list
    ways: list
    areas: list

def read_osm(place):
    path = place.raw / 'osm.json'
    if not path.exists(): raise FileNotFoundError(f'{path} is missing: run cut-osm.py or fetch-osm.mjs')
    changes = place.corrections('osm-changes', {})
    gone, tags_of, points_of = set(changes.get('remove', [])), changes.get('tags', {}), changes.get('points', {})
    osm = OsmMap([], [], [])
    unshaped = 0
    for e in json.loads(path.read_text('utf8'))['elements']:
        if e['id'] in gone: continue
        tags = {k: v for k, v in {**e.get('tags', {}), **tags_of.get(str(e['id']), {})}.items() if v is not None}
        if e['type'] == 'node': osm.nodes.append((e['id'], Point(points_of.get(str(e['id'])) or place.to_local(e['lon'], e['lat'])), tags))
        elif e['type'] == 'way':
            points = [tuple(p) for p in points_of.get(str(e['id']), [])] or [place.to_local(p['lon'], p['lat']) for p in e.get('geometry', []) if p]
            if len(points) < 2: unshaped += 1; continue
            osm.ways.append((e['id'], points, tags))
        elif tags.get('type') == 'multipolygon' and (shape := shape_of(e, place)): osm.areas.append((e['id'], shape, tags))
    for added in place.corrections('added-objects', {}).get('ways', []):
        osm.ways.append((added.get('id', -len(osm.ways) - 1), [tuple(p) for p in added['points']], added['tags']))
    osm.areas = [(i, shape, tags) for i, points, tags in osm.ways if (shape := closed(points)) is not None] + osm.areas
    if unshaped: print(f'WARNING: {unshaped} ways of {path.name} have no geometry (asked without `out geom`), houses and squares among them are missing')
    return osm

def closed(points):
    if len(points) < 4 or points[0] != points[-1]: return None
    shape = shapely.make_valid(Polygon(points))
    if shape.geom_type == 'GeometryCollection': shape = unary_union([g for g in shape.geoms if g.geom_type in ('Polygon', 'MultiPolygon')])
    return shape if shape.geom_type in ('Polygon', 'MultiPolygon') and not shape.is_empty else None

def shape_of(e, place):
    rings = dict(outer=[], inner=[])
    for m in e.get('members', []):
        points = [place.to_local(p['lon'], p['lat']) for p in m.get('geometry', []) if p]
        if len(points) > 1: rings['inner' if m['role'] == 'inner' else 'outer'].append(LineString(points))
    outer, inner = (unary_union(list(polygonize(unary_union(lines)))) if lines else Polygon() for lines in rings.values())
    return None if outer.is_empty else outer.difference(inner)
