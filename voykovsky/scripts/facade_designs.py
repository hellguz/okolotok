"""Hand-written facade designs (data/reference/facade-designs.json): splits footprints into parts of different height and finds the design of every wall"""
import math
import shapely
from shapely.geometry import LineString, Point, Polygon

building_keys = ('proportions', 'attic', 'atticWindows', 'belts', 'cornice', 'rail', 'railShape', 'soiling', 'turrets')

def split_footprint(poly, design):
    """The main body first, then every other part as (polygon, its design); parts without an area are left out"""
    rest, pieces = poly.difference(Polygon(design['cut'])) if 'cut' in design else poly, []
    for part in design.get('parts', []):
        # `added` parts stand outside the mapped footprint, a part with a foot stands on the others from that height on
        is_raised = 'foot' in part
        shape = octagon(*part['octagon']) if 'octagon' in part else Polygon(part['area']).difference(rest) if part.get('added') else Polygon(part['area']).intersection(poly if is_raised else rest)
        own = {**design, 'sides': design.get('sides', []) + part.get('sides', []), **{k: v for k, v in part.items() if k != 'sides'}}
        pieces += [(p, own) for p in polygons(shape)]
        if not is_raised: rest = rest.difference(shape)
        for tier in part.get('tiers', []): pieces += [(p, {**own, 'name': part['name'] + ' top', 'levels': tier['levels'], 'below': part['levels']}) for p in polygons(shape.buffer(-tier['inset'], join_style='mitre'))]
    return [(p, {**design, 'name': 'main'}) for p in polygons(rest)] + pieces

def octagon(x, z, r):
    return Polygon([(x + r * math.cos(math.pi / 8 + k * math.pi / 4), z + r * math.sin(math.pi / 8 + k * math.pi / 4)) for k in range(8)])

def polygons(shape):
    """Drops the slivers that cutting leaves"""
    shape = shape.buffer(-.15, join_style='mitre').buffer(.15, join_style='mitre')
    found = [shapely.remove_repeated_points(straighten(p), .15) for p in getattr(shape, 'geoms', [shape]) if p.area > 4]
    return [shapely.geometry.polygon.orient(p, 1) for p in found]

def straighten(poly):
    """Simplifying keeps the first corner, so it runs a second time from another one"""
    c = list(poly.simplify(.12).exterior.coords)[:-1]
    return Polygon(c[1:] + c[:1]).simplify(.12)

def wall_designs(edges, streets, whole, design):
    """One index per edge into the list of different wall designs, -1 without one; numbers in a design are edges of the uncut footprint"""
    lengths = [math.dist(*e) for e in whole]
    found, indices = [], []
    for edge, street in zip(edges, streets):
        line = LineString(edge)
        # a cut may join walls that stand in one line
        originals = {k for k, w in enumerate(whole) if lies_on(line, w)}
        is_end = any(lengths[k] < .5 * max(lengths) for k in originals)
        names = {*originals, 'all', 'street' if street else 'yard', *(['ends'] if is_end else [])}
        merged = {}
        for side in design.get('sides', []):
            if names & set(side['walls']): merged.update({k: v for k, v in side.items() if k not in ('walls', 'note')})
        # none in a design takes away what the house gives the wall
        merged = {k: v for k, v in merged.items() if v is not None}
        if not merged: indices.append(-1); continue
        if merged not in found: found.append(merged)
        indices.append(found.index(merged))
    return found, indices

def lies_on(line, wall):
    (x0, z0), (x1, z1) = wall
    length = math.dist(*wall)
    is_in_line = length > .5 and all(abs((x - x0) * (z1 - z0) - (z - z0) * (x1 - x0)) / length < .3 for x, z in line.coords)
    return is_in_line and line.buffer(.4).intersection(LineString(wall)).length > .5 * min(length, line.length)

def party_heights(buildings, polys):
    """For every edge the top of the part of the same building that stands against it, 0 for a free wall"""
    for k, b in enumerate(buildings):
        others = [(o, polys[j].buffer(.05)) for j, o in enumerate(buildings) if j != k and o['id'] == b['id'] and b['id']]
        for ring in b['rings']:
            points = ring['points']
            ring['party'] = [party(a, c, others) if others else 0 for a, c in zip(points, points[1:] + points[:1])]
        if 'below' in b: b['rings'][0]['party'] = [b.pop('below')] * len(b['rings'][0]['points'])

def party(a, c, others):
    length = math.dist(a, c)
    out = ((c[1] - a[1]) / length * .3, -(c[0] - a[0]) / length * .3)
    spots = [Point(a[0] + (c[0] - a[0]) * t + out[0], a[1] + (c[1] - a[1]) * t + out[1]) for t in (.1, .5, .9)]
    tops = [min((o['groundTop'] + o['height'] for o, p in others if p.contains(s)), default=0) for s in spots]
    return round(min(tops), 2)
