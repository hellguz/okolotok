"""Roofs over any footprint, made of flat faces: every eaves edge carries a slope that rises inwards, the lowest slope wins, and gables stand where an edge has none"""
import math
from dataclasses import dataclass
import shapely
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

# cuts are snapped to this grid in metres, else nearly equal lines leave slivers that swallow a whole face
grid = 1e-4

@dataclass
class Slope:
    """Plane that rises from an edge: height = start + tilt * metres inwards, up to the bend, then flatter"""
    a: tuple
    b: tuple
    region: Polygon
    planes: list

def roof_of(poly, shape, pitch, party, own_ends=None, knee=2.7, upper=26, most=12.0):
    """(roof, gables, rise): flat lists of triangle corners x, height above the eaves, z. party tells for every edge of the outline whether a neighbour stands against it"""
    if shape == 'flat': return triangles(poly, [(0, 0, 0)]), [], 0
    edges = edges_of(poly)
    ends = own_ends if own_ends is not None else gable_edges(poly, shape, party)
    eaves = [k for k in range(len(edges)) if k not in ends]
    if not eaves: eaves = [max(range(len(edges)), key=lambda k: math.dist(*edges[k]) - 1000 * party[k] if k < len(party) else -1)]
    if shape == 'skillion': eaves = [max(eaves, key=lambda k: math.dist(*edges[k]))]
    slope = math.tan(math.radians(pitch))
    slopes = [slope_from(poly, edges, k, slope, shape, knee, upper) for k in eaves]
    faces = []
    for k, s in enumerate(slopes):
        for low, plane in enumerate(s.planes):
            part = solid(s.region)
            for j, other in enumerate(slopes):
                for q, rival in enumerate(other.planes):
                    if (j, q) == (k, low): continue
                    lower = half_plane(tuple(m - n for m, n in zip(rival, plane)), (j, q) < (k, low))
                    # of the two planes of one mansard slope the lower one counts everywhere, also outside its rival's region
                    part = less(part, lower if j == k else solid(shapely.intersection(other.region, lower, grid_size=grid)))
                    if part.is_empty: break
                if part.is_empty: break
            part = less(part, half_plane((plane[0], plane[1], plane[2] - most), False, above=True))
            faces += [(p, plane) for p in pieces(part)]
    # ground plans with many small bays leave spots that no slope claims: there the lowest slope of all goes on; only a roof cut at the top gets a flat part
    if poly.area - sum(p.area for p, _ in faces) > .3:
        rest = poly.difference(unary_union([p.buffer(5e-3) for p, _ in faces]))
        faces += [(p, lowest(p, slopes, most)) for p in pieces(rest) if p.area > .3]
    roof = [v for p, plane in faces for v in triangles(p, [plane])]
    return roof, skirts(poly, faces), max((roof[i] for i in range(1, len(roof), 3)), default=0)

def less(shape, other): return solid(shapely.difference(shape, other, grid_size=grid))

def solid(shape):
    """Only the areas of a cut, without the lines and points where both only touch"""
    if shape.geom_type in ('Polygon', 'MultiPolygon'): return shape
    return unary_union([g for g in shapely.get_parts(shape) if g.geom_type in ('Polygon', 'MultiPolygon')] or [Polygon()])

def lowest(part, slopes, most):
    """The slope that lies lowest over the middle of a spot, or the flat top"""
    c = part.representative_point()
    height = lambda plane: plane[0] * c.x + plane[1] * c.y + plane[2]
    above = [plane for s in slopes for plane in s.planes if height(plane) > 0]
    best = min(above, key=height, default=(0, 0, 0))
    return best if height(best) < most else (0, 0, most)

def edges_of(poly):
    rings = [list(r.coords) for r in (poly.exterior, *poly.interiors)]
    return [(a, b) for c in rings for a, b in zip(c, c[1:])]

def is_convex(before, at, after): return (at[0] - before[0]) * (after[1] - at[1]) - (at[1] - before[1]) * (after[0] - at[0]) > -1e-9

def gable_edges(poly, shape, party):
    """Edges without a slope: walls against a neighbour, and on gabled roofs also the short ends of every wing"""
    c = list(poly.exterior.coords)[:-1]; n = len(c)
    lengths = [math.dist(c[k], c[(k + 1) % n]) for k in range(n)]
    ends = {k for k in range(n) if k < len(party) and party[k]}
    # where a corner house touches two neighbours only the shorter of both walls is a gable, else nothing would hold up its slopes
    for k in sorted(ends, key=lambda k: -lengths[k]):
        after, before = (k + 1) % n, (k - 1) % n
        if any(o in ends and turn_at(c, j) > .7 for o, j in ((after, after), (before, k))): ends.discard(k)
    if shape in ('hipped', 'mansard', 'pyramidal'): return ends if len(ends) < n else set()
    corners = [is_convex(c[k - 1], c[k], c[(k + 1) % n]) for k in range(n)]
    for k in sorted(range(n), key=lambda k: lengths[k]):
        before, after = (k - 1) % n, (k + 1) % n
        # without a wall against a neighbour the two shortest sides of a plain house are its gables
        if party[k] or before in ends or after in ends and not (party[before] or party[after]): continue
        if any(ends_beside in ends for ends_beside in (before, after)): continue
        if corners[k] and corners[after] and lengths[k] < min(lengths[before], lengths[after]) * 1.02 and lengths[k] > 2.5: ends.add(k)
    return ends if n - len(ends) >= 1 else set()

