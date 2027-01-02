"""Sports grounds with a surface of their own (data/reference/sports-grounds.json): the outline comes from the map, as a rectangle with round corners"""
import json, math, os
import shapely
from shapely.ops import unary_union

def sports_grounds(reference, areas):
    with open(os.path.join(reference, 'sports-grounds.json'), encoding='utf8') as f: listed = json.load(f)['grounds']
    shapes = {i: g for i, g, _ in areas}
    return [ground_of(g, shapes[g['osm']]) for g in listed]

def ground_of(entry, shape):
    a, b, c = list(shape.minimum_rotated_rectangle.exterior.coords)[:3]
    if math.dist(a, b) < math.dist(b, c): a, b, c = b, c, a
    length, width = math.dist(a, b), min(math.dist(b, c), math.dist(a, c))
    middle = shape.minimum_rotated_rectangle.centroid
    # what the corners lack of the full rectangle tells their radius
    radius = math.sqrt(max(length * width - shape.area, 0) / (4 - math.pi)) if entry['kind'] == 'track' else 0
    return dict(kind=entry['kind'], colour=entry['colour'], x=round(middle.x, 2), z=round(middle.y, 2), dx=round((b[0] - a[0]) / length, 4), dz=round((b[1] - a[1]) / length, 4),
                length=round(length, 2), width=round(width, 2), radius=round(radius, 2))

def infields(reference, areas):
    """Lawn within the running tracks"""
    with open(os.path.join(reference, 'sports-grounds.json'), encoding='utf8') as f: tracks = [g['osm'] for g in json.load(f)['grounds'] if g['kind'] == 'track']
    pitches = unary_union([g for _, g, t in areas if t.get('leisure') == 'pitch'])
    return unary_union([shapely.difference(g.buffer(-3.7), pitches) for i, g, _ in areas if i in tracks])
