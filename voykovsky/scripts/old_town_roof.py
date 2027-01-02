"""Steep roofs over any footprint: slopes rise from the eaves at one speed, gables stand still, both may change at a given height (mansard, half-hip)"""
import math
from collections import defaultdict
import shapely
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

tiny = 1e-6

def steep_roof(points, kinds, stages, cap, eaves=.35, verges=None):
    """points: outline, counter-clockwise in x, z; kinds: 'eaves' or 'gable' per edge; stages: [{'to': height, 'slope': rise per metre, 'end': the same for gable edges or None}]; cap: height of a flat top; eaves: how far the roof reaches over the wall; verges: the same per gable edge.
    Returns triangles [x, height above the wall top, z], lines [{kind, a, b, ...}], gables [{edge, points: [metres along the edge, height]}] and faces [{edge, stage, slope, polygon, inward}]"""
    n = len(points)
    verges = verges or [0] * n
    edges = []
    for i, a in enumerate(points):
        b = points[(i + 1) % n]
        length = math.dist(a, b)
        along = ((b[0] - a[0]) / length, (b[1] - a[1]) / length)
        edges.append(dict(a=a, along=along, inward=(-along[1], along[0]), length=length, isGable=kinds[i] == 'gable'))
    start = -eaves * stages[0]['slope']
    for e, verge in zip(edges, verges): e['c'] = dot(e['inward'], e['a']) - (verge if e['isGable'] else eaves)
    loop = [[i, crossing(edges[i - 1], edges[i], points[i])] for i in range(n)]
    if not Polygon([p for _, p in loop]).is_valid:
        if eaves == 0: raise ValueError('outline crosses itself')
        return steep_roof(points, kinds, stages, cap, 0, [0] * n)
    pieces, profiles, tops, height, loops = defaultdict(list), defaultdict(list), [], start, [loop]
    for k, stage in enumerate(stages):
        speeds = [0 if e['isGable'] and not stage.get('end') else 1 / stage['end'] if e['isGable'] else 1 / stage['slope'] for e in edges]
        top = min(stage['to'], cap)
        # the plane of a slope in this stage: height = base + slope * metres behind the line it starts from
        for e, v in zip(edges, speeds): e.setdefault('planes', {})[k] = (e['c'], height, 1 / v if v else None)
        left = []
        for each in loops: left += rise(each, edges, speeds, height, top, k, pieces, profiles)
        for e, v in zip(edges, speeds): e['c'] += v * (top - height)
        loops, height = left, top
        if not loops or height >= cap - tiny: break
    faces = [dict(edge=i, stage=k, polygon=p, plane=edges[i]['planes'][k], inward=edges[i]['inward']) for (i, k), found in pieces.items() for p in parts(joined(found, 2e-4)) if p.area > .02]
    faces += [dict(edge=-1, stage=-1, polygon=Polygon([p for _, p in l]), plane=(0, height, 0), inward=(0, 0)) for l in loops]
    # a lower flat top ends the slopes before the corner that runs away
    if cap > .5 and runs_away(faces, points, max(eaves, *verges) + 3): return steep_roof(points, kinds, stages, cap * .8, eaves, verges)
    for f in faces: f['polygon'] = shapely.geometry.polygon.orient(f['polygon'].simplify(.002), 1)
    lines = [line for i, f in enumerate(faces) for line in borders(f, i, faces, edges, start)]
    level = level_ridges(lines)
    for line in lines: line['a'], line['b'] = ([p[0], level(p), p[2]] for p in (line['a'], line['b']))
    triangles = [level([x, height_at(f, (x, z)), z]) if i == 1 else c for f in faces for x, z in corners(f['polygon']) for i, c in enumerate((x, None, z))]
    return dict(triangles=triangles, lines=lines, gables=[g for i, e in enumerate(edges) if e['isGable'] and i in profiles for g in gable(i, e, profiles[i], lines)], faces=faces, start=start)

def runs_away(faces, points, reach):
    """Whether two nearly parallel edges have sent a corner far out of the house"""
    allowed = Polygon(points).buffer(0).buffer(reach, join_style='mitre')
    return any(shapely.make_valid(f['polygon']).difference(allowed).area > .01 for f in faces)

def dot(a, b): return a[0] * b[0] + a[1] * b[1]

def solve(m, n, p, q):
    det = m[0] * n[1] - m[1] * n[0]
    return None if abs(det) < 1e-3 else ((p * n[1] - q * m[1]) / det, (m[0] * q - n[0] * p) / det)

def crossing(e, f, near):
    p = solve(e['inward'], f['inward'], e['c'], f['c'])
    if p and math.dist(p, near) < 3: return p
    away = e['c'] - dot(e['inward'], near)
    return (near[0] + e['inward'][0] * away, near[1] + e['inward'][1] * away)

