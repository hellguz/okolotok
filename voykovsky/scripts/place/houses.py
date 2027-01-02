"""Buildings from the map: footprints and their parts, floors, heights, wall and roof colours, party walls between houses that touch"""
import math
from random import Random
import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from shapely.strtree import STRtree
from facade_designs import building_keys, party, split_footprint, wall_designs
from measured import add_measured
from place_settings import number, polygons_of, r2
from roofs import roof_of

not_houses = ('roof', 'construction', 'no', 'ruins', 'carport')
roof_shapes = {'flat': 'flat', 'gabled': 'gabled', 'hipped': 'hipped', 'half-hipped': 'hipped', 'side_hipped': 'hipped', 'pyramidal': 'pyramidal', 'dome': 'pyramidal', 'onion': 'pyramidal', 'cone': 'pyramidal', 'mansard': 'mansard', 'gambrel': 'gambrel', 'skillion': 'skillion', 'round': 'gabled', 'saltbox': 'gabled', 'double_saltbox': 'gambrel', 'quadruple_saltbox': 'mansard', 'many': 'hipped'}

def read_houses(place, osm, net, terrain):
    """(buildings for area.json, their footprints, their tags)"""
    seen = dict(designs=place.corrections('facade-designs', {}), photos=place.corrections('facades', {}), roofs=place.corrections('roofs', {}).get('buildings', {}), tops=plain_tops(place.corrections('building-heights', {}).get('buildings', {})))
    seen['designs'] = seen['designs'].get('buildings', seen['designs']); seen['designs'] = floors_only(seen['designs']) if place.corrections('town-styles', None) else seen['designs']; seen['photos'] = seen['photos'].get('buildings', seen['photos'])
    pieces = with_neighbour_corners(cut_footprints(candidates(place, osm, {i for i, d in seen['designs'].items() if isinstance(d, dict) and d.get('isBuilt')}), seen['designs']))
    add_measured(place, pieces, terrain)
    levels = guess_levels(place, pieces, seen)
    avenue = unary_union([r.line for r in net.big_roads] or [Polygon()])
    buildings = [building_of(place, piece, level, seen, avenue, terrain) for piece, level in zip(pieces, levels)]
    stand_against_each_other(buildings, pieces)
    # a part of a house may have its own roof
    for b, piece in zip(buildings, pieces): put_roof(place, b, piece, {**seen['roofs'].get(str(b['id']), {}), **piece['design'].get('roof', {})})
    return buildings, [p['poly'] for p in pieces], [p['tags'] for p in pieces]

def plain_tops(heights):
    """Wall tops above the sea; records with more than the number are for reading only, their eaves come with houses-measured.json"""
    return {i: top for i, top in heights.items() if isinstance(top, (int, float))}

def floors_only(designs):
    """In an old town the kit dresses the houses and gets their window axes through house-readings.json; only the floors count here"""
    return {i: {'levels': d['levels']} if isinstance(d, dict) and 'levels' in d else {} for i, d in designs.items()}

def candidates(place, osm, built):
    # isBuilt in a design: the map still says construction, but the house stands
    found = [(i, shape, t) for i, shape, t in osm.areas if ('building' in t or 'building:part' in t) and (t.get('building') not in not_houses or str(i) in built) and t.get('building:part') not in not_houses and shape.intersects(place.world) and (number(t.get('layer'), 0) or 0) >= 0 and t.get('location') != 'underground']
    # only houses with their middle inside belong to the model, the others go to the surroundings
    found = [(i, shape, t) for i, shape, t in found if place.world.contains(shape.representative_point()) or shape.intersection(place.world).area > .3 * shape.area]
    whole = [c for c in found if 'building' in c[2]]
    return [c if 'building' in c[2] else with_parent(c, whole) for c in found]

def with_parent(part, whole):
    """A part of a house takes what it does not say from the house"""
    i, shape, t = part
    parent = next((c for c in whole if c[1].intersection(shape).area > .9 * shape.area), None)
    return (i, shape, {**{k: v for k, v in parent[2].items() if k not in ('height', 'building:levels', 'roof:levels', 'roof:height')}, **t, 'parent': str(parent[0])}) if parent else (i, shape, {'building': 'yes', **t})

