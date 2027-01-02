"""Shop signs, awnings, posters and boards for the model: data/reference/shop-signs.json (what stands where) and sign-designs.json, sign-posters.json (how it looks) -> public/data/signs.json and glyphs.json.
Also takes the wrongly read objects out of area.json and marks the street objects that carry their own posters, so run it after bake-area.py.
shop-walls.json holds the ground floors that are known from photos. A place without these files keeps the signs of bake-place.py and gets the letters for them.
Usage: python scripts/bake-signs.py [--place folder] [folder with the font files, data/fonts by default] [folder with extra python packages]"""
import argparse, json, math, os, sys, tempfile, zlib
from derived_place import DerivedPlace, add_place_options
parser = argparse.ArgumentParser()
add_place_options(parser)
parser.add_argument('--out', help='folder to read and write instead of public/data of the place')
parser.add_argument('fonts', nargs='?'); parser.add_argument('packages', nargs='?')
options = parser.parse_args()
if options.packages: sys.path.insert(0, options.packages)
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.basePen import BasePen
import pathops, uharfbuzz
from shapely.geometry import Polygon, Point, LineString
from shapely.strtree import STRtree

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
place_here = DerivedPlace(options.place, out=options.out, osm=options.osm)
reference, public = str(place_here.reference), str(place_here.out)
# own names on purpose: some of these fonts reserve theirs for the unchanged files
fonts = {'sans': ('golos', 700), 'mont': ('montserrat', 800), 'narrow': ('oswald', 600), 'heavy': ('russo', None), 'script': ('lobster', None), 'brush': ('pacifico', None), 'round': ('comfortaa', 700), 'serif': ('playfair', 800), 'soft': ('nunito', 900)}
# letters that the app writes itself, on doors, trains and number boards: here those that its code has always held
common = {'sans': '0123456789:–−-·%₽ ПнВтСрЧтПтСбВсОТКРЫТОЗАКРЫТОчасыработыОТ СЕБЯНАЕЖЕДНЕВНОКРУГЛОСУТОЧНОСКИДКАНОВИНКАКОФЕЦВЕТЫСВЕЖИЙХЛЕБАКЦИЯОПЛАТАКАРТОЙСДЁМАРЕНДА', 'script': 'Открыто', 'mont': 'СЕВЕРНЫЙ А.О.отпбанк'}
# other places take their words from src/place/*-words.ts and place.json, so these fonts get whole alphabets
latin = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzÄÅÖÜäåöüß'
cyrillic = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя'
marks_and_digits = ' 0123456789.,:–−-·%&€₽'
alphabets = {font: latin + cyrillic + marks_and_digits for font in ('sans', 'mont', 'round', 'narrow')}
outset = 60

def read(folder, name):
    with open(os.path.join(folder, name), encoding='utf8') as f: return json.load(f)

def read_or(name, empty):
    """A file of data/reference, or the empty value for a place that has none"""
    return {**empty, **read(reference, name)} if os.path.exists(os.path.join(reference, name)) else empty

def write(name, data):
    with open(os.path.join(public, name), 'w', encoding='utf8') as f: json.dump(data, f, ensure_ascii=False, separators=(',', ':'))

# ---------- what is written

def pick(key, options): return options[zlib.crc32(key.encode()) % len(options)]

def by_trade(item, designs):
    """Typical sign of a trade for shops known only by name"""
    name = item['text'][0] if item.get('text') else '('
    if item['kind'] == 'awning': return {'make': 'awning', 'shape': 'slope', 'back': '#8c2f28', 'look': 'guess'}
    if item['kind'] not in ('sign', 'projecting sign'): return None
    trade = designs['trades'].get(item.get('trade'), designs['trades']['other'])
    if name in designs['brands']: return {**designs['brands'][name], 'look': 'guess'}
    label = trade['name'] if name.startswith('(') else name
    if not label: return None
    back, ink = pick(item['id'], trade['looks'])
    make, font = pick(item['id'] + 'make', trade['make']), pick(item['id'] + 'font', trade['fonts'])
    # letters without a board take the stronger of the two colours
    if make == 'channel' and sum(bytes.fromhex(ink[1:])) > 560: ink = back
    row = ([[trade['mark'], ink, 'sans']] if 'mark' in trade else []) + [[label, ink, font]]
    return {'make': make, 'back': back, 'lines': [row], 'glow': pick(item['id'] + 'glow', [0, 0.35, 0.6, 0.8]), 'look': 'guess'}

