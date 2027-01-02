"""Glazed balcony bands, stairwell strips and concrete porches of Кубинка-8 Nos 7, 8 and 9 after the open photos 1222697, 1222570, 1222993 and 1224831; estate.py calls it"""
import math
from random import Random

# bays of every wall from left to right seen from outside: S glazed bay of a band, W window, d stairwell with its door, . blank; facade-designs.json repeats them with . for S
walls = {
    9: {1: 'SWWSWSWSSWWWSWWWSSWSWS', 2: 'SWSWSSWWWSWWWSSWSWS', 4: 'SdWSWdSWWSWSdSW', 5: 'WSdSWWWSdSWWSWSdSW'},
    8: {1: 'WSSWWWSSWWSSW', 2: 'SSWWWWSS', 3: 'WSSW', 4: 'SWWSSWWS', 6: 'WSSdSSW', 7: 'WW', 8: 'WSSdSSW', 9: 'WWSdSWWSWSdSW', 11: 'SSWWSSSWWSS', 12: 'WWSdSWWWSSWW'},
    7: {0: 'SSWWSWWSSSSWWWSSWWSWWWSS', 1: '.SSWdWSSSSdWSSWSdSWWSSWdWSS', 3: 'SSWWdWSSSWWdWSSSSWWdWSS', 4: 'SSWWdWSSSWdWSSSWWdW'},
}
# height of the ground at the start and the end of every edge, read from the terrain of the place
grounds = {
    9: {1: (4.8, 8.8), 2: (8.8, 6.9), 4: (6.3, 7.8), 5: (7.8, 4.7)},
    8: {1: (2.5, 2.6), 2: (2.6, 2.9), 3: (2.9, 3.1), 4: (3.1, 3.5), 6: (3.9, 3.9), 7: (3.9, 3.9), 8: (3.9, 3.8), 9: (3.8, 5.3), 11: (5.0, 3.7), 12: (3.7, 2.9)},
    7: {0: (6.2, 4.4), 1: (4.4, 2.0), 3: (2.2, 4.3), 4: (4.3, 5.7)},
}
# the doors on the street side of No 7 stand in the middle of their bays, those of the yards where facade-designs.json or the map has them
street_doors = {7: {1: (68.53, 50.25, 31.98, 10.66)}}
deep = 1.2
parapet, head = 1.0, 2.65
frames = ('pvc',) * 13 + ('umber',) * 6 + ('open',)


def add_bands(lm, block):
    set_band_paints(lm)
    for number, letters in walls[block['no']].items():
        ring = block['ring']
        left, right = ring[(number + 1) % len(ring)], ring[number]
        front = lm.front(left, right)
        wall = dict(lm=lm, front=front, block=block, number=number, step=front.width / len(letters), letters=letters, left=left, right=right, foot=block['base'] + 0.9, rng=Random(block['id'] + number * 31))
        for first, last in groups_of(letters):
            add_band(wall, first, last)
        for bay, letter in enumerate(letters):
            if letter == 'd':
                add_stairwell(wall, bay)
    if block['no'] == 9:
        add_door_railings(lm)
    if block['no'] == 8:
        add_gable(lm.front(block['ring'][11], block['ring'][10]), block)


def set_band_paints(lm):
    for name, skin, colour in (
        ('panelCream', 'plaster', '#dfd0a8'), ('panelPale', 'plaster', '#e6dfcb'), ('umber', 'plaster', '#5b443b'), ('plinthBrown', 'roughPlaster', '#5a4540'), ('railRed', 'plaster', '#7a2f38'), ('stairTan', 'plaster', '#bda37f'), ('stairYellow', 'plaster', '#c79d4d'),
        ('pvc', 'plaster', '#dfe0dc'), ('porch', 'plaster', '#8e8d88'), ('eavesTin', 'roofMetal', '#7b868d')):
        lm.finish(name, skin, colour)
    for name in ('pvc', 'umber'):
        for leaves in (3, 4):
            lm.window(f'{name}{leaves}', name, [(1, leaves, 1, 1, 'glass')], room='home', frame=0.06, leaf=0.05)
    lm.window('stairSlit', 'umber', [(1, 1, 1, 1, 'glass')], room='stairs', frame=0.06, leaf=0.04)


def groups_of(letters):
    """First and last bay of every run of glazed bays"""
    starts = [i for i, letter in enumerate(letters) if letter == 'S' and (i == 0 or letters[i - 1] != 'S')]
    return [(i, next((k for k in range(i, len(letters)) if k + 1 == len(letters) or letters[k + 1] != 'S'), i)) for i in starts]


