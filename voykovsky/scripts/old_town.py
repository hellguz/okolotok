"""Turns houses of a German old town into the data of src/world/town: style, floors, facades, steep roofs with dormers and chimneys; the rules are in data/reference/town-styles.json"""
import json, math, random, re
import shapely
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
from old_town_roof import steep_roof, height_at, corners

def add_old_town(buildings, footprints, tags, rules, skip=()):
    """Call after doors and shops are attached. buildings: as they go into area.json, changed in place; footprints: shapely polygon per building; tags: OSM tags per building; rules: town-styles.json; skip: ids of landmarks that others build"""
    houses = [k for k, b in enumerate(buildings) if b['id'] not in skip]
    tree = STRtree(footprints)
    plans = {}
    for k in houses:
        near = [j for j in tree.query(footprints[k].buffer(.3)) if j != k and footprints[j].distance(footprints[k]) < .25]
        plans[k] = plan_house(buildings[k], footprints[k], tags[k], rules, [plans[j]['wall'] for j in near if j in plans], bool(near))
        buildings[k]['height'] = r2(plans[k]['height'])
    for k in houses:
        others = [(footprints[j].buffer(.12), buildings[j]) for j in tree.query(footprints[k].buffer(1)) if j != k]
        finish_house(buildings[k], footprints[k], plans[k], others)

def r2(v): return round(float(v), 2) + 0.0

def num(v):
    found = re.match(r'[\d.]+', str(v or ''))
    return float(found[0]) if found else None

def draw(rng, chances):
    left = rng.random() * sum(chances.values())
    for name, share in chances.items():
        left -= share
        if left <= 0: return name
    return name

def between(rng, pair): return pair[0] + (pair[1] - pair[0]) * rng.random()

def pick_style(tags, levels, area, isAttached, rules, rng):
    kind, shape, street = tags.get('building', 'yes'), tags.get('roof:shape'), tags.get('addr:street')
    if kind in ('garage', 'garages', 'shed', 'roof', 'carport', 'hut') or area < 38 or levels == 1 and area < 90: return 'outbuilding'
    year = re.search(r'\d{4}', tags.get('start_date', ''))
    if year:
        style = next(name for last, name in rules['byYear'] if int(year[0]) <= last)
        return 'gruenderzeit' if style == 'villa' and isAttached else style
    if shape == 'flat': return 'modern' if levels >= 3 and area > 250 else 'postwar'
    named = next((name for name, streets in rules['byStreet'].items() if street in streets), None)
    if named: return 'gruenderzeit' if named == 'villa' and isAttached else named
    if levels >= 4: return 'gruenderzeit'
    if shape in ('hipped', 'pyramidal') and not isAttached: return 'villa'
    return draw(rng, rules['otherwise'])

def colour_of(value):
    words = dict(red='#94553f', darkgray='#55585b', darkgrey='#55585b', grey='#77797b', gray='#77797b', black='#3f4143', brown='#74503f', beige='#d6c7a4', lightgrey='#c9c9c3', gold='#d3b264', coral='#cf9078', white='#dfdcd2', green='#aab49b', yellow='#dcc68f')
    value = (value or '').split(';')[0].lower()
    return value if re.fullmatch('#[0-9a-f]{6}', value) else words.get(value)