def opening(text):
    """Opening hours as [from, to, days], or none"""
    if not text: return None
    if '24/7' in text: return [0, 24, 7]
    for part in text.split(';'):
        words = part.split()
        if words and '-' in words[-1] and ':' in words[-1]:
            a, b = words[-1].split(',')[0].split('-')
            return [int(a[:2]) + int(a[3:5]) / 60, int(b[:2]) + int(b[3:5]) / 60, 7 if 'Su' in text or len(words) == 1 else 5]
    return None

def wall_signs(record, designs):
    signs = []
    for item in record['items']:
        if item['id'] in designs['skip'] or item.get('wall') is None: continue
        design = designs['designs'].get(item['id']) or by_trade(item, designs)
        if not design or design['make'] == 'none': continue
        trade = design.get('window') or designs['trades'].get(item.get('trade'), {}).get('window')
        size = item['size'] if item.get('size') and item['size'][0] else [2, 0.5]
        base = {'building': item['building'], 'part': item.get('part', 1), 'edge': item['wall'], 'at': design.get('metres', item['metresAlongWall']), 'y': design.get('y', item.get('bottomToCentre')), 'size': [design.get('w', size[0]), design.get('h', size[1])], 'isPhoto': bool(item.get('newestPhoto')) or not item['id'].startswith('map-'), 'isPlaced': item['building'] not in designs['unplacedBuildings']}
        own = {key: value for key, value in design.items() if key not in ('others', 'metres', 'w', 'h', 'y')}
        signs.append({'id': item['id'], **base, **own, 'window': trade, 'hours': opening(item.get('openingHours'))})
        for other in design.get('others', []):
            signs.append({'id': f"{item['id']}-{other['step']}", **base, 'at': base['at'] + other['step'], **own, **{key: value for key, value in other.items() if key != 'step'}, 'window': None, 'hours': None})
    return signs

# ---------- ground floors known from photos

def level_at(ground, metre):
    """Height of the pavement in the frame of a reading"""
    if metre <= ground[0][0]: return ground[0][1]
    for (a, low), (b, high) in zip(ground, ground[1:]):
        if metre <= b: return low + (high - low) * (metre - a) / (b - a)
    return ground[-1][1]

def lower(part, ground):
    """The same field or opening with heights above the pavement"""
    base = level_at(ground, sum(part['at']) / 2)
    foot, head = part['y']
    result = {**part, 'y': [foot if foot is None else round(foot - base, 2), round(head - base, 2)]}
    if 'portal' in part: result['portal'] = {**part['portal'], 'high': round(part['portal']['high'] - base, 2)}
    if 'canopy' in part: result['canopy'] = {**part['canopy'], 'y': round(part['canopy']['y'] - base, 2)}
    return result

def lay_shop(shop, front):
    """Sign band, wall and openings of one shop of a row"""
    start, end = shop['at']
    low, high = front['band']
    panels = [{'at': [start, end], 'y': [low, high], 'colour': shop['band'], 'skin': 'metal', 'depth': 0.12}]
    if 'strip' in shop: panels.append({'at': [start, end], 'y': [low, low + 0.14], 'colour': shop['strip'], 'skin': 'metal', 'depth': 0.13})
    if 'wall' in shop: panels.append({'at': [start, end], 'y': [None, low], 'colour': shop['wall'], 'depth': 0.03})
    own = {key: shop[key] for key in ('frame', 'film', 'panes') if key in shop}
    holes = []
    for a, b, *kind in shop['parts']:
        is_door = kind == ['door']
        hole = {**own, 'at': [round(start + a, 2), round(start + b, 2)], 'y': [None if is_door else front['glass'][0], front['glass'][1]], 'kind': 'door' if is_door else 'window'}
        if is_door: hole.pop('film', None); hole.pop('panes', None)
        holes.append(hole)
    return panels, holes