def cut_footprints(found, designs):
    pieces, taken = [], []
    rank = lambda c: (-('building:part' in c[2]), -(number(c[2].get('building:levels')) or number(c[2].get('height'), 0) / 3), c[1].area)

    for i, shape, t in sorted(found, key=rank):
        near = [o for o in taken if o.intersects(shape)]
        if any(o.intersection(shape).area > .6 * shape.area for o in near): continue
        inside = [o for o in near if o.intersection(shape).area > 1]
        rest = shape.difference(unary_union(inside)).buffer(-.3, join_style='mitre').buffer(.3, join_style='mitre') if inside else shape
        for poly in polygons_of(rest, 5):
            poly = orient(shapely.remove_repeated_points(poly.simplify(.12), .15), 1)
            design = designs.get(str(i), {})
            for part, own in split_footprint(poly, design) if design.get('parts') else [(poly, design)]:
                if part.area < 5 or not part.is_valid: continue
                taken.append(part); pieces.append(dict(id=i, poly=orient(part, 1), tags=t, design=own, whole=poly))
    return pieces

def with_neighbour_corners(pieces):
    """A wall gets a corner where a neighbour's wall ends on it, so that the covered part is an edge of its own"""
    corners = [Point(c) for p in pieces for c in p['poly'].exterior.coords[:-1]]
    tree = STRtree(corners)
    for piece in pieces: piece['poly'] = Polygon(split_ring(piece['poly'].exterior, tree, corners), [split_ring(r, tree, corners) for r in piece['poly'].interiors])
    return pieces

def split_ring(ring, tree, corners, reach=.3):
    c, found = list(ring.coords), []
    for a, b in zip(c, c[1:]):
        found.append(a); wall = LineString([a, b])
        stops = sorted({round(wall.project(corners[k]), 2) for k in tree.query(wall.buffer(reach)) if corners[k].distance(wall) < reach})
        last = 0
        for s in stops:
            if s - last < .5 or wall.length - s < .5: continue
            found.append(wall.interpolate(s).coords[0]); last = s
    return found

