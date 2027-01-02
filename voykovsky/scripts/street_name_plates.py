"""Street name plates on the house corners of a German town: one plate for each street where two named streets meet."""
import math
from shapely.geometry import LineString, Point, Polygon
from german_boards import name_plate

def street_name_plates(place, area):
    streets = named_streets(place)
    replaced = set(area['street'].get('replaced', []))
    edges = [edge for i, building in enumerate(area['buildings']) if i not in replaced for edge in house_edges(building)]
    plates, taken = [], []
    for x, z, names in corners(streets, place):
        for name in names:
            spot = find_spot(corner=Point(x, z), name=name, streets={other: streets[other] for other in names}, edges=edges, taken=taken)
            if not spot: continue
            taken.append((name, Point(spot[:2])))
            plates.append(name_plate(f'street-name-{len(plates)}', name, *spot, on_wall=True, y=3))
    return plates

def named_streets(place):
    """Lines of the streets by their names"""
    kinds = ('tertiary', 'secondary', 'residential', 'living_street', 'pedestrian', 'unclassified')
    streets = {}
    for way in place.elements():
        tags = way.get('tags', {})
        if way['type'] != 'way' or tags.get('highway') not in kinds or 'name' not in tags or tags.get('area') == 'yes': continue
        points = [place.local(p) for p in way['geometry'] if p]
        if len(points) > 1: streets.setdefault(tags['name'], []).append(LineString(points))
    return streets

def corners(streets, place):
    """Where lines of two streets touch, once for each group closer than 12 m"""
    found = []
    names = sorted(streets)
    for i, one in enumerate(names):
        for two in names[i + 1:]:
            for a in streets[one]:
                for b in streets[two]:
                    if a.distance(b) > .5: continue
                    at = a.intersection(b.buffer(.5)).centroid
                    if abs(at.x) > place.half_x - 5 or abs(at.y) > place.half_z - 5: continue
                    if not any({one, two} <= known and math.hypot(at.x - x, at.y - z) < 12 for x, z, known in found): found.append((at.x, at.y, {one, two}))
    return [(x, z, sorted(known)) for x, z, known in found]

def house_edges(building):
    """Walls towards a street, with the way they face"""
    result = []
    for ring in building['rings']:
        points = ring['points']
        if len(points) < 3: continue
        house = Polygon(points)
        for i, (a, b) in enumerate(zip(points, points[1:] + points[:1])):
            long = math.dist(a, b)
            if long < 3 or not ring['street'][i]: continue
            along = ((b[0] - a[0]) / long, (b[1] - a[1]) / long)
            out = (along[1], -along[0])
            if house.contains(Point((a[0] + b[0]) / 2 + out[0] * .1, (a[1] + b[1]) / 2 + out[1] * .1)): out = (-out[0], -out[1])
            result.append((a, b, long, along, out))
    return result

def find_spot(corner, name, streets, edges, taken):
    """Near the end of the closest wall that stands along the street and looks at it: x, z and angle"""
    best = None
    for a, b, long, along, out in edges:
        for metre in (.9, long - .9):
            x, z = a[0] + along[0] * metre + out[0] * .03, a[1] + along[1] * metre + out[1] * .03
            here = Point(x, z)
            far = here.distance(corner)
            if far > 22 or best and far >= best[0] or any(here.distance(at) < (25 if other == name else 1.5) for other, at in taken): continue
            line = min(streets[name], key=lambda one: one.distance(here))
            foot = line.interpolate(line.project(here))
            away = line.distance(here)
            if any(one.distance(here) < away for other, lines in streets.items() if other != name for one in lines): continue
            if away > 12 or ((foot.x - x) * out[0] + (foot.y - z) * out[1]) < away * .9 or is_hidden(here, foot, out, edges): continue
            best = (far, (round(x, 2), round(z, 2), round(math.atan2(out[0], out[1]), 3)))
    return best and best[1]

def is_hidden(here, foot, out, edges):
    """Another wall stands between the plate and the street"""
    sight = LineString([(here.x + out[0] * .1, here.y + out[1] * .1), (foot.x, foot.y)])
    return any(sight.intersects(LineString([a, b])) for a, b, *_ in edges)
