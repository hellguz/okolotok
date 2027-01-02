"""Deep loggias and arched attics of Кубинка-8 Nos 13 and 14 after Mapillary 310915963946186, and the roof gear and plinth vents of all fifteen blocks; adds to the plain houses and replaces none"""
import json
import math
from pathlib import Path
from random import Random
from shapely.geometry import LineString, Point, Polygon
from estate_bands import add_bands, grounds, walls as banded
from kit import Landmark, arch

blocks = json.loads((Path(__file__).parent / 'estate.json').read_text('utf8'))
attic_height = 2.9
glazings = ('white', 'white', 'white', 'brown', 'brown', 'black', 'open')

# stacks of loggias: start, depth, bays [from, to] in metres from the start, colour of the two cheeks, whether the wall steps out under it
north = [
    dict(at=0.1, deep=2.0, back=0, bays=[(0.25, 2.45)], cheeks=('ox', None)),
    dict(at=3.0, deep=3.3, back=0, bays=[(0.25, 4.3), (4.7, 7.9)], cheeks=('ox', 'ochre')),
    dict(at=16.9, deep=3.3, back=1.6, bays=[(0.2, 2.7), (3.0, 6.6)], cheeks=('ox', 'ochre')),
    dict(at=31.9, deep=3.3, back=1.6, bays=[(0.2, 3.1), (3.5, 5.9)], cheeks=('ox', 'ochre')),
    dict(at=42.7, deep=3.3, back=1.6, bays=[(0.2, 2.2), (2.6, 5.6)], cheeks=('ox', 'ochre')),
    dict(at=48.6, deep=1.7, back=0, bays=[(0.2, 2.9), (3.3, 6.0)], cheeks=(None, 'ox')),
]
east = [
    dict(at=0.1, deep=1.9, back=0, bays=[(0.25, 4.0), (4.5, 6.2)], cheeks=('brick', 'ochre')),
    dict(at=9.8, deep=1.9, back=0, bays=[(0.25, 3.5), (3.9, 6.0), (6.6, 9.2), (9.7, 13.3), (13.8, 16.9), (17.5, 20.6)], cheeks=(None, 'ochre')),
    dict(at=38.0, deep=1.9, back=0, bays=[(0.25, 2.0), (2.4, 5.4)], cheeks=(None, 'ochre')),
]
south = [
    dict(at=3.0, deep=1.9, back=0, bays=[(0.25, 3.2), (3.6, 5.6)], cheeks=('brick', 'ochre')),
    dict(at=15.5, deep=1.9, back=0, bays=[(0.25, 3.5), (3.9, 7.1), (7.5, 9.6)], cheeks=('ox', 'ochre')),
    dict(at=33.0, deep=1.9, back=0, bays=[(0.25, 2.4), (2.8, 6.2)], cheeks=('brick', 'ochre')),
    dict(at=49.0, deep=1.9, back=0, bays=[(0.25, 3.4), (3.8, 5.9)], cheeks=('brick', 'ochre')),
]


def estate():
    lm = Landmark('kubinka-8', 'Кубинка-8', [0, 0], 0, [1, 0], [])
    set_paints(lm)
    for block in blocks:
        add_roof_gear(lm, block)
        add_plinth_vents(lm, block)
        if block['no'] in banded:
            add_bands(lm, block)
        if block['no'] == 14:
            add_attic(lm, block, {5: north})
            add_stacks(lm, block, 5, north, is_flipped=True)
        if block['no'] == 13:
            add_attic(lm, block, {3: east, 10: south})
            add_stacks(lm, block, 3, east, is_flipped=False)
            add_stacks(lm, block, 10, south, is_flipped=True)
    return lm