def plan_house(b, footprint, tags, rules, beside, isAttached):
    """What the whole house shares; drawn from its number, so that it stays the same from bake to bake"""
    own = rules['houses'].get(str(b['id']), {})
    rng = random.Random(f'{b["id"]}/{b["rings"][0]["points"][0]}')
    known = int(own.get('levels') or num(tags.get('building:levels')) or 0)
    levels = known or (1 if footprint.area < 60 else 2 if footprint.area < 110 else 3)
    name = own.get('style') or pick_style(tags, levels, footprint.area, isAttached, rules, rng)
    style = rules['styles'][name]
    if not known and name in ('gruenderzeit', 'classicist'): levels = 3
    isBrick = rng.random() < style.get('brickShare', 0)
    choices = [c for c in style['brickWalls' if isBrick else 'walls'] if c not in beside] or style['walls']
    wall = own.get('wall') or colour_of(tags.get('building:colour') or tags.get('colour')) or rng.choice(choices)
    cornice = {k: r2(between(rng, style['cornice'][k])) for k in ('depth', 'height')}
    plinth = own.get('plinth') or between(rng, style['plinth'])
    window = style['window']
    skins = style['skin'] if isinstance(style['skin'], list) else [style['skin']]
    wall_skin = own.get('skin') or ('redBrick' if isBrick else rng.choice(skins))
    shape = own.get('roof') or dict(gabled='gabled', hipped='hipped', mansard='mansard', gambrel='gambrel', flat='flat', pyramidal='hipped', many='gabled', skillion='flat', double_saltbox='gabled', round='mansard').get(tags.get('roof:shape')) or ('half-hipped' if tags.get('roof:shape') == 'half-hipped' else draw(rng, style['roof']['shapes']))
    if shape == 'flat': cornice = dict(depth=max(cornice['depth'], .08), height=max(cornice['height'], .2))
    dormers = draw(rng, {k: v for k, v in style['roof']['dormers'].items() if k != 'none' or num(tags.get('roof:levels')) is None}) if num(tags.get('roof:levels')) != 0 and any(k != 'none' for k in style['roof']['dormers']) else 'none'
    slate = tags.get('roof:material') == 'slate' or colour_of(tags.get('roof:colour')) in ('#55585b', '#77797b', '#3f4143') and shape != 'flat'
    skin = 'slate' if slate else style['roof']['skin']
    skin = 'roof' if shape == 'flat' else own.get('roofSkin') or skin
    levels, floors = stack_floors(own, style, levels, plinth + cornice['height'], rng)
    roof_colour = own.get('roofColour') or colour_of(tags.get('roof:colour')) or rng.choice(style['roof']['colours'] if skin == style['roof']['skin'] else ['#5a5f66'])
    # painted cornices, belts and surrounds are lighter than the wall; stone ones of brick houses are drawn from the list
    plan = dict(name=name, style=style, wallSkin=wall_skin, levels=levels, floors=floors, plinth=plinth, height=plinth + sum(floors) + cornice['height'], wall=wall, isBrick=isBrick, trim=rng.choice(style['trims']), cornice=cornice, rng=rng, own=own,
        hasDentils=rng.random() < style['cornice']['dentils'], bay=between(rng, style['bay']), window=[r2(between(rng, window[k])) for k in ('width', 'height', 'sill')], panes=window['panes'], frame=rng.choice(window['colour']),
        surround=draw(rng, style['surround']), belts=draw(rng, style['belts']), hasQuoins=rng.random() < style['quoins'], hasBase=rng.random() < style['base'], shutters=rng.choice(style['shutterColours']) if rng.random() < style['shutters'] else '',
        plinthColour=rng.choice(style['plinthColours']), door=rng.choice(style['door']['colours']), isArched=rng.random() < style['door']['isArched'], hasCanopy=rng.random() < style['door']['hasCanopy'], hasGate=rng.random() < style['gate'],
        shape=shape, slope=math.tan(math.radians(own.get('roofSlope') or num(tags.get('roof:angle')) or between(rng, style['roof']['slope']))), skin=skin, roofColour=roof_colour, dormers=own.get('dormers', dormers), hasRoofWindows=rng.random() < style['roof']['windows'],
        gable=draw(rng, style.get('gables', {'none': 1})), opening=rng.choice(['round', 'half', 'round', 'none']), row=style['roof'].get('row', 'second'), isShopStreet=tags.get('addr:street') in rules['shopStreets'])
    # what was read from photos of this very house wins over the dice
    read = dict(trim='trim', window='window', panes='panes', frame='frame', surround='surround', belts='belts', quoins='hasQuoins', base='hasBase', plinthColour='plinthColour', door='door', isArched='isArched', hasCanopy='hasCanopy', gate='hasGate', gable='gable', opening='opening', dormerRow='row', shops='isShopStreet', dentils='hasDentils')
    unknown = own.keys() - read.keys() - {'style', 'levels', 'height', 'floors', 'wall', 'skin', 'plinth', 'roof', 'roofSlope', 'roofSkin', 'roofColour', 'dormers', 'shutters', 'heads', 'headed', 'bareRest', 'crossGable', 'dormerWidth', 'dormerAxes', 'gableFront', 'cladding', 'above', 'ground', 'about', 'source'}
    if unknown: raise ValueError(f'house {b["id"]}: town-styles.json knows no {sorted(unknown)}')
    plan.update({read[k]: v for k, v in own.items() if k in read})
    if 'shutters' in own: plan['shutters'] = own['shutters'] or ''
    return plan