def repeat_shops(cycle):
    """Fronts side by side until the stretch is full"""
    shops = []
    for start, end in cycle['from']:
        at, i = start, 0
        while at + cycle['shops'][i % len(cycle['shops'])]['wide'] <= end + 0.01:
            shop = cycle['shops'][i % len(cycle['shops'])]
            shops.append({**shop, 'at': [round(at, 2), round(at + shop['wide'], 2)]})
            at, i = at + shop['wide'], i + 1
    return shops

def measured_front(front, presets):
    ground = front.get('ground', [[0, 0]])
    panels, holes = list(front['panels']), [{**presets[hole['use']], **hole} for hole in front['holes']]
    for shop in front.get('shops', []) + [shop for cycle in front.get('cycle', []) for shop in repeat_shops(cycle)]:
        more_panels, more_holes = lay_shop(shop, front)
        panels += more_panels; holes += more_holes
    own = {key: front[key] for key in ('part', 'edge', 'wall', 'skin', 'frame', 'plinth', 'gallery', 'top', 'isLevel') if key in front}
    panels = [{**panel, 'y': [0 if panel['y'][0] is None else panel['y'][0], panel['y'][1]]} for panel in (lower(panel, ground) for panel in panels)]
    return {'building': str(front['building']), **own, 'panels': panels, 'holes': [{key: value for key, value in lower(hole, ground).items() if key not in ('use', 'look')} for hole in holes]}

# ---------- boards on street objects

def angle_of(x, z, curbs):
    """Side of the nearest kerb: a post stands along it with its face to the pavement"""
    best = min(curbs, key=lambda line: line.distance(Point(x, z)))
    here = best.project(Point(x, z))
    a, b = best.interpolate(max(here - 1, 0)), best.interpolate(here + 1)
    kerb = best.interpolate(here)
    dx, dz = b.x - a.x, b.y - a.y
    turned = math.atan2(-dz, dx)
    out = (math.sin(turned), math.cos(turned))
    return turned if out[0] * (x - kerb.x) + out[1] * (z - kerb.y) > 0 else turned + math.pi

def dress_windows(signs, posters):
    """Adds what sign-posters.json knows about the windows of a shop: the kind of display and the posters on the panes"""
    windows, names = posters.get('windows', {}), posters.get('windowPosters', {})
    unknown = set(windows) - {sign['id'] for sign in signs}
    if unknown: raise SystemExit(f'windows of unknown signs: {sorted(unknown)}')
    for sign in signs:
        dress = windows.get(sign['id'], {})
        lost = [name for name in dress.get('posters', []) if name not in names]
        if lost: raise SystemExit(f'no such window posters: {lost}')
        sign.update({key: dress[key] for key in ('window', 'windowReach', 'display', 'posters') if key in dress})

