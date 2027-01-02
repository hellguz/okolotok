"""Private houses of a village and what stands around them: fences, gates, sheds, beds, fruit trees, gas pipes, wooden poles. Rules and corrections: data/reference/village.json"""
import math
from random import Random
import shapely
from shapely.geometry import LineString, MultiPoint, Point, Polygon, box
from shapely.affinity import rotate, translate
from shapely.ops import linemerge, unary_union

gate_width = 4.9
# half sizes of the ground a thing needs, along the fence and away from it
sizes = {'shed': (2.2, 1.8), 'bath-house': (2.4, 3), 'greenhouse': (1.6, 3.2), 'wood-pile': (1.8, .6), 'well': (.9, .8), 'vegetable-bed': (.65, 2.5), 'water-barrel': (.35, .35), 'summer-toilet': (.8, .9),
         'fighter-monument': (5, 6), 'carrier-monument': (3.4, 2), 'octagon-fountain': (2.8, 2.8), 'chalet': (1.4, 1.2), 'barrel-canopy': (2, 2)}

def take_things(buildings, footprints, tags, rules):
    """Mapped as a building, but a thing of the kit, such as a water tower: goes out of the three lists and comes back as street objects. Call it before anything counts the buildings"""
    things = []
    for i, (kind, *more) in rules.get('replace', {}).items():
        found = [k for k, b in enumerate(buildings) if str(b['id']) == i]
        if len(found) != 1: raise ValueError(f'village.json replaces building {i}, the map has {len(found)} of it')
        middle = Polygon(buildings[found[0]]['rings'][0]['points']).centroid
        things.append([kind, r2(middle.x), r2(middle.y), *(more or [0])])
        for items in (buildings, footprints, tags): del items[found[0]]
    return things

def add_village(area, drive, rules, things):
    """Changes area in place; drive is the shape of all lanes, things come from take_things(), returns the parked cars of the yards"""
    presets, houses = rules['styles'], rules['houses']
    by_id = {str(b['id']): b for b in area['buildings']}
    area['street']['objects'] += things
    missing = [i for i in houses if i not in by_id]
    if missing: raise ValueError(f'village.json names houses that the map does not have: {missing}')
    for i, own in houses.items(): dress(by_id[i], {**presets[own['style']], **own}, drive)
    street = area['street']
    for key in ('barriers', 'objects', 'cables', 'gasPipes'): street.setdefault(key, []).extend(rules.get(key, []))
    cars = []
    blocks = unary_union([Polygon(b['rings'][0]['points']).buffer(.4) for b in area['buildings']])
    fences = unary_union([LineString(b['points']) for b in street['barriers']] or [Point(1e6, 0)])
    # yards stay 1.7 m away from the middle of these pavements
    paths = [LineString(p).buffer(.1) for p in rules.get('keepClear', [])]
    gardens = [Polygon(g['points']) for g in rules.get('gardens', [])]
    taken = [*paths, *(g.buffer(-1.5) for g in gardens)]
    fruit_kinds = {'fruitKinds': rules.get('fruitKinds', {'bird-cherry': 1})}
    for i, plot in plots_of(by_id, houses, unary_union([drive, *taken]) if taken else drive, blocks, area).items():
        yard = {**fruit_kinds, **rules['yards'][presets[houses[i]['style']].get('yard', 'plain')], **houses[i].get('yard', {})}
        fences = add_yard(area, by_id[i], plot, yard, drive, fences, cars, Random(i))
    for k, (garden, plot) in enumerate(zip(rules.get('gardens', []), gardens)): add_garden(area, plot, {**fruit_kinds, **garden}, blocks, Random(k))
    for line in rules.get('poleLines', []): add_poles(area, line, by_id, houses, drive)
    clear_trees(area, street)
    return cars

def dress(b, look, drive):
    if 'levels' in look: b['levels'] = look['levels']
    b['height'] = look.get('height', round(2.75 * b['levels'] + .15, 2)); b['style'] = 'small'
    b.update({k: look[k] for k in ('wall', 'trim', 'roofColour') if k in look})
    village = {k: v for k, v in look.items() if k not in ('style', 'levels', 'height', 'wall', 'trim', 'roofColour', 'yard', 'sure')}
    village['wall'] = look['skin']; village.pop('skin')
    if 'front' not in village: village['front'] = front_edge(b, drive)
    b['village'] = village; b['roofShape'] = 'village'