def stack_floors(own, style, levels, rest, rng):
    """Levels and their heights; a measured wall height stretches them, and changes their number only where it cannot be true"""
    if own.get('floors'): return len(own['floors']), own['floors']
    ground, upper, top = (between(rng, style['floors'].get(k, style['floors']['upper'])) for k in ('ground', 'upper', 'top'))
    stack = lambda n: [ground] + [upper] * (n - 1) if n < 3 or 'top' not in style['floors'] else [ground] + [upper] * (n - 2) + [top]
    if not own.get('height'): return levels, stack(levels)
    room = max(own['height'] - rest, 2.1)
    while room / sum(stack(levels)) > 1.3: levels += 1
    while levels > 1 and room / sum(stack(levels)) < .76: levels -= 1
    return levels, [f * room / sum(stack(levels)) for f in stack(levels)]

def finish_house(b, footprint, plan, others):
    rng, style = plan['rng'], plan['style']
    walls = []
    for ring in b['rings']:
        points = ring['points']
        spans = list(zip(points, points[1:] + points[:1]))
        covered = [[beside(a, c, t, others) for t in (.06, .28, .5, .72, .94)] for a, c in spans]
        ring['party'] = [r2(min(c)) if all(c) else 0 for c in covered]
        walls.append([plan_wall(a, c, seen, bool(street), plan, others) for (a, c), seen, street in zip(spans, covered, ring['street'])])
    # letters that somebody read from a photo also tell the number of axes
    letters = plan['own'].get('ground', {})
    for k, w in enumerate(walls[0]):
        if str(k) in letters and w['kind'] != 'party': w.update(kind='street' if w['kind'] == 'plain' else w['kind'], axes=len(letters[str(k)]), read=letters[str(k)])
    outer = walls[0]
    lengths = [w['length'] for w in outer]
    free = [i for i, w in enumerate(outer) if w['kind'] != 'party' and w['kind'] != 'plain']
    main = max(free, key=lambda i: lengths[i] * (1.6 if b['rings'][0]['street'][i] else 1) * (1.15 if any(s['edge'] == i and s['ring'] == 0 for s in b['shops'] + b['doors']) else 1), default=lengths.index(max(lengths)))
    if 'main' in letters and 'read' not in outer[main]: outer[main].update(axes=len(letters['main']), read=letters['main'])
    # where only some axes of a wall have window heads: the first one from the left and their number
    for k, span in plan['own'].get('headed', {}).items(): outer[int(k)].update(headed=span, **(dict(isBare=True) if plan['own'].get('bareRest') else {}))
    # what covers a wall from a level up, and windows of a wall over the roof of its neighbour: number of axes and first level
    for k, cover in plan['own'].get('cladding', {}).items(): outer[int(k)]['cladding'] = cover
    for r, ring in enumerate(walls):
        for i, w in enumerate(ring): lay_ground_floor(w, r == 0 and i == main, [s for s in b['shops'] if (s['ring'], s['edge']) == (r, i)], [s for s in b['doors'] if (s['ring'], s['edge']) == (r, i)], plan, r == 0)
    if b['shops'] or b['doors']:
        # a house without any way in gets one towards the yard or street
        if not any('D' in w['ground'] or 'G' in w['ground'] or 'E' in w['ground'] for ring in walls for w in ring) and free and outer[main]['ground']: outer[main]['ground'] = 'D' + outer[main]['ground'][1:]
    for k, (axes, level) in plan['own'].get('above', {}).items(): outer[int(k)].update({'axes': axes, 'from': level})
    roof = plan_roof(b['rings'][0]['points'], outer, main, footprint, plan)
    b.update(style='small' if plan['name'] == 'outbuilding' else 'brick', levels=plan['levels'], wall=plan['wall'], trim=plan['trim'], brick=False, roofColour=plan['roofColour'], hipped=plan['shape'] != 'flat', look=None, sides=[], design={}, roof=roof.pop('triangles'))
    upper = plan['name'] in ('classicist', 'gruenderzeit') and plan['levels'] > 1
    heads = plan['own'].get('heads', style['heads'])
    b['town'] = dict(style=plan['name'], skin=plan['wallSkin'], frame=plan['frame'], panes=plan['panes'], plinth=dict(height=r2(plan['plinth']), colour=plan['plinthColour'], skin=style['plinthSkin']),
        floors=[r2(f) for f in plan['floors']], window=plan['window'], surround=plan['surround'], heads=['none' if heads == 'none' or level == 0 else heads if heads != 'pediments' else 'triangle' if level == 1 else 'ledge' if level < plan['levels'] - 1 or plan['levels'] < 4 else 'none' for level in range(plan['levels'])] if upper or plan['name'] == 'villa' or 'heads' in plan['own'] else ['none'] * plan['levels'],
        belts=[] if plan['belts'] == 'none' or plan['levels'] < 2 else [1] if plan['belts'] == 'first' else list(range(1, plan['levels'])), cornice={**plan['cornice'], 'hasDentils': plan['hasDentils']}, hasQuoins=plan['hasQuoins'], hasBase=plan['hasBase'], shutters=plan['shutters'],
        door=dict(colour=plan['door'], isArched=plan['isArched'], hasCanopy=plan['hasCanopy']), walls=[[{k: w[k] for k in ('kind', 'axes', 'ground', 'headed', 'isBare', 'from', 'cladding') if k in w} for w in ring] for ring in walls], roof=roof)

