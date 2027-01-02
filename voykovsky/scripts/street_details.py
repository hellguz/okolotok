"""Small things on the ground and at the kerbs for bake-area.py: covers, drains, lights, speed bumps, gates and ramps. Mapped points come from OSM; covers and drains follow rules, because the photos show their kind but not each place."""
import math, random
from shapely.geometry import LineString, Point, box
from shapely.ops import unary_union

# seen in photos: kind, x, z, compass heading of the front. No-stopping by the avenue bridge (311902037070067), no-stopping and no-entry on the avenue (2567070303730619), both by line of sight
seen_signs = [('no-stopping', -112, 208, 157), ('no-stopping', -319, -263.5, 157), ('no-entry', -342, -251.6, 157),
    # on both sides of the tram stop, still there in 2021 (166877735349166, 3957477011015295, 348413886996231)
    ('no-entry', -65.2, -60.5, 157), ('no-entry', -56.7, -69, 157)]
# the newest photo shows no crossing sign here (867794307169617)
unseen_signs = [(-331, 236)]
# a light stands on the kerb, a gate keeps its post beside the road; both stop a walker, and so does a concrete block
solid_sizes = {'traffic-light': .3, 'lift-gate': .4, 'block': 1.4}

def is_unseen(x, z): return any(math.hypot(x - a, z - b) < 9 for a, b in unseen_signs)

def more_signs(nodes, roads, world, drive, at):
    """Signs as [kind, x, z, angle] from photos and from mapped give-way and speed-limit points"""
    found = [[k, x, z, math.atan2(math.sin(math.radians(h)), -math.cos(math.radians(h)))] for k, x, z, h in seen_signs]
    for p, t in nodes:
        kind = 'give-way' if t.get('highway') == 'give_way' else f"speed-{t.get('maxspeed')}" if t.get('traffic_sign') == 'maxspeed' else None
        if not kind or not world.contains(p): continue
        line, w, _, _, _ = min(roads, key=lambda r: r[0].distance(p)); _, d = at(line, line.project(p)); way = -1 if t.get('direction') == 'backward' else 1
        x, z = p.x - d[1] * way * (w / 2 + .7), p.y + d[0] * way * (w / 2 + .7)
        found.append([kind, x, z, math.atan2(-d[0] * way, -d[1] * way)])
    placed, kept_off = [], drive.buffer(.25)
    for kind, x, z, angle in found:
        spot = next((q for r in range(0, 40) for a in range(8) for q in [Point(x + math.cos(a * math.pi / 4) * r * .5, z + math.sin(a * math.pi / 4) * r * .5)] if not kept_off.intersects(q)), None)
        if spot and world.contains(spot): placed.append([kind, round(spot.x, 2), round(spot.y, 2), round(angle, 3)])
    return placed

def street_details(nodes, roads, foot_lines, world, drive, kerbed, avoid, on_bridge, at):
    """Details as [kind, x, z, angle], and the outlines that stop a walker"""
    details, solids, rng = [], [], random.Random(11)
    # once for the whole place: a buffer of all its streets takes a tenth of a second
    kerb_side, lane = drive.buffer(.35), drive.buffer(-.7)
    def put(kind, x, z, angle):
        details.append([kind, round(x, 2), round(z, 2), round(angle, 3)])
        half = solid_sizes.get(kind, 0) / 2
        if half: solids.append([[round(a, 2), round(b, 2)] for a, b in list(box(x - half, z - half, x + half, z + half).exterior.coords)[:-1]])
    inside = [(p, t) for p, t in nodes if world.contains(p) and not on_bridge.contains(p)]
    for p, t in inside:
        kind = 'light' if t.get('crossing') == 'traffic_signals' or t.get('highway') == 'traffic_signals' else 'bump' if t.get('traffic_calming') == 'bump' else t.get('barrier')
        if kind not in ('light', 'bump', 'lift_gate', 'block'): continue
        line, w, _, h, _ = min(roads, key=lambda r: r[0].distance(p)); near = line.distance(p) < 3
        _, d = at(line, line.project(p))
        if kind == 'block': put('block', p.x, p.y, math.atan2(*d)); continue
        if not near: continue
        if kind == 'bump':
            n = int(w); [put('bump', p.x - d[1] * (k - (n - 1) / 2), p.y + d[0] * (k - (n - 1) / 2), math.atan2(*d)) for k in range(n)]; continue
        for side in (1, -1) if kind == 'light' else (1,):
            reach = next((r / 4 for r in range(int(w * 2), 60) if not kerb_side.contains(Point(p.x - d[1] * side * r / 4, p.y + d[0] * side * r / 4))), None)
            if reach is None: continue
            x, z = p.x - d[1] * side * reach - d[0] * side * 1.9, p.y + d[0] * side * reach - d[1] * side * 1.9
            if drive.contains(Point(x, z)): x, z = p.x - d[1] * side * reach, p.y + d[0] * side * reach
            put('traffic-light' if kind == 'light' else 'lift-gate', x, z, math.atan2(-d[0] * side, -d[1] * side))
    # ramps wherever a path meets a kerb
    hits = unary_union([l.intersection(kerbed.boundary) for l in foot_lines]); ramps = [[round(g.x, 2), round(g.y, 2)] for g in getattr(hits, 'geoms', [hits]) if g.geom_type == 'Point' and world.contains(g)]
    # yellow plates before the marked crossings
    for p, t in inside:
        if t.get('highway') != 'crossing' or t.get('crossing') == 'unmarked': continue
        line, w, _, h, _ = min(roads, key=lambda r: r[0].distance(p))
        if line.distance(p) > 3 or h == 'service': continue
        _, d = at(line, line.project(p))
        for side in (1, -1):
            for k in (-1, 0, 1):
                q = next((q for r in range(0, 12) for q in [Point(p.x - d[1] * side * (w / 2 + .4 + r * .15) + d[0] * k * .6, p.y + d[0] * side * (w / 2 + .4 + r * .15) + d[1] * k * .6)] if drive.distance(q) > .45), None)
                if q and world.contains(q) and not avoid.contains(q): put('tactile', q.x, q.y, math.atan2(*d))
    shy = unary_union([avoid, on_bridge]).buffer(.6)
    for line, w, _, h, _ in roads:
        for s in range(14, int(line.length) - 4, 41):
            p, d = at(line, s + rng.uniform(-9, 9)); off = rng.choice((-.25, .22)) * w; q = Point(p.x - d[1] * off, p.y + d[0] * off)
            if world.contains(q) and not shy.intersects(q) and lane.contains(q): put('manhole', q.x, q.y, rng.uniform(0, 3))
        if h == 'service': continue
        for s in range(9, int(line.length) - 4, 34):
            for side in (1, -1):
                p, d = at(line, s); q = Point(p.x - d[1] * side * (w / 2 - .32), p.y + d[0] * side * (w / 2 - .32))
                if world.contains(q) and not shy.intersects(q) and drive.contains(q) and drive.boundary.distance(q) < .6: put('drain', q.x, q.y, math.atan2(*d))
    for line in foot_lines:
        for s in range(18, int(line.length) - 4, 63):
            p, d = at(line, s); q = Point(p.x - d[1] * .5, p.y + d[0] * .5)
            if world.contains(q) and not shy.intersects(q) and drive.distance(q) > .6: put('hatch', q.x, q.y, math.atan2(*d))
    return details, solids, ramps