def front_edge(b, drive):
    """The long enough wall next to a lane"""
    p = b['rings'][0]['points']
    walls = [(k, LineString([p[k], p[(k + 1) % len(p)]])) for k in range(len(p))]
    longest = max(w.length for _, w in walls)
    return min((w for w in walls if w[1].length > .4 * longest), key=lambda w: w[1].interpolate(.5, True).distance(drive))[0]

def plots_of(by_id, houses, drive, blocks, area):
    """Every house with a yard gets the ground nearer to it than to the other houses, without lanes and other buildings"""
    ids = [i for i in houses if houses[i].get('yard', {}) is not None]
    shapes = {i: Polygon(by_id[i]['rings'][0]['points']) for i in ids}
    points = [(i, c) for i, s in shapes.items() for c in s.segmentize(3).exterior.coords[:-1]]
    cells = shapely.voronoi_polygons(MultiPoint([c for _, c in points]), extend_to=box(-area['halfX'], -area['halfZ'], area['halfX'], area['halfZ']))
    tree = shapely.STRtree(list(cells.geoms)); found = {}
    inside = box(-area['halfX'] + 1, -area['halfZ'] + 1, area['halfX'] - 1, area['halfZ'] - 1)
    for i, shape in shapes.items():
        own = unary_union([cells.geoms[int(tree.query(Point(c), 'intersects')[0])] for k, c in points if k == i])
        plot = shape.minimum_rotated_rectangle.buffer(houses[i].get('room', 9), join_style='mitre').intersection(own.buffer(.01)).intersection(inside)
        plot = plot.difference(drive.buffer(1.6)).difference(blocks.difference(shape.buffer(.6)).buffer(.8, join_style='mitre'))
        plot = plot.buffer(-1.5, join_style='mitre').buffer(1.5, join_style='mitre').union(shape.buffer(.8, join_style='mitre'))
        parts = [g for g in getattr(plot, 'geoms', [plot]) if g.geom_type == 'Polygon' and g.intersects(shape)]
        if parts: found[i] = Polygon(max(parts, key=lambda g: g.area).exterior).simplify(1.1)
    return found

def add_yard(area, b, plot, yard, drive, fences, cars, random):
    street, shape = area['street'], Polygon(b['rings'][0]['points'])
    ring = list(plot.exterior.coords); middle = shape.centroid
    walls = [LineString(w) for w in zip(ring, ring[1:]) if math.dist(*w) > .3]
    fronts = [w for w in walls if w.interpolate(.5, True).distance(drive) < 4.5]
    gates = [w for w in fronts or walls if w.length > gate_width + 1.2]
    gate = max(gates, key=lambda w: w.length) if gates else None
    free = plot.buffer(-.5).difference(shape.buffer(.9))
    for wall in walls:
        is_front = wall in fronts
        kind = yard['front'] if is_front else yard['side']
        rest = wall.difference(fences.buffer(.7))
        if wall is gate:
            # the gate stands towards the end that is free of the house
            s = max((gate_width / 2 + .4, wall.length - gate_width / 2 - .4, wall.length / 2), key=lambda s: wall.interpolate(s).distance(shape))
            p = wall.interpolate(s); out = outward(wall, middle)
            street['objects'].append(['yard-gate', r2(p.x), r2(p.y), angle(out), yard.get('gate', 0)])
            opening = LineString([wall.interpolate(s - gate_width / 2 + .0), wall.interpolate(s + gate_width / 2)])
            rest = rest.difference(opening.buffer(.06, cap_style='flat'))
            box_at = wall.interpolate(s - gate_width / 2 - .5 if s > wall.length / 2 else s + gate_width / 2 + .5)
            street['objects'].append(['letter-box', r2(box_at.x), r2(box_at.y), angle(out), random.randrange(3)])
            drive_in = LineString([p, (p.x - out[0] * 7, p.y - out[1] * 7)]).buffer(1.5, cap_style='flat')
            if yard.get('car') and plot.buffer(.3).contains(drive_in.buffer(-.4)) and not drive_in.intersects(shape.buffer(.3)):
                at = (p.x - out[0] * 3.6, p.y - out[1] * 3.6)
                cars.append([r2(at[0]), r2(at[1]), round(math.atan2(-out[1], -out[0]), 4), random.randrange(4), random.randrange(10)])
            free = free.difference(drive_in.buffer(.3))
            if yard.get('gas') and wall.length > gate_width + 3:
                a, e = wall.coords; inset = lambda c: [r2(c[0] - out[0] * .35), r2(c[1] - out[1] * .35)]
                street['gasPipes'].append(dict(points=[inset(a), inset(e)], gates=[[r2(p.x - out[0] * .35), r2(p.y - out[1] * .35)]]))
        for piece in getattr(rest, 'geoms', [rest]):
            if piece.geom_type != 'LineString' or piece.length < .7: continue
            barrier = dict(kind=kind, points=[[r2(x), r2(z)] for x, z in piece.coords], onDeck=0)
            colour = yard.get('frontColour' if is_front else 'sideColour')
            if colour: barrier['colour'] = colour
            street['barriers'].append(barrier)
    place_things(area, plot, shape, free, yard, random)
    return unary_union([fences, *walls])