def parts(g): return [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and not p.is_empty]

def rise(first, edges, speeds, low, top, stage, pieces, profiles):
    """Moves one outline up from low to top; what is left of it at the top comes back"""
    open_loops, left = [(first, low)], []
    for _ in range(600):
        if not open_loops: return left
        loop, at = open_loops.pop()
        loop = cleaned(loop)
        size = len(loop)
        if size < 3 or Polygon([p for _, p in loop]).area < .004: continue
        if at >= top - tiny: left.append(loop); continue
        moves = [velocity(edges[loop[i - 1][0]], edges[loop[i][0]], speeds[loop[i - 1][0]], speeds[loop[i][0]]) for i in range(size)]
        step, event = next_event(loop, moves, edges, speeds, top - at)
        moved = [[e, (p[0] + v[0] * step, p[1] + v[1] * step)] for (e, p), v in zip(loop, moves)]
        if step > tiny:
            for i in range(size):
                j, e = (i + 1) % size, loop[i][0]
                quad = [loop[i][1], loop[j][1], moved[j][1], moved[i][1]]
                if speeds[e]:
                    shape = Polygon(quad)
                    if shape.area > 1e-6: pieces[e, stage].append(shape if shape.is_valid else shapely.make_valid(shape))
                else: profiles[e].append(Polygon([(dot(edges[e]['along'], (p[0] - edges[e]['a'][0], p[1] - edges[e]['a'][1])), t) for p, t in zip(quad, (at, at, at + step, at + step))]))
        at += step
        if event is None: left.append(moved)
        elif event[0] == 'collapse':
            k = event[1]; j = (k + 1) % size
            a, b = moved[k][1], moved[j][1]
            moved[j][1] = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            open_loops.append(([v for i, v in enumerate(moved) if i != k], at))
        else:
            k, m = event[1:]
            spot = moved[k][1]
            turned = moved[k:] + moved[:k]
            cut = (m - k) % size
            # from the corner to the wall it runs into, and from there back to the corner
            one = [[e, p] for e, p in turned[:cut + 1]]
            two = [[turned[cut][0], spot]] + [[e, p] for e, p in turned[cut + 1:]]
            open_loops.append((one, at))
            open_loops.append((two, at))
    raise ValueError('roof does not close')

def cleaned(loop):
    out = [v for i, v in enumerate(loop) if math.dist(v[1], loop[(i + 1) % len(loop)][1]) > 1e-5]
    return [v for i, v in enumerate(out) if v[0] != out[i - 1][0]] if len(out) > 3 else out

def velocity(e, f, v, w):
    found = solve(e['inward'], f['inward'], v, w)
    # walls in one line move together
    return found if found else ((e['inward'][0] * v + f['inward'][0] * w) / 2, (e['inward'][1] * v + f['inward'][1] * w) / 2)

def next_event(loop, moves, edges, speeds, room):
    size, best, event = len(loop), room, None
    for i in range(size):
        j, e = (i + 1) % size, edges[loop[i][0]]
        gap = dot(e['along'], (loop[j][1][0] - loop[i][1][0], loop[j][1][1] - loop[i][1][1]))
        closing = -dot(e['along'], (moves[j][0] - moves[i][0], moves[j][1] - moves[i][1]))
        if closing > tiny and max(gap / closing, 0) < best: best, event = max(gap / closing, 0), ('collapse', i)
    for k in range(size):
        before, after = edges[loop[k - 1][0]]['along'], edges[loop[k][0]]['along']
        if before[0] * after[1] - before[1] * after[0] > -1e-3: continue
        p, v = loop[k][1], moves[k]
        for m in range(size):
            if m in (k, (k - 1) % size): continue
            e = edges[loop[m][0]]
            distance = dot(e['inward'], (p[0] - loop[m][1][0], p[1] - loop[m][1][1]))
            closing = speeds[loop[m][0]] - dot(e['inward'], v)
            if closing < tiny or distance < -1e-4: continue
            t = max(distance / closing, 0)
            if t >= best: continue
            spot = (p[0] + v[0] * t, p[1] + v[1] * t)
            a, b = ((loop[i][1][0] + moves[i][0] * t, loop[i][1][1] + moves[i][1] * t) for i in (m, (m + 1) % size))
            along = dot(e['along'], (spot[0] - a[0], spot[1] - a[1]))
            if 1e-4 < along < math.dist(a, b) - 1e-4: best, event = t, ('split', k, m)
    return best, event

def height_at(face, p):
    c, base, slope = face['plane']
    return base + slope * (dot(face['inward'], p) - c)

