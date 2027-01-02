"""Houses beyond the edge as light solids for area.beyond.blocks: outline, eaves height, roof corners and roof faces, colours and storeys"""
import hashlib, math
import shapely
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient
from place_settings import number
from roofs import roof_of, triangles

def far_house(shape, t, seen, rules, detail):
    """One house of the map; seen is its entry in houses-measured.json. detail 0 keeps the footprint, 1 makes it a plain rectangle"""
    kind = t.get('building', 'yes'); look = look_of(shape, t, rules); own = seen or {}
    storeys = number(t.get('building:levels')) or own.get('storeys') or look['levels']
    eaves = own['eaves'] - own['base'] if own else (number(t.get('height')) or storeys * look['storey'] + look['foot'])
    outline = plain(shape) if detail or shape.area < 25 else tidy(shape)
    form = t.get('roof:shape') or own.get('shape') or roof_form(outline, kind, storeys, look)
    form = {'half-hipped': 'gabled', 'saltbox': 'gabled', 'gambrel': 'gambrel', 'round': 'gabled', 'dome': 'pyramidal'}.get(form, form)
    if form not in ('flat', 'gabled', 'hipped', 'mansard', 'gambrel', 'pyramidal', 'skillion'): form = 'gabled'
    if form == 'mansard' and look['pitches'].get('mansard') is None: form = 'hipped'
    pitch = min(own.get('pitch') or look['pitches'].get(form, 30), 60)
    if form == 'mansard': pitch = look['pitches']['mansard']
    sides = len(outline.exterior.coords) - 1
    roof, gables = [], []
    if form != 'flat':
        try: roof, gables, _ = roof_of(outline, form, pitch, [False] * sides, upper=look['pitches'].get('upper', 26), most=min(9, max(3, eaves * 1.3)))
        except (shapely.errors.GEOSException, StopIteration, ZeroDivisionError): form = 'flat'
    return solid(outline, max(eaves, 2), triples(roof), triples(gables), glazed_storeys(kind, storeys, look), wall_of(shape, t, look), cover_of(shape, t, form, look))

def solid(outline, height, roof, gables, levels, wall, cover):
    """roof and gables: triangles of (x, height above the eaves, z). Corners at the eaves are those of the outline, the others follow in ridge"""
    if not roof and outline.convex_hull.area - outline.area > .5: roof = triples(triangles(Polygon(outline.exterior), [(0, 0, 0)]))
    points = [(round(x, 1) + 0., round(z, 1) + 0.) for x, z in outline.exterior.coords[:-1]]
    points = [p for k, p in enumerate(points) if p != points[k - 1]]
    known = {(x, 0., z): k for k, (x, z) in reversed(list(enumerate(points)))}; ridge, faces = [], []
    for tri in [upwards(t) for t in roof] + gables:
        corners = [(round(x, 1) + 0., round(h, 1) + 0., round(z, 1) + 0.) for x, h, z in tri]
        if len(set(corners)) < 3: continue
        for c in corners:
            if c not in known: known[c] = len(points) + len(ridge); ridge.append([c[0], c[2], c[1]])
            faces.append(known[c])
    block = dict(height=round(height, 1), points=[list(p) for p in points], levels=levels, wall=wall)
    return {**block, 'cover': cover, **({'ridge': ridge, 'faces': faces} if faces else {})}

def upwards(tri):
    (ax, _, az), (bx, _, bz), (cx, _, cz) = tri
    return tri if (bz - az) * (cx - ax) > (bx - ax) * (cz - az) else tri[::-1]

def triples(flat): return [[tuple(flat[k + i:k + i + 3]) for i in (0, 3, 6)] for k in range(0, len(flat), 9)]

def tidy(shape): return orient(Polygon(shape.exterior).simplify(.6), 1)

def plain(shape):
    """A rectangle of the same area and direction"""
    box = shape.minimum_rotated_rectangle
    if box.geom_type != 'Polygon' or box.area < 1: return tidy(shape)
    share = math.sqrt(min(shape.area / box.area, 1))
    return orient(shapely.affinity.scale(box, share, share), 1)

def look_of(shape, t, rules):
    """Rules of the kind of house, over those for all houses"""
    kind = t.get('building', 'yes'); group = next((g for g, kinds in rules['groups'].items() if kind in kinds), None)
    if group is None: group = 'hall' if shape.area > rules['hallFrom'] else 'shed' if shape.area < rules['shedUpTo'] else rules['usual']
    levels = number(t.get('building:levels'))
    if group in ('small', 'shed') and levels and levels > 3: group = 'block'
    return {**rules['all'], **rules['looks'][group]}

def glazed_storeys(kind, storeys, look): return max(int(round(storeys)), 1) if look['hasWindows'] else 0

def roof_form(outline, kind, storeys, look):
    if storeys > look['pitchedUpTo'] or outline.area > look['pitchedLargest']: return 'flat'
    return pick(outline, look['forms'], 'form')

def wall_of(shape, t, look):
    given = t.get('building:colour', '')
    return given if len(given) == 7 and given[0] == '#' else pick(shape, look['walls'], 'wall')

def cover_of(shape, t, form, look):
    given = t.get('roof:colour', '')
    if len(given) == 7 and given[0] == '#': return given
    return pick(shape, look['flatRoofs'] if form == 'flat' else look['slates'] if t.get('roof:material') == 'slate' else look['roofs'], 'roof')

def pick(shape, choices, what):
    """The same house always gets the same choice, wherever it comes in the list"""
    c = shape.centroid
    return choices[int(hashlib.md5(f'{what} {c.x:.0f} {c.y:.0f}'.encode()).hexdigest()[:8], 16) % len(choices)]