def set_paints(lm):
    for name, skin, colour in (
        ('cream', 'tile', '#d8caa2'), ('creamPlain', 'plaster', '#dccfa9'), ('relief', 'plaster', '#cfc199'), ('ox', 'tile', '#77403a'), ('brick', 'tile', '#946a62'),
        ('ochre', 'plaster', '#c79a46'), ('ochreDark', 'plaster', '#b58a40'), ('patch', 'plaster', '#8d8b84'), ('chalk', 'plaster', '#dedace'), ('joint', 'plaster', '#55534f'),
        ('slab', 'plaster', '#8b877d'), ('dark', 'plaster', '#25262a'), ('tin', 'roofMetal', '#8c9294'), ('stackTin', 'roofMetal', '#76858f'), ('bitumen', 'plaster', '#55544f'),
        ('rust', 'plaster', '#7d4630'), ('fence', 'plaster', '#54704f'), ('sheetGrey', 'profiledSheet', '#a5a9a8'), ('sheetBrown', 'profiledSheet', '#6e5140'), ('steel', 'plaster', '#8f9493'),
        ('whitePlastic', 'plaster', '#e6e6e1'), ('brownWood', 'plaster', '#6a4630'), ('blackFrame', 'plaster', '#2d2c2b'), ('plinth', 'roughPlaster', '#77706a')):
        lm.finish(name, skin, colour)
    lm.window('white3', 'whitePlastic', [(1, 3, 1, 1, 'glass')], room='home', frame=0.06, leaf=0.05)
    lm.window('white4', 'whitePlastic', [(1, 4, 1, 1, 'glass')], room='home', frame=0.06, leaf=0.05)
    lm.window('brown3', 'brownWood', [(0.68, 4, 1, 1, 'glass'), (0.32, 4, 1, 1, 'glass')], room='home', frame=0.07, leaf=0.05, transom=0.07)
    lm.window('brown4', 'brownWood', [(1, 5, 1, 3, 'glass')], room='home', frame=0.07, leaf=0.04, bar=0.03)
    lm.window('black3', 'blackFrame', [(1, 3, 1, 1, 'glass')], room='home', frame=0.05, leaf=0.04)
    lm.window('black4', 'blackFrame', [(1, 5, 1, 1, 'glass')], room='home', frame=0.05, leaf=0.04)
    lm.data['patterns']['bars'] = [dict(path=[[0.5, 0], [0.5, 1]], radius=0.01), dict(path=[[0, 1], [1, 1]], radius=0.02), dict(path=[[0, 0.1], [1, 0.1]], radius=0.014)]


def edge_of(block, number):
    """Left and right end seen from outside"""
    ring = block['ring']
    return ring[(number + 1) % len(ring)], ring[number]


def levels_of(block):
    foot = block['base'] + 0.9
    return foot, foot + block['levels'] * block['floor'], block['base'] + block['height']


def add_stacks(lm, block, number, stacks, is_flipped):
    """Stacks count from the end that the photo shows first: the left one if flipped, else the right one"""
    left, right = edge_of(block, number)
    front = lm.front(left, right)
    along = [(right[axis] - left[axis]) / front.width for axis in (0, 1)]
    out = [-along[1], along[0]]
    rng = Random(block['id'] + number)
    for stack in stacks:
        width = stack['bays'][-1][1] + 0.25
        start = stack['at'] if is_flipped else front.width - stack['at'] - width
        bays = stack['bays'] if is_flipped else [(width - b, width - a) for a, b in reversed(stack['bays'])]
        cheeks = stack['cheeks'] if is_flipped else tuple(reversed(stack['cheeks']))
        add_stack(front, block, dict(start=start, width=width, bays=bays, cheeks=cheeks, deep=stack['deep'], back=stack['back']), rng)
        lm.solids.append([[left[axis] + along[axis] * u + out[axis] * d for axis in (0, 1)] for u, d in ((start, -0.2), (start + width, -0.2), (start + width, stack['deep']), (start, stack['deep']))])


def add_stack(front, block, stack, rng):
    start, width, deep, back = (stack[key] for key in ('start', 'width', 'deep', 'back'))
    foot, top, _ = levels_of(block)
    ground, end = block['ground'] - 0.5, start + width
    front.add('box', min=[start, ground, 0], max=[end, foot - 0.55, deep - 0.25], finish='plinth')
    if back:
        front.add('box', min=[start, foot - 0.55, 0], max=[end, top, back], finish='cream')
        for level in range(block['levels'] + 1):
            add_joint(front, [start - 0.012, start], foot + level * block['floor'], [0, back])
            add_joint(front, [end, end + 0.012], foot + level * block['floor'], [0, back])
    for side, finish in zip(('left', 'right'), stack['cheeks']):
        u0, u1 = (start, start + 0.22) if side == 'left' else (end - 0.22, end)
        front.add('box', min=[u0, ground, back], max=[u1, top + 0.1, deep + 0.05], finish=finish or 'cream')
        outer = [u0 - 0.012, u0] if side == 'left' else [u1, u1 + 0.012]
        for level in range(block['levels'] + 1):
            add_joint(front, outer, foot + level * block['floor'], [back, deep + 0.05])
        # mended joints and bare render
        for _ in range(3):
            y, d = foot + rng.uniform(0.3, top - foot - 1.2), rng.uniform(back + 0.05, max(deep - 0.9, back + 0.1))
            front.add('box', min=[outer[0], y, d], max=[outer[1], y + rng.uniform(0.25, 0.9), d + rng.uniform(0.25, 0.7)], finish=rng.choice(('chalk', 'patch', 'patch')))
    gaps = [(a[1], b[0]) for a, b in zip(stack['bays'], stack['bays'][1:])]
    for u0, u1 in gaps:
        front.add('box', min=[start + u0, ground, back], max=[start + u1, top + 0.1, deep + 0.06], finish='ochre')
    for level in range(block['levels'] + 1):
        y = foot + level * block['floor']
        front.add('box', min=[start + 0.02, y - 0.2, back], max=[end - 0.02, y, deep], finish='slab')
    front.add('box', min=[start - 0.12, top + 0.02, back - 0.1], max=[end + 0.12, top + 0.2, deep + 0.22], finish='bitumen')
    for a, b in stack['bays']:
        for level in range(block['levels']):
            add_loggia(front, [start + a, start + b], foot + level * block['floor'], dict(block=block, deep=deep, back=back, level=level), rng)