def corners(polygon):
    out = []
    for tri in split(polygon):
        c = list(tri.exterior.coords)[:3]
        out += c if tri.exterior.is_ccw else c[::-1]
    return out

def joined(found, gap):
    whole = unary_union([(q if q.is_valid else shapely.make_valid(q)).buffer(gap, join_style='mitre') for q in found])
    # shrinking with sharp corners now and then loses a whole face
    for join in ('mitre', 'bevel'):
        shape = whole.buffer(-gap, join_style=join)
        if shape.area > whole.area * .95 - .01: return shape
    return whole

def split(polygon):
    # corners that touch each other stop the triangulation; a hair less of the face helps
    for less in (0, .002, .01, .03):
        try: return [t for p in parts(polygon.buffer(-less, join_style='mitre') if less else polygon) for t in shapely.constrained_delaunay_triangles(p).geoms]
        except shapely.errors.GEOSException: continue
    return [t for t in shapely.delaunay_triangles(polygon).geoms if polygon.contains(t.representative_point())]

def borders(face, index, faces, edges, start):
    """Eaves, verges, ridges, hips, valleys and breaks of slope around one face; those between two faces are listed once"""
    ring = list(face['polygon'].exterior.coords)
    for a, b in zip(ring, ring[1:]):
        length = math.dist(a, b)
        if length < .12: continue
        middle = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        ends = [[*p, height_at(face, p)] for p in (a, b)]
        line = dict(a=[a[0], ends[0][2], a[1]], b=[b[0], ends[1][2], b[1]])
        out = ((b[1] - a[1]) / length, -(b[0] - a[0]) / length)
        beside = Point(middle[0] + out[0] * .02, middle[1] + out[1] * .02)
        other = next((i for i, f in enumerate(faces) if i != index and f['polygon'].distance(beside) < .001), None)
        if other is None:
            isEaves = face['edge'] >= 0 and max(ends[0][2], ends[1][2]) < start + .03
            if isEaves: yield dict(kind='eaves', edge=face['edge'], slope=face['plane'][2], **line)
            else: yield dict(kind='verge', edge=nearest_gable(edges, middle, out), **line)
            continue
        if other < index: continue
        f = faces[other]
        inside = (middle[0] - out[0] * .1, middle[1] - out[1] * .1)
        isConvex = height_at(f, inside) > height_at(face, inside) + .002
        if face['edge'] == f['edge'] and face['plane'][2] == f['plane'][2]: continue
        if face['edge'] == f['edge'] or -1 in (face['edge'], f['edge']): kind = 'break'
        elif not isConvex: kind = 'valley'
        else: kind = 'ridge' if dot(face['inward'], f['inward']) < -.7 else 'hip'
        yield dict(kind=kind, **line)

def nearest_gable(edges, p, out):
    found = [(abs(dot(e['inward'], (p[0] - e['a'][0], p[1] - e['a'][1]))), i) for i, e in enumerate(edges) if e['isGable'] and dot(e['inward'], out) < -.8]
    return min(found)[1] if found else -1

def level_ridges(lines):
    """Old ridges are level even where the footprint is not quite square; returns the height of a corner after that"""
    groups = {}
    def find(k):
        while groups[k] != k: k = groups[k]
        return k
    heights = {}
    for line in lines:
        if line['kind'] != 'ridge' or abs(line['a'][1] - line['b'][1]) > min(.4 * math.dist(line['a'], line['b']), 1.3): continue
        keys = [key(line[end]) for end in 'ab']
        for k, end in zip(keys, 'ab'): groups.setdefault(k, k); heights[k] = line[end][1]
        groups[find(keys[0])] = find(keys[1])
    members = defaultdict(list)
    for k in groups: members[find(k)].append(k)
    levels = {k: sum(heights[m] for m in found) / len(found) for found in members.values() for k in found if max(heights[m] for m in found) - min(heights[m] for m in found) < 1.6}
    return lambda p: levels.get(key(p), p[1])

def key(p): return round(p[0], 2), round(p[2], 2)

def gable(index, edge, found, lines):
    """Outline of the wall under a gable, from the top of the wall upwards"""
    shape = joined(found, 1e-3).intersection(box(0, 0, edge['length'], 99))
    for p in parts(shape):
        if p.area < .05: continue
        ring = list(shapely.geometry.polygon.orient(p.simplify(.01), 1).exterior.coords)[:-1]
        top = max(t for _, t in ring)
        # the ridge of a slightly crooked house was levelled
        near = min((line['a'][1] for line in lines if line['kind'] == 'ridge'), key=lambda h: abs(h - top), default=top)
        yield dict(edge=index, points=[(u, near if t > top - .02 and abs(near - top) < .8 else t) for u, t in ring])