def add_garden(area, plot, garden, blocks, random):
    """A plot drawn by hand, whose fences and gates stand in `barriers` and `objects`: only the things inside come from the rules"""
    inside = [Polygon(b['rings'][0]['points']) for b in area['buildings'] if plot.contains(Polygon(b['rings'][0]['points']).representative_point())]
    house = max(inside, key=lambda g: g.area) if inside else plot.centroid.buffer(1, cap_style='square')
    gates = unary_union([Point(o[1], o[2]).buffer(5) for o in area['street']['objects'] if o[0] == 'yard-gate'])
    place_things(area, plot, house, plot.buffer(-.6).difference(blocks.buffer(.5)).difference(gates), garden, random)

def place_things(area, plot, shape, free, yard, random):
    """Big things first, along the fences; beds stand in a row in the sun, the wood pile and the barrel at the house"""
    objects = area['street']['objects']
    x0, z0, x1, z1 = plot.bounds
    long = max(zip(shape.exterior.coords, shape.exterior.coords[1:]), key=lambda w: math.dist(*w))
    turn = math.atan2(long[1][1] - long[0][1], long[1][0] - long[0][0])
    for name in sorted(yard.get('things', []), key=lambda n: -math.prod(sizes[n.split(':')[0]])):
        kind, _, design = name.partition(':'); half_u, half_w = sizes[kind]
        best = None
        for _ in range(260):
            p = Point(random.uniform(x0, x1), random.uniform(z0, z1)); quarter = random.randrange(4 if kind != 'vegetable-bed' else 1)
            facing = -turn + quarter * math.pi / 2
            ground = ground_of(p, half_u, half_w, facing)
            if not free.contains(ground): continue
            to_house, to_fence = ground.distance(shape), ground.distance(plot.exterior)
            out = Point(p.x + math.sin(facing) * 3, p.y + math.cos(facing) * 3)
            looks_in = out.distance(shape) - p.distance(shape)
            score = to_house * .6 + to_fence if kind in ('wood-pile', 'water-barrel') else to_fence * 1.5 + looks_in * .4 - min(to_house, 8) * .3 if kind != 'vegetable-bed' else -min(to_house, 5) + to_fence * .2
            if best is None or score < best[0]: best = (score, p, facing, ground)
        if best is None: continue
        _, p, facing, ground = best
        objects.append([kind, r2(p.x), r2(p.y), round(facing, 4), *([int(design)] if design else [])])
        free = free.difference(ground.buffer(.35))
        if kind == 'vegetable-bed':
            # more beds side by side
            for k in range(1, yard.get('beds', 3)):
                q = Point(p.x + math.cos(facing) * 1.75 * k, p.y - math.sin(facing) * 1.75 * k); more = ground_of(q, half_u, half_w, facing)
                if not free.contains(more): break
                objects.append([kind, r2(q.x), r2(q.y), round(facing, 4), (int(design or 0) + k) % 4]); free = free.difference(more.buffer(.2))
    for _ in range(yard.get('fruitTrees', 0)):
        for _ in range(60):
            p = Point(random.uniform(x0, x1), random.uniform(z0, z1))
            if free.contains(p.buffer(1.3)): break
        else: continue
        height = random.uniform(3.2, 4.8)
        kind = draw_fruit_kind(yard['fruitKinds'], p)
        area['trees'].append([kind, r2(p.x), r2(p.y), r2(height), r2(height * (.48 if kind == 'apple' else .42))]); free = free.difference(p.buffer(2))