def guess_levels(place, pieces, seen):
    """Floors from photos and tags; a house without any takes the middle of its neighbours of the same kind, else the rule"""
    rules = place.rules['defaultLevels']
    known = []
    for p in pieces:
        t, own = p['tags'], seen['roofs'].get(str(p['id']), {})
        level = p['design'].get('levels') or own.get('levels') or number(t.get('building:levels')) or (round(max(number(t['height'], 0) - number(t.get('roof:height'), 0), 2.6) / 3.1) if number(t.get('height')) else None)
        known.append(int(max(level, 1)) if level else None)
    tree, found = STRtree([p['poly'] for p in pieces]), []
    for k, (p, level) in enumerate(zip(pieces, known)):
        p['guessed'] = level is None
        if level: found.append(level); continue
        kind, small = p['tags'].get('building', 'yes'), p['poly'].area < place.rules.get('smallHouse', 0)
        near = [known[j] for j in tree.query(p['poly'].buffer(35)) if known[j] and pieces[j]['tags'].get('building', 'yes') == kind and .4 < pieces[j]['poly'].area / p['poly'].area < 2.5]
        found.append(1 if small else sorted(near)[len(near) // 2] if len(near) > 2 else rules.get(kind, rules['yes']))
    return found

def style_of(place, t, levels):
    old, kind = place.rules.get('oldTown'), t.get('building', 'yes')
    year = number((t.get('start_date') or t.get('building:start_date') or '')[:4])
    if kind in ('garage', 'garages', 'shed', 'service', 'hut', 'carport', 'house', 'detached', 'farm_auxiliary') and levels < 3 and not old or old and levels == 1: return 'small'
    if old and (not year or year < old['until']): return old['style']
    if kind in ('church', 'theatre', 'train_station', 'school', 'kindergarten', 'public', 'civic', 'hospital', 'museum', 'government'): return 'public'
    if t.get('building:material') == 'brick': return 'brick'
    if t.get('building:material') in ('panel', 'concrete') or levels >= 9: return 'panel'
    if year and year < 1957 and levels > 2: return 'stalinist'
    return 'brick' if levels > 2 else 'small'

def pick(i, values, salt): return values[Random(f'{i} {salt}').randrange(len(values))]

def hex_or(value, default): return value if value and value.startswith('#') and len(value) == 7 else default

def building_of(place, piece, levels, seen, avenue, terrain):
    i, poly, t, design, rules = piece['id'], piece['poly'], piece['tags'], piece['design'], place.rules
    photo = seen['photos'].get(str(i), {})
    style = design.get('style') or photo.get('style') or style_of(place, t, levels)
    storey = rules['storey'][style]
    piece['given'] = number(t.get('height'))
    height = design.get('height') or levels * storey + (1.0 if levels > 2 else .3) + design.get('attic', 0)
    grounds = [terrain.at(x, z) for x, z in poly.exterior.coords]
    if 'top' in piece and not design.get('height'): height = piece['top'] - max(grounds); piece['given'] = None
    if str(i) in seen['tops']: height = seen['tops'][str(i)] - max(grounds)
    colours = (t.get('building:colour') or '').split(';')
    rings = []
    for ring in (poly.exterior, *poly.interiors):
        c = list(ring.coords)[:-1]
        rings.append(dict(points=[[r2(x), r2(z)] for x, z in c], street=[int(avenue.distance(Point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) < 18) for a, b in zip(c, c[1:] + c[:1])]))
    edges = list(zip(rings[0]['points'], rings[0]['points'][1:] + rings[0]['points'][:1]))
    whole = list(zip(piece['whole'].exterior.coords, piece['whole'].exterior.coords[1:]))
    sides, rings[0]['side'] = wall_designs(edges, rings[0]['street'], whole, design)
    usual = rules.get('design', {}).get(style, {})
    name = ' '.join(filter(None, [t.get('addr:street'), t.get('addr:housenumber')])) or t.get('name', '')
    return dict(id=i, name=name, style=style, levels=levels, height=r2(height), ground=r2(min(grounds)), groundTop=r2(max(grounds)),
        wall=photo.get('wall') or hex_or(colours[0], pick(i, rules.get('wallsByKind', {}).get(t.get('building')) or rules['walls'][style], 'wall')), trim=photo.get('trim') or pick(i, rules['trims'], 'trim'), brick=style == 'brick', roofColour='#8e908e', hipped=False,
        rings=rings, look=None, part=design.get('name', ''), sides=sides, design={**usual, **{k: design[k] for k in building_keys if k in design}}, roof=[], doors=[], shops=[])

def stand_against_each_other(buildings, pieces):
    """For every edge the height up to which a neighbour covers it, 0 for a free wall"""
    grown = [p['poly'].buffer(.12) for p in pieces]
    tree = STRtree(grown)
    for k, b in enumerate(buildings):
        near = [(buildings[j], grown[j]) for j in tree.query(pieces[k]['poly'].buffer(.6)) if j != k]
        for ring in b['rings']:
            c = ring['points']
            ring['party'] = [party(a, e, near) if near and math.dist(a, e) > .05 else 0 for a, e in zip(c, c[1:] + c[:1])]

def put_roof(place, b, piece, own):
    """The roof of the tags or photos, else of the rules; a mapped total height includes it"""
    t, poly, rules = piece['tags'], piece['poly'], place.rules['roofs']
    kind = t.get('building', 'yes')
    shape = own.get('shape') or roof_shapes.get(t.get('roof:shape'))
    if not shape:
        may = (rules['pitched'] == 'all' or kind in rules['pitched']) and kind not in rules.get('flatKinds', []) and rules['smallest'] <= poly.area <= rules.get('pitchedLargest', 1e9) and b['levels'] <= rules['pitchedUpTo']
        shape = 'flat' if not may else rules['largeShape'] if poly.area > rules.get('largeFrom', 1e9) else rules['shape']
    pitch = own.get('pitch') or number(t.get('roof:angle')) or rules['pitch'].get(shape if shape != 'gambrel' else 'mansard', rules['pitch']['hipped'])
    top = b['groundTop'] + b['height']
    sides = [bool(p and p > b['groundTop'] + .55 * b['height']) for ring in b['rings'] for p in ring['party']]
    roof, gables, rise = roof_of(poly, shape, pitch, sides, knee=rules.get('knee', 2.4), upper=rules['pitch'].get('upper', 26))
    wanted = number(t.get('roof:height'))
    if wanted and rise and .3 < wanted / rise < 1.4: roof, gables, rise = ([v * wanted / rise if k % 3 == 1 else v for k, v in enumerate(part)] for part in (roof, gables, [0, rise]))
    if isinstance(rise, list): rise = rise[1]
    if piece['given'] and not piece['design'] and piece['given'] - rise > 2.2: b['height'] = r2(piece['given'] - rise)
    slate = t.get('roof:material') == 'slate'
    b['hipped'] = shape != 'flat'
    b['roofColour'] = own.get('colour') or hex_or(t.get('roof:colour'), rules.get('slate') if slate else rules['flatColour'] if shape == 'flat' else pick(b['id'], rules['colours'], 'roof'))
    b['roof'] = [round(v, 2) for v in roof + gables]
    b['roofShape'] = shape
    skin = own.get('skin') or ('slate' if slate else rules['flatSkin'] if shape == 'flat' else rules['skin'])
    if skin and skin in place.settings.get('surfaces', []): b['roofSkin'] = skin