def add_loggia(front, span, y, place, rng):
    """Concrete parapet with a raised field, over it private glazing or an open loggia with a rail"""
    (u0, u1), deep, back = span, place['deep'], place['back']
    wide, head = u1 - u0, y + place['block']['floor'] - 0.2
    low = y + (0.28 if place['level'] == 0 else 0.03)
    face = deep - 0.04
    skin = rng.choice(('creamPlain',) * 7 + ('sheetGrey', 'chalk', 'sheetBrown'))
    front.add('box', min=[u0, low, face - 0.1], max=[u1, y + 1.05, face], finish=skin)
    if skin == 'creamPlain':
        fields = max(round(wide / 1.4), 1)
        for i in range(fields):
            a, b = u0 + wide * i / fields + 0.07, u0 + wide * (i + 1) / fields - 0.07
            outline = [[a + 0.14, low + 0.12], [b - 0.14, low + 0.12], [b, y + 0.92], [a, y + 0.92]]
            front.add('prism', outline=outline, d=[face, face + 0.05], finish='relief')
    if place['level'] == 0:
        front.add('box', min=[u0, place['block']['base'] + 0.35, deep - 0.3], max=[u1, y - 0.2, deep - 0.26], finish='dark')
        front.add('railing', **{'from': [u0, place['block']['base'] + 0.1, deep + 0.02], 'to': [u1, place['block']['base'] + 0.1, deep + 0.02]}, height=0.6, count=max(round(wide / 0.16), 4), pattern='bars', finish='fence')
    kind = rng.choice(glazings)
    if kind == 'open':
        front.add('box', min=[u0, y, back + 0.13], max=[u1, head, back + 0.15], finish='ochreDark')
        front.add('window', rect=[u0 + wide * 0.2, u0 + wide * 0.2 + min(1.4, wide * 0.6), y + 0.8, y + 2.2], d=back + 0.16, style='white3')
        front.add('bar', path=[[u0, y + 1.2, face - 0.05], [u1, y + 1.2, face - 0.05]], radius=0.025, sides=6, finish='rust')
        front.add('bar', path=[[u0, y + 1.75, face - 0.3], [u1, y + 1.73, face - 0.3]], radius=0.006, sides=4, finish='steel')
        return
    front.add('window', rect=[u0 + 0.01, u1 - 0.01, y + 1.05, head], d=face - 0.1, style=f"{kind}{3 if wide < 3 else 4}")
    front.add('box', min=[u0, y + 1.05, face - 0.06], max=[u1, y + 1.08, face + 0.1], finish='steel')


def add_joint(front, across, y, deep):
    front.add('box', min=[across[0], y - 0.07, deep[0]], max=[across[1], y + 0.07, deep[1]], finish='joint')