def beside(a, c, t, others):
    """Height of the wall top of the house that stands against one spot of a wall, 0 without one"""
    length = math.dist(a, c)
    if length < .01: return 0
    spot = Point(a[0] + (c[0] - a[0]) * t + (c[1] - a[1]) / length * .2, a[1] + (c[1] - a[1]) * t - (c[0] - a[0]) / length * .2)
    return max((o['groundTop'] + o['height'] for p, o in others if p.contains(spot)), default=0)

def plan_wall(a, c, seen, isStreet, plan, others):
    length = math.dist(a, c)
    kind = 'party' if all(seen) else 'plain' if any(seen) or length < 1.7 else 'street' if isStreet else 'yard'
    if kind == 'yard':
        # light wells and gaps between houses have no windows
        out = ((c[1] - a[1]) / length, -(c[0] - a[0]) / length)
        middle = ((a[0] + c[0]) / 2 + out[0] * .3, (a[1] + c[1]) / 2 + out[1] * .3)
        if any(p.intersects(LineString([middle, (middle[0] + out[0] * 1.6, middle[1] + out[1] * 1.6)])) for p, _ in others): kind = 'plain'
    axes = max(round(length / plan['bay']), 1) if kind in ('street', 'yard') else 0
    return dict(kind=kind, axes=axes, ground='', length=length, a=a, b=c)

