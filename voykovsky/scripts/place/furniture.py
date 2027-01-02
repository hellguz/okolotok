"""Fences, hedges, lamps, benches and small things along the streets: mapped ones, rule-based rows, and what data/reference/added-objects.json adds or removes"""
import math
import shapely
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from place_settings import at, lines_of, r2, rounded, turned_to
from street_objects import footprint

gate_kinds = ('gate', 'lift_gate', 'entrance', 'swing_gate', 'kissing_gate', 'sliding_gate')
fence_looks = {'wall': 'wall', 'city_wall': 'wall', 'retaining_wall': 'wall', 'guard_rail': 'guardrail', 'handrail': 'handrail'}
fence_types = {'chain_link': 'mesh', 'wire': 'mesh', 'metal': 'bars', 'metal_bars': 'bars', 'bars': 'bars', 'wood': 'panels', 'panel': 'panels', 'corrugated_metal': 'panels', 'concrete': 'concrete', 'railing': 'low', 'pole': 'low', 'split_rail': 'low'}

def barriers(place, osm, net, blocks):
    """(barriers, hedges), open at drives, gates and wherever a footway passes through"""
    gates = [p.buffer(1.5) for _, p, t in osm.nodes if t.get('barrier') in gate_kinds]
    rules, found, hedges = place.rules.get('fences', {}), [], []
    closed = unary_union([net.drive, blocks, *gates])
    for _, points, t in osm.ways:
        kind = t.get('barrier')
        if kind not in ('fence', 'hedge', *fence_looks): continue
        line = LineString(points)
        if not line.intersects(place.world): continue
        rest = line.intersection(place.world.buffer(-.5)).difference(closed).difference(unary_union(openings(line, net.foot_lines)))
        runs = [rounded(l.coords) for l in lines_of(rest)]
        if kind == 'hedge': hedges += runs; continue
        look = rules.get(kind) or fence_looks.get(kind) or fence_types.get(t.get('fence_type') or t.get('material')) or rules.get('default', 'bars')
        found += [dict(kind=look, points=run, onDeck=0) for run in runs]
    added = place.corrections('added-objects', {})
    found += [dict(onDeck=0, **b) for b in added.get('barriers', [])]
    return without(found, added, 'barrier', lambda b: middle(b['points'])), hedges + added.get('hedges', [])

def middle(points): p = LineString(points).interpolate(.5, normalized=True); return p.x, p.y

def without(things, added, what, spot):
    """Leaves out what a photo shows to be gone: {what, x, z, radius}"""
    gone = [g for g in added.get('remove', []) if g['what'] == what]
    return [t for t in things if not any(math.dist(spot(t), (g['x'], g['z'])) < g.get('radius', 1.5) for g in gone)]

def openings(line, foot_lines):
    """A path that runs along a fence must not remove it, so only the crossing points open it"""
    points = []
    for l in foot_lines:
        if l.distance(line) > .8: continue
        hit = l.intersection(line)
        points += [g for g in getattr(hit, 'geoms', [hit]) if g.geom_type == 'Point']
        points += [Point(c) for c in (l.coords[0], l.coords[-1]) if line.distance(Point(c)) < .8]
    return [p.buffer(1.3) for p in points]

def lamps(place, osm, net, avoid):
    """[x, z, angle of the arm, kind, on a bridge]: mapped lamps, else rows along the streets"""
    rules, added, found = place.rules['lampRows'], place.corrections('added-objects', {}), []
    free = place.world.buffer(-1).difference(avoid)
    for _, p, t in osm.nodes:
        if t.get('highway') != 'street_lamp' or not place.world.contains(p): continue
        road = min((r for r in net.roads), key=lambda r: r.line.distance(p), default=None)
        beside = road and road.line.distance(p) < road.width / 2 + 3
        found.append(lamp(p, nearest_on(road.line, p) if beside else None, rules['roads' if beside else 'paths']['kind']))
    if not place.rules['lampsOnlyMapped']:
        for road in net.big_roads: found += row(road.line, road.width / 2 + rules['roads']['aside'], rules['roads'], free, found)
        for line, t in [(l, {}) for l in net.foot_lines]:
            if line.length > 1.5 * rules['paths']['every'] and all(r.line.distance(line.interpolate(.5, normalized=True)) > 14 for r in net.big_roads): found += row(line, rules['paths']['aside'], rules['paths'], free, found)
    found += [[l['x'], l['z'], turned_to(l.get('heading', 0)), l.get('kind', rules['roads']['kind']), 0] for l in added.get('lamps', [])]
    return [beside_house(l, avoid) for l in without(found, added, 'lamp', lambda l: l[:2])]