def add_attic(lm, block, stacked):
    """Ochre attic round the block: groups of arched niches over the stacks and every third bay, plain lower lengths between"""
    _, top, roof = levels_of(block)
    count = len(block['ring'])
    for number in range(count):
        left, right = edge_of(block, number)
        front = lm.front(left, right)
        if front.width < 3:
            add_plain(front, [0, front.width], [top, top + 2.1], 0)
            continue
        stacks = stacked.get(number, [])
        is_flipped = (block['no'], number) != (13, 3)
        groups = []
        for stack in stacks:
            width = stack['bays'][-1][1] + 0.25
            at = stack['at'] if is_flipped else front.width - stack['at'] - width
            pieces = max(round(width / 9), 1)
            groups += [(at + width * i / pieces, at + width * (i + 1) / pieces - (0.5 if i < pieces - 1 else 0), stack['deep']) for i in range(pieces)]
        if not stacks:
            pieces = max(round(front.width / 9), 1)
            groups = [(front.width * (i + 0.5) / pieces - 2.1, front.width * (i + 0.5) / pieces + 2.1, 0) for i in range(pieces)]
            if 12 < front.width < 16:
                groups = [(0.1, 4.2, 0), (front.width / 2 - 2, front.width / 2 + 2, 0), (front.width - 4.2, front.width - 0.1, 0)]
        groups = sorted((max(a, 0), min(b, front.width), deep) for a, b, deep in groups)
        reach = 0
        for a, b, deep in groups:
            if a - reach > 0.3:
                add_plain(front, [reach, a], [top, top + 2.1], 0)
            add_group(front, [a, b], top, deep, Random(block['id'] + number * 7 + round(a)))
            reach = b
        if front.width - reach > 0.3:
            add_plain(front, [reach, front.width], [top, top + 2.1], 0)


def add_plain(front, span, heights, deep):
    (u0, u1), (low, high) = span, heights
    front.add('box', min=[u0, low - 0.1, -0.3], max=[u1, high, deep + 0.03], finish='ochre')
    front.add('box', min=[u0, high, -0.36], max=[u1, high + 0.05, deep + 0.09], finish='tin')
    for k in range(int((u1 - u0) / 2.6)):
        u = u0 + 1.3 + k * 2.6
        front.add('box', min=[u - 0.12, high - 0.55, deep + 0.02], max=[u + 0.12, high - 0.33, deep + 0.045], finish='dark')


def add_group(front, span, top, deep, rng):
    """White panel with three or four arched niches on an ochre body that stands as far out as the loggias below"""
    u0, u1 = span
    low, high = top + (0.2 if deep else -0.1), top + attic_height
    front.add('box', min=[u0, low, -0.3], max=[u1, high, deep + 0.03], finish='ochre')
    front.add('box', min=[u0 - 0.05, high, -0.36], max=[u1 + 0.05, high + 0.06, deep + 0.2], finish='tin')
    count = max(round((u1 - u0) / 1.25), 2)
    step = (u1 - u0) / count
    holes = [arch([u0 + step * i + 0.2, u0 + step * (i + 1) - 0.2, low + 0.3, high - 0.3], step / 2 - 0.2) for i in range(count)]
    front.add('prism', outline=[[u0, low + 0.05], [u1, low + 0.05], [u1, high], [u0, high]], holes=holes, d=[deep + 0.03, deep + 0.14], finish='chalk')
    for i in range(count):
        if rng.random() < 0.2:
            front.add('box', min=[u0 + step * i + 0.2, low + 0.3, deep + 0.03], max=[u0 + step * (i + 1) - 0.2, high - 0.3 - step / 2 + 0.2, deep + 0.05], finish='patch')
    if deep:
        for u in (u0 - 0.03, u1):
            front.add('box', min=[u, low + 0.35, 0.35], max=[u + 0.03, high - 0.4, max(deep - 0.35, 0.6)], finish='chalk')


def add_roof_gear(lm, block):
    """Vent houses on the flat roofs, square sheet stacks on the metal ones, aerials on all"""
    plan, rng = Polygon(block['ring']), Random(block['id'])
    edge = plan.exterior
    _, _, roof = levels_of(block)
    left, right = max((edge_of(block, k) for k in range(len(block['ring']))), key=lambda ends: math.dist(*ends))
    turn = [(right[axis] - left[axis]) / math.dist(left, right) for axis in (0, 1)]
    spots = find_ridge(plan, block['ring'], 9.5 if block['pitch'] else 14)
    rise = math.tan(math.radians(block['pitch']))
    for k, (x, z) in enumerate(spots):
        y = roof + edge.distance(Point(x, z)) * rise
        front = lm.front([x, z], [x + turn[0], z + turn[1]])
        if block['pitch']:
            if k % 2 == 0:
                add_stack_tin(front, y, 'stackTin' if block['no'] in (1, 2, 7, 10, 11) else 'tin' if block['no'] in (4, 8, 9) else 'sheetBrown')
            else:
                add_aerial(front, y, rng)
        elif k % 2 == 0:
            add_vent_house(front, y, attic_height if block['no'] != 15 else 0.6)
        else:
            add_aerial(front, y, rng)