def lay_ground_floor(w, isMain, shops, doors, plan, isOuter):
    """One letter per axis, seen from outside from left to right: W window, D door, G carriage gate, S shop window, E shop entrance, B wall"""
    n, rng = w['axes'], plan['rng']
    if not n: return
    if 'read' in w: w['ground'] = w['read']; return
    if plan['name'] == 'outbuilding': w['ground'] = ('G' if plan['hasGate'] and n < 5 and isMain else 'W') + ''.join(rng.choice('WBB') for _ in range(n - 1)); return
    letters = ['W'] * n
    if not isMain and w['kind'] == 'yard': letters = [rng.choice('WWWB') for _ in range(n)]
    spot = lambda s: min(max(int((1 - s['at'] / w['length']) * n), 0), n - 1)
    hasShop = bool(shops) or isMain and plan['isShopStreet'] and plan['name'] not in ('villa', 'postwar') and rng.random() < .75
    if hasShop:
        letters = ['S'] * n
        entries = sorted({spot(s) for s in shops}) or [n // 2]
        for e in entries: letters[e] = 'E' if n > 1 else 'E'
        if n >= 3: letters[0 if entries[0] != 0 and rng.random() < .6 or entries[-1] == n - 1 else n - 1] = 'D'
    elif isMain or doors:
        for d in {spot(s) for s in doors} or {0 if n < 4 and rng.random() < .5 else n // 2 if n % 2 else rng.choice([n // 2, 1 if n > 3 else 0])}: letters[d] = 'D'
        if isMain and plan['hasGate'] and n >= 4:
            side = 0 if letters[0] != 'D' and rng.random() < .5 or letters[-1] == 'D' else n - 1
            if letters[side] != 'D': letters[side] = 'G'
    w['ground'] = ''.join(letters)

def roof_outline(points, walls, tolerance=.3):
    """Few straight edges for the roof: small jogs of the wall disappear under the eaves; tells for each edge which walls lie under it"""
    spots = list(range(len(points)))
    while len(spots) > 3:
        def off(i): return Polygon([points[spots[i - 1]], points[spots[i]], points[spots[(i + 1) % len(spots)]]]).area * 2 / max(math.dist(points[spots[i - 1]], points[spots[(i + 1) % len(spots)]]), .01)
        offs = [off(i) for i in range(len(spots))]
        least = min(range(len(spots)), key=lambda i: offs[i])
        if offs[least] > tolerance: break
        spots.pop(least)
    return spots, [[(s + j) % len(points) for j in range((e - s) % len(points))] for s, e in zip(spots, spots[1:] + spots[:1])]

def plan_roof(points, walls, main, footprint, plan):
    rng, slope = plan['rng'], plan['slope']
    empty = dict(skin=plan['skin'], start=0, lines=[], gables=[], features=[], chimneys=[], isFlat=False)
    if plan['shape'] == 'flat': return {**empty, 'isFlat': True, 'triangles': rounded([v for p in corners(shapely.geometry.polygon.orient(footprint, 1)) for v in (p[0], 0, p[1])])}
    spots, under = roof_outline(points, walls)
    outline = [points[s] for s in spots]
    n = len(outline)
    lengths = [math.dist(outline[i], outline[(i + 1) % n]) for i in range(n)]
    along = [((outline[(i + 1) % n][0] - outline[i][0]) / lengths[i], (outline[(i + 1) % n][1] - outline[i][1]) / lengths[i]) for i in range(n)]
    touching = [sum(walls[k]['length'] for k in u if walls[k]['kind'] == 'party' or walls[k]['kind'] == 'plain' and walls[k]['length'] > 2) > lengths[i] * .5 for i, u in enumerate(under)]
    front = next(i for i, u in enumerate(under) if main in u) if any(main in u for u in under) else lengths.index(max(lengths))
    turn = lambda i, j: abs(along[i][0] * along[j][1] - along[i][1] * along[j][0])
    kinds = []
    for i in range(n):
        before, after = (i - 1) % n, (i + 1) % n
        isEnd = turn(before, i) > .8 and turn(i, after) > .8 and is_convex(along[before], along[i]) and is_convex(along[i], along[after])
        isShort = lengths[i] <= min(lengths[before], lengths[after]) * 1.02 and lengths[i] < 15
        if touching[i] and turn(i, front) > .7: kinds.append('gable')
        elif plan['shape'] != 'hipped' and isEnd and isShort and not (touching[before] or touching[after]): kinds.append('gable')
        else: kinds.append('eaves')
    # a photo shows the gable over the street between lower neighbours
    if plan['own'].get('gableFront'): kinds = ['gable' if turn(i, front) < .7 else 'eaves' for i in range(n)]
    # two slopes must remain
    if kinds.count('eaves') < 2: kinds = ['gable' if touching[i] and i != front else 'eaves' for i in range(n)] if n > 3 else ['eaves'] * n
    if kinds.count('eaves') < 2: kinds = ['eaves'] * n
    isMansard = plan['shape'] in ('mansard', 'gambrel')
    if isMansard:
        low = between(rng, (2.5, 2.9))
        stages = [dict(to=low, slope=between(rng, (2.3, 3.0)), end=None), dict(to=99, slope=between(rng, (.42, .6)), end=None)]
        if plan['shape'] == 'mansard':
            # free ends of a mansard roof slope as well
            kinds = ['gable' if k == 'gable' and touching[i] else 'eaves' for i, k in enumerate(kinds)]
        cap = low + 2.6
    else:
        stages = [dict(to=99, slope=slope)]
        cap = 5.2 + 1.6 * min(footprint.area / 200, 1) + slope
        if plan['shape'] == 'half-hipped':
            half = min((l for k, l in zip(kinds, lengths) if k == 'gable'), default=8) / 2 * slope
            stages = [dict(to=half * .55, slope=slope, end=None), dict(to=99, slope=slope, end=slope * 1.25)]
    overhang = .16 if isMansard else max(min(plan['cornice']['depth'] + .1, .55), .25)
    verges = [0 if touching[i] or k == 'eaves' else .16 for i, k in enumerate(kinds)]
    try: roof = steep_roof(outline, kinds, stages, cap, overhang, verges)
    except (ValueError, ZeroDivisionError, shapely.errors.GEOSException) as problem:
        print(f'roof of {len(outline)} edges kept plain: {problem}')
        roof = steep_roof(outline, ['eaves'] * n, [dict(to=99, slope=.7)], 3.5, 0)
    isFree = lambda edge: 0 <= edge < n and not touching[edge]
    lines = [dict(kind=l['kind'], points=[r2(v) for v in l['a'] + l['b']], **(dict(slope=r2(l['slope']), isFree=isFree(l['edge']), isStreet=isFree(l['edge']) and any(walls[k]['kind'] == 'street' or k == main for k in under[l['edge']])) if l['kind'] == 'eaves' else dict(isFree=isFree(l['edge'])) if l['kind'] == 'verge' else {})) for l in roof['lines']]
    gables = [lay_gable(g, outline, along, lengths, isFree(g['edge']), plan) for g in roof['gables']]
    features = [] if plan['name'] == 'outbuilding' else lay_dormers(roof, outline, along, lengths, kinds, touching, under, walls, main, plan, isMansard)
    triangles = roof['triangles']
    for f in features:
        if f.get('cutsEaves'): lines, triangles = cut_eaves(lines, triangles, f)
    return {**empty, 'start': r2(roof['start']), 'lines': lines, 'gables': gables, 'features': features, 'chimneys': [] if plan['name'] == 'outbuilding' else lay_chimneys(roof, features, plan), 'triangles': rounded(triangles)}

def cut_eaves(lines, triangles, feature):
    """Takes the overhang of the roof and its gutter away where the wall of a cross gable goes up through the eaves"""
    (x, _, z), (ox, oz), half = feature['at'], feature['out'], feature['size'][0] / 2
    spot = lambda u, d: (x + oz * u + ox * d, z - ox * u + oz * d)
    strip = Polygon([spot(-half, .01), spot(half, .01), spot(half, 1.2), spot(-half, 1.2)])
    kept, left = [], []
    for i in range(0, len(triangles), 9):
        (ax, ay, az), (bx, by, bz), (cx, cy, cz) = triangles[i:i + 3], triangles[i + 3:i + 6], triangles[i + 6:i + 9]
        flat, turn = Polygon([(ax, az), (bx, bz), (cx, cz)]), (bx - ax) * (cz - az) - (cx - ax) * (bz - az)
        if abs(turn) < 1e-6 or flat.intersection(strip).area < .001: kept += triangles[i:i + 9]; continue
        up = lambda p: ay + ((by - ay) * ((p[0] - ax) * (cz - az) - (cx - ax) * (p[1] - az)) + (cy - ay) * ((bx - ax) * (p[1] - az) - (p[0] - ax) * (bz - az))) / turn
        rest = flat.difference(strip)
        for piece in getattr(rest, 'geoms', [rest]):
            if piece.geom_type != 'Polygon' or piece.area < .001: continue
            points = corners(shapely.geometry.polygon.orient(piece, 1))
            for k in range(0, len(points), 3):
                a, b, c = points[k:k + 3]
                if ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) * turn < 0: b, c = c, b
                kept += [v for p in (a, b, c) for v in (p[0], up(p), p[1])]
    for line in lines:
        a, b = line['points'][:3], line['points'][3:]
        if line['kind'] != 'eaves' or not LineString([(a[0], a[2]), (b[0], b[2])]).intersects(strip): left.append(line); continue
        rest = LineString([(a[0], a[2]), (b[0], b[2])]).difference(strip)
        for piece in getattr(rest, 'geoms', [rest]):
            (px, pz), (qx, qz) = piece.coords[0], piece.coords[-1]
            if math.dist((px, pz), (qx, qz)) > .1: left.append({**line, 'points': [r2(v) for v in (px, a[1], pz, qx, b[1], qz)]})
    return left, kept

def rounded(values): return [r2(v) for v in values]
def is_convex(a, b): return a[0] * b[1] - a[1] * b[0] > 0

def lay_gable(gable, outline, along, lengths, isFree, plan):
    """Triangles [metres along the edge, height] around the windows of the attic"""
    i, points = gable['edge'], gable['points']
    shape = max(shapely.get_parts(Polygon(points).buffer(0)), key=lambda p: p.area)
    holes, y = [], .75
    (width, height, _), top = plan['window'], max(p[1] for p in points)
    width, height = width * .9, min(height * .85, 1.4)
    level = 0
    while isFree and plan['name'] != 'outbuilding' and y + height < top - .7:
        row = shape.intersection(LineString([(0, y + height + .35), (99, y + height + .35)]))
        if row.is_empty: break
        u0, _, u1, _ = row.bounds
        count = min(int((u1 - u0 - .5) / 1.9), 3 if level == 0 else 1)
        if count < 1: break
        step = min((u1 - u0) / count, plan['bay'])
        for k in range(count):
            u = (u0 + u1) / 2 + (k - (count - 1) / 2) * step
            holes.append((u - width / 2, u + width / 2, y, y + height))
        y += 2.7; level += 1
    wall = shape.difference(unary_union([box(a, c, b, d) for a, b, c, d in holes]))
    a, d = outline[i], along[i]
    b = (a[0] + d[0] * lengths[i], a[1] + d[1] * lengths[i])
    return dict(line=[r2(v) for v in (*a, *b)], isFree=isFree, triangles=rounded([v for p in (wall.geoms if hasattr(wall, 'geoms') else [wall]) if p.geom_type == 'Polygon' for q in corners(p) for v in q]), windows=[rounded(h) for h in holes])

def lay_dormers(roof, outline, along, lengths, kinds, touching, under, walls, main, plan, isMansard):
    found, rng = [], plan['rng']
    for face in roof['faces']:
        i = face['edge']
        if i < 0 or face['stage'] != 0 or touching[i] or lengths[i] < 4: continue
        axes = max(sum(walls[k]['axes'] for k in under[i]), 1) if len(under[i]) == 1 and walls[under[i][0]]['axes'] else max(round(lengths[i] / plan['bay']), 1)
        if plan['own'].get('crossGable', {}).get('edge', main) in under[i] and 'crossGable' in plan['own']: place_read_gable(found, face, outline[i], along[i], lengths[i], axes, plan)
        elif main in under[i] and plan['gable'] != 'none': place_gable(found, face, outline[i], along[i], lengths[i], axes, plan)
        isFront = main in under[i] or any(walls[k]['kind'] == 'street' for k in under[i])
        kind = plan['dormers'] if isFront or isMansard else 'window' if rng.random() < .5 else 'none'
        if kind == 'none' and plan['hasRoofWindows']: kind = 'window'
        if kind == 'none': continue
        slope = face['plane'][2]
        size = {'gable': (1.0, 1.15), 'segment': (1.05, 1.2), 'shed': (plan['own'].get('dormerWidth', rng.choice([1.05, 1.9, 2.6])), .95), 'eyebrow': (2.6, .62), 'window': (.78, 1.15)}[kind]
        setback = .28 if isMansard else {'eyebrow': 1.7, 'window': 1.5}.get(kind, between(rng, (.55, .95)))
        # above every second axis, or above all where the roof is an own storey
        picked = list(range(axes)) if isMansard and axes < 6 or plan['row'] == 'every' and isFront and size[0] < 1.5 else [k for k in range(axes) if (k + (axes % 2 == 0) * (k >= axes / 2)) % 2 == (1 if axes > 3 else 0)]
        if size[0] > 1.5: picked = picked[::2] if len(picked) > 2 else picked[:1] if axes > 2 else [axes // 2]
        # axes read from a photo count from the left, the edge runs the other way
        isRead = main in under[i] and 'dormerAxes' in plan['own']
        if isRead: picked = [axes - 1 - k for k in plan['own']['dormerAxes']]
        for k in picked:
            u = (k + .5) * lengths[i] / axes if len(picked) > 1 or axes < 3 or isRead else lengths[i] / 2
            place(found, face, outline[i], along[i], u, setback, kind, size, slope)
        if not isMansard and kind != 'window' and rng.random() < .3:
            for k in picked: place(found, face, outline[i], along[i], (k + .5) * lengths[i] / axes, 4.1 / math.hypot(1, slope) * 1.35, 'window', (.66, .98), slope)
    return found

def place_read_gable(found, face, start, along, length, axes, plan):
    """Cross gable as a photo shows it: `axes` holds the first one under it from the left and their number, `edge` the wall if it is not the main front; it gets flatter where the roof behind is not deep enough"""
    read = plan['own']['crossGable']
    first, count = read['axes']
    step, slope, inward = length / axes, face['plane'][2], face['inward']
    width, height = read.get('width') or count * step - .15, read.get('height', 2.2)
    u = length - (first + count / 2) * step
    spot = lambda a, d: (start[0] + along[0] * a + inward[0] * d, start[1] + along[1] * a + inward[1] * d)
    # a front that rises through the eaves may reach a little over the ridge of a lower wing behind it
    room = face['polygon'].buffer(.6 if read.get('cutsEaves') else .25)
    for share in (1, .92, .84, .76, .68, .6, .5):
        rise = read.get('rise', width * .24) * share
        back, far = height / slope + .06, (height + rise) / slope
        if not room.contains(Polygon([spot(u - width / 2, .05), spot(u + width / 2, .05), spot(u + width / 2, back), spot(u, far), spot(u - width / 2, back)])): continue
        foot = spot(u, 0)
        found.append(dict(kind='cross', at=[r2(foot[0]), 0.0, r2(foot[1])], out=[round(-inward[0], 4), round(-inward[1], 4)], slope=round(slope, 3), size=[r2(width), r2(height)], rise=r2(rise), windows=read.get('windows', count) if height else 0, opening=plan['opening'], **{k: True for k in ('isCurved', 'cutsEaves', 'isBare') if read.get(k)}))
        return
    print(f'cross gable of {width:.1f} m does not fit on the roof: {plan["own"].get("source")}')

def place_gable(found, face, start, along, length, axes, plan):
    """Cross gable flush with the middle of the front: an attic storey with windows, or only the triangle of a pediment"""
    if length < 7: return
    step = length / axes
    count = min(3 if axes % 2 and axes > 4 else 1 if axes % 2 else 4 if axes > 9 else 2, max(int(9 / step), 1))
    width, slope, inward = max(count * step - .15, 2.4), face['plane'][2], face['inward']
    for kind in ['storey', 'pediment'] if plan['gable'] == 'storey' else ['pediment']:
        height = min(plan['floors'][-1] * .84, 2.6) if kind == 'storey' else 0
        rise = width * (.42 if kind == 'storey' and width < 5 and plan['name'] == 'oldTown' else .24)
        spot = lambda a, d: (start[0] + along[0] * a + inward[0] * d, start[1] + along[1] * a + inward[1] * d)
        u, back, far = length / 2, height / slope + .06, (height + rise) / slope
        if not face['polygon'].buffer(-.03).contains(Polygon([spot(u - width / 2, .05), spot(u + width / 2, .05), spot(u + width / 2, back), spot(u, far), spot(u - width / 2, back)])): continue
        foot = spot(u, 0)
        found.append(dict(kind='cross', at=[r2(foot[0]), 0.0, r2(foot[1])], out=[round(-inward[0], 4), round(-inward[1], 4)], slope=round(slope, 3), size=[r2(width), r2(height)], rise=r2(rise), windows=count if height else 0, opening=plan['opening'] if rise > .95 else 'none'))
        return

def place(found, face, start, along, u, setback, kind, size, slope):
    """Adds a dormer or roof window if it fits on its slope"""
    inward = face['inward']
    width, height = size
    rise = height + {'gable': width * .42, 'segment': width * .2, 'shed': .25, 'eyebrow': .1, 'window': 0}[kind]
    depth = rise / (slope - (.36 if kind == 'shed' and slope > .7 else 0)) if kind != 'window' else height / math.hypot(1, slope)
    spot = lambda a, d: (start[0] + along[0] * a + inward[0] * d, start[1] + along[1] * a + inward[1] * d)
    half = width / 2 + .22
    if not face['polygon'].buffer(-.12).contains(Polygon([spot(u - half, setback), spot(u + half, setback), spot(u + half, setback + depth), spot(u - half, setback + depth)])): return
    foot = spot(u, setback)
    if any(math.dist(foot, (f['at'][0], f['at'][2])) < (width + f['size'][0]) / 2 + .25 for f in found): return
    found.append(dict(kind=kind, at=[r2(foot[0]), r2(height_at(face, foot)), r2(foot[1])], out=[round(-inward[0], 4), round(-inward[1], 4)], slope=round(slope, 3), size=[r2(width), r2(height)]))

def lay_chimneys(roof, features, plan):
    rng, found = plan['rng'], []
    ridges = sorted((l for l in roof['lines'] if l['kind'] == 'ridge' or l['kind'] == 'break' and l['a'][1] > 3.5), key=lambda l: -math.dist(l['a'], l['b']))
    for line in ridges[:2]:
        length = math.dist(line['a'], line['b'])
        if length < 1.6: continue
        spots = [.7 / length, 1 - .7 / length] if length > 9 else [rng.choice([.7 / length, 1 - .7 / length, .5])]
        for t in spots:
            if len(found) > 2: break
            at = [p + (q - p) * t for p, q in zip(line['a'], line['b'])]
            if any(math.dist((at[0], at[2]), (c['at'][0], c['at'][2])) < 1.5 for c in found): continue
            along = ((line['b'][0] - line['a'][0]) / length, (line['b'][2] - line['a'][2]) / length)
            found.append(dict(at=rounded(at), along=[round(v, 4) for v in along], size=[r2(rng.choice([.5, .62, .95, 1.3])), r2(rng.choice([.5, .55]))], height=r2(between(rng, (.8, 1.35))), skin=rng.choice(['brick', 'brick', 'plaster']), hasCap=rng.random() < .55))
    return found