def ground_at(wall, u):
    start, end = grounds[wall['block']['no']][wall['number']]
    return end + (start - end) * u / wall['front'].width


def levels_below(wall, highest):
    """Storeys that the falling ground uncovers, as planFeet counts them"""
    return max(math.floor((wall['foot'] - min(highest + 0.9, wall['foot']) + 0.05) / wall['block']['floor']), 0)


def add_band(wall, first, last):
    front, block, step, rng, foot = (wall[key] for key in ('front', 'block', 'step', 'rng', 'foot'))
    u0, u1 = first * step, (last + 1) * step
    low = min(ground_at(wall, u0), ground_at(wall, u1)) - 0.5
    below = levels_below(wall, max(ground_at(wall, u0), ground_at(wall, u1)))
    top, floor = foot + block['levels'] * block['floor'], block['floor']
    is_end = last == len(wall['letters']) - 1
    left, right = 0.5, 0.5 if is_end else 0.17
    for a, b in ((u0, u0 + left), (u1 - right, u1)):
        front.add('box', min=[a, low, 0], max=[b, top, deep + 0.05], finish='umber')
    under = foot - below * floor - 0.25
    skirt = min(max(ground_at(wall, u0), ground_at(wall, u1)) + 0.5, under)
    front.add('box', min=[u0 + left, low, 0], max=[u1 - right, skirt, deep - 0.06], finish='plinthBrown')
    if under > skirt + 0.02:
        front.add('box', min=[u0 + left, skirt, 0], max=[u1 - right, under, deep - 0.03], finish='panelCream')
    front.add('box', min=[u0 - 0.12, top - 0.05, -0.1], max=[u1 + 0.12, top + 0.36, deep + 0.3], finish='umber')
    front.add('box', min=[u0 - 0.2, top + 0.36, -1.2], max=[u1 + 0.2, top + 0.41, deep + 0.42], finish='eavesTin')
    front.add('bar', path=[[u0 + 0.2, low + 0.7, deep + 0.15], [u0 + 0.2, top - 0.05, deep + 0.15]], radius=0.055, sides=8, finish='steel')
    edges = [u0 + left, *(k * step for k in range(first + 1, last + 1)), u1 - right]
    for u in edges[1:-1]:
        front.add('box', min=[u - 0.055, skirt, 0], max=[u + 0.055, top, deep + 0.04], finish='umber')
    for a, b in zip(edges, edges[1:]):
        for level in range(-below, block['levels']):
            add_glazed_bay(front, [a, b], foot + level * floor, 'panelPale' if level > 1 else 'panelCream', rng)
    add_solid(wall, [u0, u1], [-0.2, deep])


def add_glazed_bay(front, span, y, skin, rng):
    """Plain concrete parapet with its drain pipe, over it the glazing that every owner chose; a few are still open"""
    u0, u1 = span
    front.add('box', min=[u0, y - 0.25, deep - 0.12], max=[u1, y + parapet, deep], finish=skin)
    front.add('box', min=[u0 + 0.3, y - 0.05, deep], max=[u0 + 0.34, y - 0.01, deep + 0.12], finish='umber')
    kind = rng.choice(frames)
    if kind == 'open':
        front.add('box', min=[u0, y, 0.02], max=[u1, y + head, 0.05], finish='ochre')
        front.add('box', min=[u0, y + head, 0], max=[u1, y + head + 0.05, deep - 0.1], finish='chalk')
        front.add('box', min=[u0, y - 0.05, 0], max=[u1, y, deep - 0.1], finish='slab')
        front.add('window', rect=[u0 + 0.5, u0 + 1.7, y + 0.8, y + 2.2], d=0.06, style='umber3')
        front.add('bar', path=[[u0, y + 1.9, deep - 0.3], [u1, y + 1.88, deep - 0.3]], radius=0.006, sides=4, finish='steel')
        return
    front.add('window', rect=[u0, u1, y + parapet, y + head], d=deep - 0.1, style=f'{kind}{3 if u1 - u0 < 2.75 else 4}')
    front.add('box', min=[u0, y + parapet, deep - 0.06], max=[u1, y + parapet + 0.035, deep + 0.07], finish='pvc' if kind == 'pvc' else 'steel')