def find_ridge(plan, ring, step):
    """Places in the middle of the body, along lines half a body in from the long walls"""
    spots = []
    for a, b in zip(ring, ring[1:] + ring[:1]):
        length = math.dist(a, b)
        if length < 12:
            continue
        along = [(b[axis] - a[axis]) / length for axis in (0, 1)]
        for k in range(max(int(length / step), 1)):
            s = length * (k + 0.5) / max(int(length / step), 1)
            base = (a[0] + along[0] * s, a[1] + along[1] * s)
            across = LineString([(base[0] - along[1] * 30, base[1] + along[0] * 30), (base[0] + along[1] * 30, base[1] - along[0] * 30)]).intersection(plan)
            part = min(getattr(across, 'geoms', [across]), key=lambda line: line.distance(Point(base)))
            if not 8 < part.length < 27:
                continue
            middle = part.interpolate(0.5, normalized=True)
            if all(math.dist((middle.x, middle.y), other) > step * 0.7 for other in spots):
                spots.append((middle.x, middle.y))
    return spots


def add_stack_tin(front, y, finish):
    front.add('box', min=[-0.75, y - 0.9, -0.55], max=[0.75, y + 1.35, 0.55], finish=finish)
    for u in (-0.62, 0.62):
        front.add('box', min=[u - 0.04, y + 1.35, -0.4], max=[u + 0.04, y + 1.65, 0.4], finish='steel')
    front.add('box', min=[-0.95, y + 1.65, -0.75], max=[0.95, y + 1.72, 0.75], finish=finish)
    front.add('box', min=[-0.6, y + 1.72, -0.45], max=[0.6, y + 1.84, 0.45], finish=finish)


def add_vent_house(front, y, parapet):
    high = y + parapet + 1.9
    front.add('box', min=[-2, y - 0.2, -1.5], max=[2, high, 1.5], finish='ochre')
    front.add('box', min=[-2.35, high, -1.85], max=[2.35, high + 0.22, 1.85], finish='slab')
    for u in (-1.1, 0.2):
        for d0, d1 in ((1.49, 1.52), (-1.52, -1.49)):
            front.add('box', min=[u, high - 0.85, d0], max=[u + 0.9, high - 0.3, d1], finish='dark')


def add_aerial(front, y, rng):
    tall = rng.uniform(2.6, 4.2)
    front.add('bar', path=[[0, y - 0.6, 0], [0.03, y + tall, 0]], radius=0.022, sides=5, finish='steel')
    for k in range(rng.choice((4, 6, 7))):
        reach = 0.55 - k * 0.05
        front.add('bar', path=[[-reach, y + tall - 0.1, 0.16 * k - 0.4], [reach, y + tall - 0.1, 0.16 * k - 0.4]], radius=0.007, sides=4, finish='steel')
    front.add('bar', path=[[0, y + tall - 0.12, -0.5], [0, y + tall - 0.12, 0.7]], radius=0.01, sides=4, finish='steel')
    for d in (-1.4, 1.4):
        front.add('bar', path=[[0, y + tall * 0.7, 0], [d * 0.8, y - 0.3, d]], radius=0.004, sides=3, finish='steel')


def add_plinth_vents(lm, block):
    """Small barred openings of the cellar between the entrances"""
    for number in range(len(block['ring'])):
        left, right = edge_of(block, number)
        front = lm.front(left, right)
        doors = [front.width - at for edge, at in block['doors'] if edge == number]
        y = block['base'] + 0.05
        if block['no'] in grounds:
            # the ground falls along these blocks, the vents go down with it
            if number not in grounds[block['no']]:
                continue
            y = min(y, min(grounds[block['no']][number]) + 0.25)
        for k in range(int(front.width / 6.2)) if front.width > 10 else ():
            u = front.width * (k + 0.5) / int(front.width / 6.2)
            if all(abs(u - door) > 2.2 for door in doors):
                front.add('box', min=[u - 0.24, y, 0], max=[u + 0.24, y + 0.26, 0.075], finish='dark')
                front.add('box', min=[u - 0.29, y - 0.05, 0], max=[u + 0.29, y, 0.1], finish='slab')
                for bar in (-0.12, 0, 0.12):
                    front.add('box', min=[u + bar - 0.008, y, 0.07], max=[u + bar + 0.008, y + 0.26, 0.09], finish='rust')