def beside_house(lamp, avoid):
    """Spots read from photos are a few metres off; one inside a house or a drive goes to the nearest open ground"""
    p = Point(lamp[:2])
    if lamp[3].endswith('-wall') or not avoid.contains(p): return lamp
    q = shapely.ops.nearest_points(avoid.buffer(.4).boundary, p)[0]
    return [r2(q.x), r2(q.y), *lamp[2:]]

def nearest_on(line, p): return line.interpolate(line.project(p))

def lamp(p, towards, kind): return [r2(p.x), r2(p.y), round(math.atan2(towards.x - p.x, towards.y - p.y), 3) if towards else 0, kind, 0]

def row(line, aside, rule, free, standing):
    found, count = [], max(int(line.length // rule['every']), 1)
    if line.length < rule['every'] * .6: return found
    for k in range(count):
        p, d = at(line, (k + .5) * line.length / count)
        # on the other side where a house or a side road is in the way
        spots = [Point(p.x - d[1] * o, p.y + d[0] * o) for o in (aside, -aside, aside + 1, -aside - 1)]
        q = next((q for q in spots if free.contains(q)), None)
        if q and all(math.dist((q.x, q.y), l[:2]) > rule['every'] * .55 for l in standing + found): found.append(lamp(q, p, rule['kind']))
    return found

def benches(place, osm, net):
    """[x, z, angle], turned to the nearest footway unless a direction is mapped"""
    added, lines = place.corrections('added-objects', {}), unary_union(net.foot_lines or [Polygon()])
    found = []
    for _, p, t in osm.nodes:
        if t.get('amenity') != 'bench' or not place.world.contains(p): continue
        heading = t.get('direction', '')
        q = shapely.ops.nearest_points(lines, p)[0]
        found.append([r2(p.x), r2(p.y), turned_to(float(heading)) if heading.replace('.', '').isdigit() else round(math.atan2(q.x - p.x, q.y - p.y), 3)])
    found += [[b['x'], b['z'], turned_to(b.get('heading', 0))] for b in added.get('benches', [])]
    return without(found, added, 'bench', lambda b: b[:2])

def small_things(place, osm, net, blocks, hard):
    """(objects [kind, x, z, angle], solids): bins, bicycle stands, bollards, columns and playground pieces"""
    added, found, solids = place.corrections('added-objects', {}), [], []
    kinds = {**{'waste_basket': 'bin', 'bicycle_parking': 'bike-stand', 'recycling': 'recycling', 'column': 'advert-column', 'bollard': 'island-post', 'slide': 'slide', 'swing': 'swing', 'carousel': 'carousel', 'roundabout': 'carousel', 'springy': 'spring-rocker', 'playhouse': 'play-house', 'sandpit': 'log-sandbox', 'structure': 'play-towers', 'climbingframe': 'climbing-frame'}, **place.rules.get('objects', {})}
    clear = unary_union([net.drive.buffer(.2), blocks.buffer(.2)])
    lines = [r.line for r in net.roads] + net.foot_lines
    for _, p, t in osm.nodes:
        kind = next((kinds[t[k]] for k in ('amenity', 'advertising', 'barrier', 'playground') if t.get(k) in kinds and kinds[t[k]]), None)
        if not kind or not place.world.contains(p) or clear.contains(p) and kind != 'island-post': continue
        line = min(lines, key=lambda l: l.distance(p), default=None)
        q = nearest_on(line, p) if line else p
        found.append([kind, r2(p.x), r2(p.y), round(math.atan2(q.x - p.x, q.y - p.y), 3)])
    playgrounds = [g for _, g, t in osm.areas if t.get('leisure') == 'playground' and place.world.contains(g)]
    for g in playgrounds:
        # a mapped playground without mapped pieces gets the three usual ones: a guess
        if any(g.contains(Point(o[1], o[2])) for o in found) or g.area < 60: continue
        found += [[kind, r2(q.x), r2(q.y), k * 1.1] for k, (kind, q) in enumerate(zip(('slide', 'swing', 'log-sandbox'), spread(g, clear, 3)))]
    found += [[o['kind'], o['x'], o['z'], turned_to(o.get('heading', 0)), *([o['design']] if 'design' in o else [])] for o in added.get('objects', [])]
    found = without(found, added, 'object', lambda o: o[1:3])
    sizes = {'advert-column': .7, 'recycling': 1, 'kiosk': 1.5, 'slide': .8, 'swing': .8, 'carousel': .9, 'log-sandbox': 1.2, 'boulder': .45, 'cellar-slope': 1.3}
    solids = [[[r2(a), r2(b)] for a, b in list(box(x - s, z - s, x + s, z + s).exterior.coords)[:-1]] for kind, x, z, *_ in found if (s := sizes.get(kind))]
    solids += [[[r2(a), r2(b)] for a, b in list(footprint(x, z, angle, *size).exterior.coords)[:-1]] for kind, x, z, angle, *design in found if (size := granite_size(kind, *design))]
    return found, solids

def granite_size(kind, design=0):
    """Width and depth of the granite beds, boxes and wide seats, which stop a walker; see addGraniteBed in add-moscow-item.ts"""
    if kind == 'granite-bed': long = ((design or 50) % 1000) / 10; return long, min(long, 2.6) if design >= 2000 else 2.7
    return {'granite-step': (1.5, .5) if design == 1 else (2.9, 1.9), 'slat-seat': (3.5, 2) if design == 1 else (2.9, 1.5)}.get(kind)

def spread(shape, avoid, count):
    """Spots with a lot of room between each other"""
    inner = shape.difference(avoid).buffer(-2); found = []
    x0, z0, x1, z1 = shape.bounds
    spots = [p for i in range(1, 8) for j in range(1, 8) if inner.contains(p := Point(x0 + (x1 - x0) * i / 8, z0 + (z1 - z0) * j / 8))]
    while spots and len(found) < count:
        best = max(spots, key=lambda p: min((p.distance(q) for q in found), default=-p.distance(shape.centroid)))
        if found and min(best.distance(q) for q in found) < 3.5: break
        found.append(best)
    return found

def signs(place, osm, net, blocks):
    """Mapped signs that the app can draw"""
    added, found = place.corrections('added-objects', {}), []
    solid = unary_union([net.drive, blocks]).buffer(.25)
    for _, p, t in osm.nodes:
        kind = 'give-way' if t.get('highway') == 'give_way' else 'bus' if t.get('highway') == 'bus_stop' else None
        if not kind or not place.world.contains(p): continue
        road = min(net.big_roads, key=lambda r: r.line.distance(p), default=None)
        if not road or road.line.distance(p) > 12: continue
        _, d = at(road.line, road.line.project(p)); way = -1 if t.get('direction') == 'backward' else 1
        if kind == 'bus': way = 1 if (p.x - road.line.interpolate(road.line.project(p)).x) * -d[1] + (p.y - road.line.interpolate(road.line.project(p)).y) * d[0] >= 0 else -1
        base = p if kind == 'bus' and road.line.distance(p) > road.width / 2 else Point(road.line.interpolate(road.line.project(p)).x - d[1] * way * (road.width / 2 + .7), road.line.interpolate(road.line.project(p)).y + d[0] * way * (road.width / 2 + .7))
        spot = next((q for r in range(40) for a in range(8) for q in [Point(base.x + math.cos(a * math.pi / 4) * r * .5, base.y + math.sin(a * math.pi / 4) * r * .5)] if not solid.contains(q)), None)
        if spot and place.world.contains(spot): found.append([kind, r2(spot.x), r2(spot.y), round(math.atan2(-d[0] * way, -d[1] * way), 3)])
    return found + [[s['kind'], s['x'], s['z'], turned_to(s.get('heading', 0)), *([s['top']] if 'top' in s else [])] for s in added.get('signs', [])]