def add_stairwell(wall, bay):
    """Coloured strip with two small windows a storey over a concrete porch of two side walls and a slab"""
    front, block, step, rng = (wall[key] for key in ('front', 'block', 'step', 'rng'))
    u0, u1 = bay * step, (bay + 1) * step
    doors = [front.width - at for edge, at in block['doors'] if edge == wall['number']] + [front.width - at for at in street_doors.get(block['no'], {}).get(wall['number'], ())]
    door = min(doors, key=lambda u: abs(u - (u0 + u1) / 2))
    middle = min(max(door, u0 + 0.9), u1 - 0.9)
    ground = ground_at(wall, (u0 + u1) / 2)
    base = wall['foot'] - levels_below(wall, ground) * block['floor']
    sill = min(ground + 0.16, base + 0.2)
    slab, top = sill + 2.5, wall['foot'] + block['levels'] * block['floor']
    a, b = max(u0 + 0.06, middle - 1.4), min(u1 - 0.06, middle + 1.4)
    for u in (a, b - 0.16):
        front.add('box', min=[u, ground - 0.6, 0], max=[u + 0.16, slab, 1.75], finish='porch')
        add_solid(wall, [u, u + 0.16], [0, 1.75])
    front.add('box', min=[a - 0.1, slab, 0], max=[b + 0.1, slab + 0.2, 1.95], finish='porch')
    front.add('box', min=[a - 0.13, slab + 0.2, 0], max=[b + 0.13, slab + 0.225, 1.98], finish='eavesTin')
    sides = [(u0 + 0.01, u1 - 0.01)] if block['no'] != 7 else [(u0 + 0.05, u1 - 0.05)]
    finish = 'stairYellow' if block['no'] == 7 else 'stairTan'
    for c, d in sides:
        centre = (c + d) / 2
        rows = [y for y in (slab + 0.75 + 1.45 * k for k in range(14)) if y + 0.62 < top - 0.35]
        holes = [[[centre - 0.62, y], [centre + 0.62, y], [centre + 0.62, y + 0.62], [centre - 0.62, y + 0.62]] for y in rows]
        front.add('wall', outline=[[c, slab + 0.2], [d, slab + 0.2], [d, top], [c, top]], holes=holes, d=0.16, reveal=0.12, finish=finish)
        for u in (c, d - 0.01):
            front.add('box', min=[u, slab + 0.2, 0], max=[u + 0.01, top, 0.158], finish=finish)
        for y in rows:
            front.add('window', rect=[centre - 0.62, centre + 0.62, y, y + 0.62], d=0.04, style='stairSlit')
            front.add('box', min=[centre - 0.68, y - 0.05, 0.1], max=[centre + 0.68, y, 0.22], finish='umber')


def add_gable(front, block):
    """House number and the grey pipe down the middle of the west gable of No 8"""
    foot, width = block['base'] + 0.9, front.width
    front.add('letters', text='8', rect=[0.55, 1.05, foot + 2.9 + 0.55, foot + 2.9 + 1.45], d=[0, 0.02], colour='#5b3b30')
    front.add('bar', path=[[width * 0.52, foot - 1, 0.14], [width * 0.52, foot + 14.6, 0.14]], radius=0.06, sides=8, finish='steel')
    for k in range(6):
        front.add('box', min=[width * 0.52 - 0.08, foot + 0.6 + k * 2.5, 0], max=[width * 0.52 + 0.08, foot + 0.65 + k * 2.5, 0.21], finish='steel')


def add_door_railings(lm):
    """Dark red railings of photo 1222697 on both sides of the walk to the east yard door of No 9"""
    for a, b, ground in (((26.44, -46.96), (25.28, -51.72), 5.06), ((28.87, -47.55), (27.71, -52.31), 4.94)):
        front = lm.front(a, b)
        wide = front.width
        front.add('railing', **{'from': [0, ground + 0.08, 0], 'to': [wide, ground + 0.08, 0]}, height=0.95, count=round(wide / 0.14), pattern='bars', finish='railRed')
        for k in range(4):
            u = wide * k / 3
            front.add('box', min=[u - 0.025, ground - 0.35, -0.025], max=[u + 0.025, ground + 1.05, 0.025], finish='railRed')
        (ax, az), (bx, bz) = a, b
        across = [-(bz - az) / wide * 0.04, (bx - ax) / wide * 0.04]
        lm.solids.append([[ax - across[0], az - across[1]], [bx - across[0], bz - across[1]], [bx + across[0], bz + across[1]], [ax + across[0], az + across[1]]])


def add_solid(wall, across, reach):
    left, right = wall['left'], wall['right']
    along = [(right[axis] - left[axis]) / wall['front'].width for axis in (0, 1)]
    out = [-along[1], along[0]]
    (a, b), (near, far) = across, reach
    wall['lm'].solids.append([[left[axis] + along[axis] * u + out[axis] * d for axis in (0, 1)] for u, d in ((a, near), (b, near), (b, far), (a, far))])