def ground_of(p, half_u, half_w, facing): return translate(rotate(box(-half_u, -half_w, half_u, half_w), -math.degrees(facing), origin=(0, 0)), p.x, p.y)

def add_poles(area, line, by_id, houses, drive):
    """Poles along a lane with four wires, a telephone cable and a branch to every house near by"""
    way, step = LineString(line['points']), line.get('every', 32)
    count = max(round(way.length / step), 1); poles = []
    taken = unary_union([Polygon(b['rings'][0]['points']).buffer(1) for b in area['buildings']] + [drive.buffer(.6)] + [Point(o[1], o[2]).buffer(3.3) for o in area['street']['objects'] if o[0] == 'yard-gate'])
    for k in range(count + 1):
        # the next free place where a lane, a gate or a house is in the way
        at = next((s for shift in range(0, 9) for s in (way.length * k / count - shift, way.length * k / count + shift) if 0 <= s <= way.length and not way.interpolate(s).within(taken)), None)
        if at is None: continue
        p, a, e = way.interpolate(at), way.interpolate(max(at - .5, 0)), way.interpolate(min(at + .5, way.length))
        d = (e.x - a.x, e.y - a.y)
        size = math.hypot(*d); d = (d[0] / size, d[1] / size)
        # u runs across the lane, where the cross arm lies
        poles.append((p, (d[1], -d[0])))
        area['street']['objects'].append([line.get('kind', 'wooden-pole'), r2(p.x), r2(p.y), angle(d), 2 if k in (0, count) else int(k % 2 == 1)])
    wires = area['street']['cables']
    for (p, u), (q, v) in zip(poles, poles[1:]):
        for s in (-.65, -.25, .25, .65): wires.append([r2(p.x + u[0] * s), r2(p.y + u[1] * s), 7.9, r2(q.x + v[0] * s), r2(q.y + v[1] * s), 7.9])
        wires.append([r2(p.x), r2(p.y), 6.12, r2(q.x), r2(q.y), 6.12])
    for i in houses:
        shape = Polygon(by_id[i]['rings'][0]['points'])
        near = min(poles, key=lambda pole: pole[0].distance(shape))
        if near[0].distance(shape) > 26: continue
        end = shape.exterior.interpolate(shape.exterior.project(near[0]))
        wires.append([r2(near[0].x), r2(near[0].y), 7.6, r2(end.x), r2(end.y), r2(min(by_id[i]['height'], 3.4) - .1)])

def clear_trees(area, street):
    """Guessed trees give way to sheds, beds, fences and gates"""
    taken = [Point(o[1], o[2]).buffer(max(sizes[o[0]]) + .3) for o in street['objects'] if o[0] in sizes] + [Point(o[1], o[2]).buffer(3.4) for o in street['objects'] if o[0] == 'yard-gate']
    taken += [Polygon(b['rings'][0]['points']).buffer(1.2) for b in area['buildings'] if b.get('village')]
    if not taken: return
    zone = unary_union(taken + [LineString(b['points']).buffer(.35) for b in street['barriers']])
    area['trees'] = [t for t in area['trees'] if not zone.contains(Point(t[1], t[2]))]

def outward(wall, middle):
    (x0, z0), (x1, z1) = wall.coords[0], wall.coords[-1]
    n = ((z1 - z0) / wall.length, -(x1 - x0) / wall.length); p = wall.interpolate(.5, True)
    return n if (p.x - middle.x) * n[0] + (p.y - middle.y) * n[1] > 0 else (-n[0], -n[1])

def angle(out): return round(math.atan2(out[0], out[1]), 4)

def r2(value): return round(float(value), 2) + 0.0

def draw_fruit_kind(shares, at):
    """Drawn from the spot, so the other things of a yard stay where they are when the shares change"""
    return Random(f'{at.x:.2f} {at.y:.2f}').choices(list(shares), list(shares.values()))[0]