def boards(record, posters, area, last):
    found, left_out = [], []
    objects = area['street']['objects']
    walls = [Polygon(ring['points']) for building in area['buildings'] for ring in building['rings'] if len(ring['points']) > 2]
    tree = STRtree(walls)
    curbs = [LineString(line) for line in kerbs(area)]
    lanes = carriageways()
    # the boards and objects of the last run make room for those of this one
    objects[:] = [o for o in objects if o not in last.get('objects', [])]
    area['street']['solids'][:] = [points for points in area['street']['solids'] if points not in last.get('solids', [])]
    solids = [Polygon(points) for points in area['street']['solids']]
    own_solids = []
    def is_free(x, z, radius):
        place = Point(x, z).buffer(radius)
        return not any(walls[i].intersects(place) for i in tree.query(place)) and not any(solid.intersects(place) for solid in solids) and all(line.distance(Point(x, z)) > radius for line in curbs)
    def on_road(x, z, radius): return any(lane.intersects(Point(x, z).buffer(radius)) for lane in lanes)
    def beside_road(x, z, radius):
        # a place read from a photo is only right to a few metres, so a board that lands on the lanes moves to the nearest free ground
        if not on_road(x, z, radius): return x, z
        steps = ((x + math.cos(turn * math.pi / 8) * far, z + math.sin(turn * math.pi / 8) * far) for far in range(1, 25) for turn in range(16))
        return next((place for place in steps if not on_road(*place, radius) and is_free(*place, radius)), (x, z))
    def add_solid(x, z, angle, half, deep):
        right, out = (math.cos(angle), -math.sin(angle)), (math.sin(angle), math.cos(angle))
        own_solids.append([[round(x + right[0] * u + out[0] * w, 2), round(z + right[1] * u + out[1] * w, 2)] for u, w in ((-half, -deep), (half, -deep), (half, deep), (-half, deep))])
        area['street']['solids'].append(own_solids[-1])
    wrong = place_here.derived.get('signs', {}).get('wrongObjects', [])
    objects[:] = [o for o in objects if not any(o[:len(one)] == one for one in wrong)]
    # where an object ended up, by the place its boards ask for
    placed = {}
    for board in posters['boards']:
        own = {key: value for key, value in board.items() if key not in ('on', 'at', 'design', 'place', 'source', 'fixed', 'look', 'photo', 'note', *(('hung', 'guess') if 'source' in board else ()))}
        if 'at' in board:
            x, z, angle = board['at']
            # hangs on a wall or railing: neither moves nor stands in the way
            if board.get('fixed'): found.append({**own, 'x': x, 'z': z, 'angle': angle}); continue
            # a hung board has a measured place on a wall, a fence, a mast or a platform and needs no free ground
            if not board.get('hung') and board['id'] not in ('stele-sao', 'gantry-north'):
                x, z = (round(value, 2) for value in beside_road(x, z, max(0.6, board['size'][0] / 2 + 0.2)))
                if not is_free(x, z, 0.4): left_out.append(board['id']); continue
                add_solid(x, z, angle, board['size'][0] / 2 if board.get('structure') else 0.06, 0.12)
            found.append({**own, 'x': x, 'z': z, 'angle': angle}); continue
        kind, x, z = board['on']
        near = placed.get((kind, x, z)) or next((o for o in objects if o[0] == kind and math.hypot(o[1] - x, o[2] - z) <= 1), None)
        if not near:
            place, deep = (kind, x, z), 0.65 if kind == 'billboard' else 1.8
            x, z = (round(value, 2) for value in beside_road(x, z, deep))
            if not is_free(x, z, deep): left_out.append(board['id']); continue
            angle = 0.401 if kind == 'billboard' else math.radians(180 - 335) if board['id'] == 'bus-pressa' else angle_of(x, z, curbs) + math.pi
            near = [kind, x, z, round(angle, 3), -10]
            objects.append(near)
            placed[place] = near
            add_solid(x, z, angle, *((0.6, 0.6) if kind == 'billboard' else (1.75, 1.35)))
        # below zero: the object has own boards, which design says its colour
        near[4:] = [board.get('design', -10)]
        found.append({**own, 'x': near[1], 'z': near[2], 'angle': near[3]})
    for item in record['items']:
        if item['kind'] != 'notice board' or item['id'] == 'n2-uprava-board' or 'cityPost' not in posters: continue
        x, z = (round(value, 2) for value in beside_road(*item['position'], 0.7))
        if not is_free(x, z, 0.55): left_out.append(item['id']); continue
        angle = angle_of(x, z, curbs)
        found.append({'id': item['id'], **posters['cityPost'], 'x': x, 'z': z, 'angle': round(angle, 3)})
        add_solid(x, z, angle, 0.55, 0.1)
    return found, left_out, own_solids, list(placed.values())