def turn_at(c, k):
    """How sharp the outline turns at a corner, 1 for a right angle"""
    a, b = unit(c[k - 1], c[k]), unit(c[k], c[(k + 1) % len(c)])
    return a[0] * b[1] - a[1] * b[0]

def slope_from(poly, edges, k, slope, shape, knee, upper):
    a, b = edges[k]; length = math.dist(a, b)
    # the outline runs with its inside on the left in x and z, so this points inwards
    inwards = (-(b[1] - a[1]) / length, (b[0] - a[0]) / length)
    base = -(inwards[0] * a[0] + inwards[1] * a[1])
    planes = [(slope * inwards[0], slope * inwards[1], slope * base)]
    if shape in ('mansard', 'gambrel'):
        # above the bend the roof goes on flatter
        flat = math.tan(math.radians(upper)); bend = knee / slope
        planes.append((flat * inwards[0], flat * inwards[1], flat * base + knee - flat * bend))
    return Slope(a, b, solid(region_of(poly, edges, k, inwards)), planes)

def region_of(poly, edges, k, inwards):
    """The part of the house that this edge can cover: beyond an inner corner its slope ends at the middle between both walls"""
    a, b = edges[k]
    region = poly.intersection(half_plane((inwards[0], inwards[1], -(inwards[0] * a[0] + inwards[1] * a[1])), False, above=True))
    before = next(e for e in edges if e[1] == a); after = next(e for e in edges if e[0] == b)
    along = unit(a, b)
    if not is_convex(before[0], a, b): region = region.intersection(beside(a, unit(*before), along, 1))
    if not is_convex(a, b, after[1]): region = region.intersection(beside(b, along, unit(*after), -1))
    return region

def unit(a, b): d = math.dist(a, b); return (b[0] - a[0]) / d, (b[1] - a[1]) / d

def beside(corner, coming, going, side):
    """Half plane on one side of the line that halves an inner corner"""
    x, z = coming[0] + going[0], coming[1] + going[1]
    if math.hypot(x, z) < 1e-6: x, z = going
    return half_plane((side * x, side * z, -side * (x * corner[0] + z * corner[1])), False, above=True)

def half_plane(plane, has_edge, above=False):
    """Where plane(x, z) is below zero (or above it); equal planes belong to the first one only"""
    p, q, r = plane if not above else tuple(-v for v in plane)
    size = math.hypot(p, q)
    everything = Polygon([(-2e3, -2e3), (2e3, -2e3), (2e3, 2e3), (-2e3, 2e3)])
    if size < 1e-9: return everything if r < -1e-9 or has_edge and abs(r) <= 1e-9 else Polygon()
    x, z = -p * r / size ** 2, -q * r / size ** 2
    # beyond the line, seen from the side that is kept
    dx, dz = -p / size, -q / size
    reach = 2e3
    left, right = (x - dz * reach, z + dx * reach), (x + dz * reach, z - dx * reach)
    return Polygon([left, right, (right[0] + dx * reach, right[1] + dz * reach), (left[0] + dx * reach, left[1] + dz * reach)])

def pieces(shape):
    """Polygons without the hair-thin tails that cutting along nearly equal lines leaves"""
    shape = shapely.set_precision(shape, 2e-3)
    return [p for p in getattr(shape, 'geoms', [shape]) if p.geom_type == 'Polygon' and p.area > .02 and not p.buffer(-.01).is_empty]

def triangles(poly, planes):
    a, b, c = planes[0]; found = []
    for tri in shapely.constrained_delaunay_triangles(poly).geoms:
        corners = list(tri.exterior.coords)[:3]
        if not tri.exterior.is_ccw: corners.reverse()
        for x, z in corners: found += [round(x, 2), round(max(a * x + b * z + c, 0), 2) + 0.0, round(z, 2)]
    return found

def skirts(poly, faces):
    """Upright pieces between the eaves and a roof edge that lies higher: gables, and thin wedges where a wall is not quite straight"""
    found = []
    for a, b in edges_of(poly):
        wall, length = LineString([a, b]), math.dist(a, b)
        if length < .05: continue
        along = unit(a, b); spots = []
        for p, (u, v, w) in faces:
            if p.distance(wall) > .02: continue
            shared = p.boundary.intersection(wall.buffer(.02, cap_style='flat'))
            stops = [wall.project(shapely.Point(q)) for g in getattr(shared, 'geoms', [shared]) for q in g.coords]
            if len(stops) < 2 or max(stops) - min(stops) < .05: continue
            for s0, s1 in [(min(stops), max(stops))]:
                h0, h1 = (u * (a[0] + along[0] * s) + v * (a[1] + along[1] * s) + w for s in (s0, s1))
                spots.append((s0, s1, max(h0, 0), max(h1, 0)))
        for s0, s1, h0, h1 in spots:
            if max(h0, h1) < .04: continue
            low0, low1 = ((a[0] + along[0] * s, a[1] + along[1] * s) for s in (s0, s1))
            corners = [(low0, 0), (low1, 0), (low1, h1), (low0, h0)]
            # seen from outside the wall runs from the right to the left
            for tri in ((0, 2, 1), (0, 3, 2)):
                trio = [corners[k] for k in tri]
                if trio[1][1] < .02 and trio[2][1] < .02 and trio[0][1] < .02: continue
                for (x, z), h in trio: found += [round(x, 2), round(h, 2) + 0.0, round(z, 2)]
    return found