def carriageways():
    """Lanes for cars with the same widths as in bake-parked-cars.py"""
    widths = dict(primary=14, primary_link=7, secondary=7, secondary_link=5, tertiary=7, tertiary_link=5, residential=6.5, living_street=6, unclassified=6, service=4.2)
    lanes = []
    for way in place_here.elements():
        tags = way.get('tags', {})
        if way['type'] != 'way' or tags.get('highway') not in widths or str(tags.get('layer', '0')).startswith('-'): continue
        points = [place_here.local(p) for p in way['geometry'] if p]
        wide = float(tags['lanes']) * 3.4 + .6 if tags.get('lanes', '').isdigit() else widths[tags['highway']]
        if len(points) > 1: lanes.append(LineString(points).buffer(wide / 2))
    return lanes

def kerbs(area):
    return [line['points'] if isinstance(line, dict) else line for line in area['curbs']]

# ---------- outlines of the letters

class Flat(BasePen):
    """Turns curves into short straight pieces"""
    def __init__(self, glyphs): super().__init__(glyphs); self.contours = []
    def _moveTo(self, p): self.contours.append([p])
    def _lineTo(self, p): self.contours[-1].append(p)
    def _curveToOne(self, b, c, d): self._bend([self.contours[-1][-1], b, c, d])
    def _qCurveToOne(self, b, c): self._bend([self.contours[-1][-1], b, c])
    def _bend(self, points):
        size = sum(math.dist(p, q) for p, q in zip(points, points[1:]))
        off = max(math.dist(points[i], [(points[0][k] + points[-1][k]) / 2 for k in (0, 1)]) for i in range(1, len(points) - 1))
        steps = max(2, min(7, round(math.sqrt(size * min(1, off / (size + 1) * 2.5)) / 6)))
        for i in range(1, steps + 1):
            t, row = i / steps, points
            while len(row) > 1: row = [((1 - t) * p[0] + t * q[0], (1 - t) * p[1] + t * q[1]) for p, q in zip(row, row[1:])]
            self.contours[-1].append(row[0])

def flatten(path, scale):
    pen = Flat(None)
    path.draw(pen)
    result = []
    for contour in pen.contours:
        points = []
        for x, y in contour:
            p = [round(x * scale), round(y * scale)]
            if not points or p != points[-1]: points.append(p)
        if len(points) > 1 and points[0] == points[-1]: points.pop()
        # points on a straight line add nothing
        points = [p for i, p in enumerate(points) if abs((p[0] - points[i - 1][0]) * (points[(i + 1) % len(points)][1] - p[1]) - (p[1] - points[i - 1][1]) * (points[(i + 1) % len(points)][0] - p[0])) > 3]
        if len(points) > 2: result.append([v for p in points for v in p])
    return result

def bake_font(folder, key, characters, temporary):
    file, weight = fonts[key]
    font = TTFont(os.path.join(folder, file + '.ttf'))
    if weight: font = instantiateVariableFont(font, {'wght': weight})
    path = os.path.join(temporary, f'baked-{key}.ttf')
    font.save(path)
    glyphs, cmap, scale = font.getGlyphSet(), font.getBestCmap(), 1000 / font['head'].unitsPerEm
    shaper = uharfbuzz.Font(uharfbuzz.Face(uharfbuzz.Blob(font_bytes(path))))
    result, missing = {}, []
    for character in sorted(characters):
        if ord(character) not in cmap: missing.append(character); continue
        name = cmap[ord(character)]
        outline = pathops.Path()
        glyphs[name].draw(outline.getPen(glyphSet=glyphs))
        outline.simplify(fix_winding=True)
        result[character] = [round(glyphs[name].width * scale), flatten(outline, scale)]
    pairs = {}
    for a in result:
        for b in result:
            if not (a.isalpha() and b.isalpha()): continue
            buffer = uharfbuzz.Buffer(); buffer.add_str(a + b); buffer.guess_segment_properties(); uharfbuzz.shape(shaper, buffer, {'liga': False, 'calt': False})
            gap = round((buffer.glyph_positions[0].x_advance - glyphs[cmap[ord(a)]].width) * scale) if len(buffer.glyph_positions) == 2 else 0
            if abs(gap) > 14: pairs[a + b] = gap
    cap = max(p for c in result.get('Н', result.get('H'))[1] for p in c[1::2])
    return {'cap': cap, 'glyphs': result, 'pairs': pairs}, missing

def font_bytes(path):
    with open(path, 'rb') as f: return f.read()

def ring(x, y, r, steps=28, turn=1): return [round(v) for i in range(steps) for v in (x + r * math.cos(turn * 2 * math.pi * i / steps), y + r * math.sin(turn * 2 * math.pi * i / steps))]

def bar(points): return [round(v) for p in points for v in p]

def slanted(points, x): return bar([(x + a + b * .3, b) for a, b in points])

def marks():
    """Own simple signs beside the letters, 700 high like capitals"""
    heart = []
    for i in range(36):
        t = 2 * math.pi * i / 36
        heart.append((360 + 21 * 16 * math.sin(t) ** 3, 390 + 21 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))))
    heart.reverse()
    cross = [(240, 0), (460, 0), (460, 240), (700, 240), (700, 460), (460, 460), (460, 700), (240, 700), (240, 460), (0, 460), (0, 240), (240, 240)]
    small = [(300, 170), (400, 170), (400, 300), (530, 300), (530, 400), (400, 400), (400, 530), (300, 530), (300, 400), (170, 400), (170, 300), (300, 300)]
    stripes = [bar([(x, y), (x + 520, y), (x + 580, y + 150), (x + 60, y + 150)]) for x, y in ((0, 0), (90, 270), (180, 540))]
    arrow = [(0, 290), (420, 290), (420, 130), (720, 350), (420, 570), (420, 410), (0, 410)]
    # the metro letter, and simplified marks of chains: a tick alone, in a ring and in a heart, a flower, a skewer of meat, slanted DHL between lines
    metro = [(-1, 0), (-.27, 0), (-.27, .14), (-.37, .14), (-.25, .42), (0, .03), (.25, .42), (.37, .14), (.27, .14), (.27, 0), (1, 0), (1, .14), (.85, .14), (.4, 1), (0, .52), (-.4, 1), (-.85, .14), (-1, .14)]
    tick = [(300, 120), (700, 620), (640, 680), (300, 290), (120, 440), (60, 370)]
    turns = [-i * math.tau / 60 for i in range(60)]
    flower = [(350 + (250 + 100 * math.cos(5 * a)) * math.sin(a), 350 + (250 + 100 * math.cos(5 * a)) * math.cos(a)) for a in turns]
    skewer = [(250 + 230 * math.cos(i * math.pi / 12), 350 + 350 * math.sin(i * math.pi / 12)) for i in range(24)]
    cuts = [[(110, y), (390, y + 90), (390, y + 130), (110, y + 40)][::-1] for y in (110, 250, 390, 510)]
    letter_d, hole_d = [(0, 0), (430, 0), (580, 170), (580, 560), (470, 700), (0, 700)], [(190, 170), (190, 530), (370, 530), (400, 490), (400, 220), (350, 170)]
    letter_h = [(0, 0), (180, 0), (180, 270), (350, 270), (350, 0), (530, 0), (530, 700), (350, 700), (350, 430), (180, 430), (180, 700), (0, 700)]
    letter_l = [(0, 0), (440, 0), (440, 170), (180, 170), (180, 700), (0, 700)]
    lines = [slanted([(0, y), (380, y), (380, y + 60), (0, y + 60)], x) for x in (0, 2200) for y in (0, 110, 220)]
    return {
        'Ⓜ': [880, [bar([(440 + 420 * x, 700 * y) for x, y in metro])]],
        '✔': [740, [bar(tick)]], '☑': [760, [ring(380, 350, 370), ring(380, 350, 300, turn=-1), bar([(150 + x * .62, 120 + y * .62) for x, y in tick])]],
        '❤': [740, [bar(heart), bar([(130 + x * .6, 165 + y * .62) for x, y in reversed(tick)])]], '✿': [720, [bar(flower), ring(350, 350, 75, turn=-1)]], '♨': [520, [bar(skewer), *[bar(cut) for cut in cuts]]], '➠': [2800, [*lines, slanted(letter_d, 440), slanted(hole_d, 440), slanted(letter_h, 1080), slanted(letter_l, 1680)]],
        '♥': [720, [bar(heart)]], '✚': [700, [bar(cross)]], '●': [700, [ring(350, 350, 340)]], '◆': [640, [bar([(320, 0), (640, 350), (320, 700), (0, 350)])]],
        '⊕': [760, [ring(380, 350, 370), ring(380, 350, 300, turn=-1), [v + (30 if i % 2 == 0 else 0) for i, v in enumerate(bar(small))]]],
        '◉': [760, [ring(380, 350, 370), ring(380, 350, 290, turn=-1), ring(380, 350, 170)]], '▲': [700, [bar([(0, 0), (700, 0), (350, 700)])]],
        '≋': [800, stripes], '→': [740, [bar(arrow)]],
        '☺': [760, [ring(380, 350, 370), ring(380, 350, 310, turn=-1), ring(260, 440, 45, 12), ring(500, 440, 45, 12), bar([(180, 300), (240, 200), (380, 150), (520, 200), (580, 300), (510, 300), (470, 245), (380, 215), (290, 245), (250, 300)])]],
    }

def outline_ring(glyph):
    """The same letter grown on all sides, for a coloured rim"""
    path = pathops.Path()
    pen = path.getPen()
    for contour in glyph[1]:
        points = list(zip(contour[::2], contour[1::2]))
        pen.moveTo(points[0]); [pen.lineTo(p) for p in points[1:]]; pen.closePath()
    grown = pathops.Path(path)
    grown.stroke(outset * 2, pathops.LineCap.ROUND_CAP, pathops.LineJoin.ROUND_JOIN, 4)
    grown.convertConicsToQuads()
    return [glyph[0], flatten(pathops.op(path, grown, pathops.PathOp.UNION), 1)]

def cover_names(area, covers):
    """Takes the general shop names off the houses where boards read from photos hang in their place; covers gives the names by the id of the house"""
    for building in area['buildings']:
        names = covers.get(str(building['id']), [])
        for shop in building['shops']:
            if shop['name'] in names: shop['name'] = ''
        for side in building['sides']:
            if side.get('letters') and side['letters']['text'] in names: del side['letters']
            if 'names' in (side.get('shops') or {}): side['shops']['names'] = ['' if name in names else name for name in side['shops']['names']]

def main():
    record, area = read_or('shop-signs.json', {'items': []}), read(public, 'area.json')
    designs = read_or('sign-designs.json', {'skip': [], 'designs': {}, 'trades': {}, 'brands': {}, 'unplacedBuildings': [], 'shopFronts': []})
    posters = read_or('sign-posters.json', {'boards': []})
    # landmarks built piece by piece carry their own letters
    replaced = {str(area['buildings'][i]['id']) for i in area['street'].get('replaced', [])}
    from landmark_signs import landmark_signs
    on_landmarks = landmark_signs([item for item in record['items'] if str(item.get('building')) in replaced], designs['designs'])
    record['items'] = [item for item in record['items'] if str(item.get('building')) not in replaced]
    walls = wall_signs(record, designs)
    dress_windows(walls, posters)
    known = {}
    for building in area['buildings']: known.setdefault(str(building['id']), []).append([len(ring['points']) for ring in building['rings']][0])
    lost = [s['id'] for s in walls if s['part'] > len(known.get(s['building'], [])) or s['edge'] >= known[s['building']][s['part'] - 1]]
    walls = [s for s in walls if s['id'] not in lost]
    for front in designs['shopFronts']:
        for building in area['buildings']:
            if building['id'] != front['building'] or len(building['sides']) <= front['side'] or 'shops' not in building['sides'][front['side']]: continue
            side = building['sides'][front['side']]
            side['shops'].update(front['shops'])
            if 'base' in front: side['base'] = front['base']; side.setdefault('baseSkin', 'grooved')
    cover_names(area, posters.get('covers', {}))
    last = read(public, 'signs.json') if os.path.exists(os.path.join(public, 'signs.json')) else {}
    free, left_out, own_solids, own_objects = boards(record, posters, area, last)
    if not posters['boards']:
        # boards of bake-place.py, such as the name of a station, stay as they are
        free = [board for board in last.get('boards', []) if not board['id'].startswith('street-name-')] + free
    elif 'keepsPlaceBoards' in posters:
        # beside posters of its own the place keeps the boards of bake-place.py with these beginnings of the id; a poster with the same id replaces one
        own_ids = {board['id'] for board in posters['boards']}
        free = [board for board in last.get('boards', []) if board['id'].startswith(tuple(posters['keepsPlaceBoards'])) and board['id'] not in own_ids] + free
    if place_here.language == 'de':
        from street_name_plates import street_name_plates
        free += street_name_plates(place_here, area)
        from finger_posts import finger_boards
        free += finger_boards(read_or('finger-posts.json', {'posts': []})['posts'])
    free += on_landmarks
    window_posters = {name: {key: poster[key] for key in ('size', 'at', 'art')} for name, poster in posters.get('windowPosters', {}).items()}
    shop_walls = read_or('shop-walls.json', {'presets': {}, 'fronts': [], 'mansards': []})
    write('signs.json', {'walls': walls, 'boards': free, 'solids': own_solids, 'objects': own_objects, 'fronts': [measured_front(front, shop_walls['presets']) for front in shop_walls['fronts']], 'mansards': [{**{key: value for key, value in mansard.items() if key != 'source'}, 'building': str(mansard['building'])} for mansard in shop_walls['mansards']], **({'windowPosters': window_posters} if window_posters else {})})
    write('area.json', area)
    used = {key: set() for key in fonts}
    for font, letters in (common if place_here.is_home else alphabets).items(): used[font] |= set(letters)
    for sign in walls:
        for row in sign.get('lines', []):
            for text, _, font in row: used[font] |= set(text)
    for board in [*free, *window_posters.values()]:
        for shape in board['art']:
            if shape[0] == 't': used[shape[6]] |= set(shape[1])
    own, baked, missing = marks(), {}, {}
    folder = options.fonts or os.path.join(root, 'data', 'fonts')
    for key, characters in used.items():
        with tempfile.TemporaryDirectory() as temporary: baked[key], lack = bake_font(folder, key, characters | {'Н'} - set(own), temporary)
        baked[key]['glyphs'].update({c: own[c] for c in characters if c in own})
        lack = [c for c in lack if c not in own]
        if lack: missing[key] = lack
    for sign in walls:
        if 'outline' not in sign: continue
        for row in sign['lines']:
            for text, _, font in row:
                rims = baked[font].setdefault('rims', {})
                for c in text: rims[c] = outline_ring(baked[font]['glyphs'][c])
    write('glyphs.json', baked)
    print(f"{len(walls)} wall signs ({sum(not s['isPlaced'] for s in walls)} not placed yet), {len(free)} boards; left out: {left_out}; no such wall: {lost}; missing letters: {missing}")

if __name__ == '__main__': main()
