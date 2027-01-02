"""Front yard of the institute: fence, gate and gatehouse on Rozhdestvenka, fountain, lamps, seats, and the gate on the lane. Places of the gate and of the lamps are measured in street photo 343374437440486 and Commons 122678435, the northern fence after street photo 289480422812359. Plan axes are those of the place (x east, z south) and heights are those of the ground model"""
import math
from kit import Landmark, arch
from marhi_kit import finish_all, octagon, volute

fence_x = 48.0
gate = (5.5, 11.3)
ground_line = ((-24, 11.45), (-20, 11.27), (-10, 10.93), (0, 10.6), (10, 10.31), (20, 10.09), (30, 9.91), (40, 9.78))
looks = dict(
    stone=('limePlaster', '#c6c7a4'), sage=('limePlaster', '#a9ac86'), white=('limePlaster', '#dedcd0'), foot=('smoothStone', '#a19c8d'),
    groove=('limePlaster', '#8f9370'), iron=('metal', '#202326'), lampGreen=('metal', '#22302e'), dark=('roofMetal', '#3c4143'), granite=('smoothStone', '#b3b1aa'), wet=('smoothStone', '#8d8a80'),
    water=('metal', '#39463f'), cast=('metal', '#2a2c2c'), concrete=('smoothStone', '#aba9a2'), slats=('frame', '#4b382c'), brown=('frame', '#dcdad2'), zinc=('metal', '#9ba1a2'), red=('metal', '#a8372c'))


def marhi_yard():
    t = Landmark('marhi-yard', 'МАРХИ, двор и ограда', [0, 0], 0, [1, 0], [])
    finish_all(t, looks)
    add_patterns(t)
    t.window('arch', 'brown', [[0.5, 2, 1, 1, 'glass'], [0.5, 1, 1, 1, 'glass']], 'office', frame=0.07, leaf=0.05)
    street = t.front([fence_x, 40], [fence_x, -28])
    add_street_fence(t, street)
    add_gate(t, street)
    add_gatehouse(t)
    add_fountain(t)
    for x, z, side in ((39.7, 15.8, 1), (36.6, 16.9, 1), (25.3, 21.5, 1), (39.7, 3.5, -1), (36.6, 2.4, -1), (21.8, -3.6, -1), (25.3, 30.5, 1), (25.3, -12.5, -1)):
        add_lamp(t, x, z, side)
    add_seats(t)
    for x, z in ((36.2, 2.9), (41, 17)):
        add_bin(t, x, z)
    add_lane_gate(t)
    return t


def ground(z):
    for (z0, y0), (z1, y1) in zip(ground_line, ground_line[1:]):
        if z <= z1:
            return y0 + (y1 - y0) * (z - z0) / (z1 - z0)
    return ground_line[-1][1]


def add_patterns(t):
    ring = lambda y, r, n=8: [[0.5 + math.cos(k / n * math.tau) * 0.42, y + math.sin(k / n * math.tau) * r] for k in range(n + 1)]
    curl = lambda y, r, s: [[0.5 + math.cos(math.radians(a)) * wide, y + s * math.sin(math.radians(a)) * r * wide / 0.4] for a, wide in ((215, 0.4), (185, 0.42), (155, 0.42), (125, 0.42), (95, 0.42), (65, 0.42), (35, 0.42), (5, 0.41), (-25, 0.38), (-55, 0.33), (-90, 0.25), (-135, 0.17), (-180, 0.13))]
    t.data['patterns'].update({
        'ornate': [dict(path=[[0.5, 0], [0.5, 0.95]], radius=0.01), dict(path=[[0.5, 0.915], [0.5, 0.935]], radius=0.017), dict(path=[[0.5, 0.94], [0.34, 0.932], [0.2, 0.953]], radius=0.007), dict(path=[[0.5, 0.94], [0.66, 0.932], [0.8, 0.953]], radius=0.007), dict(path=curl(0.832, 0.04, 1), radius=0.01), dict(path=[*curl(0.06, 0.042, -1)[::-1], [0.34, 0.125], [0.24, 0.155]], radius=0.01), dict(path=[[0.5, 0.93], [0.5, 1]], radius=0.006), dict(path=[[0, 0], [1, 0]], radius=0.014), dict(path=[[0, 0.115], [1, 0.115]], radius=0.012), dict(path=[[0, 0.78], [1, 0.78]], radius=0.014), dict(path=[[0, 0.885], [1, 0.885]], radius=0.014)],
        'tall': [dict(path=[[0, 0], [0, 1]], radius=0.01), dict(path=[[0.5, 0], [0.5, 0.8]], radius=0.01), dict(path=[[0, 0.94], [0.16, 0.958]], radius=0.009), dict(path=[[0.84, 0.958], [1, 0.94]], radius=0.009), dict(path=[[0, 0.035], [1, 0.035]], radius=0.014), dict(path=[[0, 0.8], [1, 0.8]], radius=0.015), dict(path=[[0, 0.895], [1, 0.895]], radius=0.015), dict(path=ring(0.848, 0.041, 12), radius=0.011)]})


def add_street_fence(t, f):
    """Low ironwork on a stone foot beside the gate, then round pillars with a taller grating on a foot that steps down the street (street photos 896409230915591 and 357713552477882)"""
    for near, far, posts in ((14.15, 23.2, (14.3, 16.66, 20.2)), (2.65, -5.9, (2.35, -0.05, -3.2))):
        add_foot(t, f, near, far)
        ends = [posts[0], *posts[1:], far]
        for a, b in zip(ends, ends[1:]):
            add_panel(f, a, b, 'ornate', 1.84, 0.16)
        for z, tall in zip(posts, (2.85, 2.3, 2.3)):
            add_post(f, z, ground(z) + 0.62, tall)
    for start, step, count in ((23.2, 4.15, 4), (-5.9, -3.45, 6)):
        for i in range(count):
            z = start + step * i
            add_round_pillar(t, f, z)
            if i < count - 1:
                follow = z + step
                add_bay(t, f, z, follow)


def add_bay(t, f, a, b):
    """Level foot with a coping between two round pillars, and the grating with rings on it"""
    near, far = sorted((a, b))
    low, top = ground(far) + 0.42, ground((a + b) / 2) + 3.02
    f.box(near, far, low - 1.1, low, -0.24, 0.24, 'foot')
    f.box(near, far, low, low + 0.07, -0.28, 0.29, 'foot')
    f.add('railing', **{'from': [f.u(far) if f.u(far) < f.u(near) else f.u(near), low + 0.09, 0], 'to': [max(f.u(far), f.u(near)), low + 0.09, 0]}, height=top - low - 0.09, count=round((far - near - 0.66) / 0.265) + 2, pattern='tall', finish='iron')
    t.solids.append([[fence_x - 0.3, near], [fence_x + 0.3, near], [fence_x + 0.3, far], [fence_x - 0.3, far]])


def add_foot(t, f, a, b):
    """Stone foot of the fence that follows the street in pieces"""
    count = max(round(abs(b - a) / 2.9), 1)
    for i in range(count):
        z0, z1 = a + (b - a) * i / count, a + (b - a) * (i + 1) / count
        u0, u1 = sorted((f.u(z0), f.u(z1)))
        left, right = (z0, z1) if f.u(z0) < f.u(z1) else (z1, z0)
        for y, deep, over in ((0.5, 0.24, 0), (0.6, 0.28, 0.5)):
            f.add('prism', outline=[[u0, ground(left) - 0.5 if not over else ground(left) + 0.5], [u1, ground(right) - 0.5 if not over else ground(right) + 0.5], [u1, ground(right) + y], [u0, ground(left) + y]], d=[-deep, deep], finish='foot')
    t.solids.append([[fence_x - 0.3, a], [fence_x + 0.3, a], [fence_x + 0.3, b], [fence_x - 0.3, b]])


def add_panel(f, a, b, pattern, tall, cell):
    left, right = (a, b) if f.u(a) < f.u(b) else (b, a)
    f.add('railing', **{'from': [f.u(left), ground(left) + 0.68, 0], 'to': [f.u(right), ground(right) + 0.68, 0]}, height=tall, count=max(round(abs(b - a) / cell), 1), pattern=pattern, finish='iron')


def add_post(f, z, y, tall=2.45):
    """Tall iron post with scrolls at its foot and a lyre under its tip"""
    u = f.u(z)
    f.add('box', min=[u - 0.025, y, -0.025], max=[u + 0.025, y + tall * 0.78, 0.025], finish='iron')
    f.add('turned', at=[u, y + tall * 0.76, 0], shape=[[0.035, 0], [0.05, 0.03], [0.07, 0.07], [0.05, 0.11], [0.035, 0.13], [0.03, tall * 0.13], [0.022, tall * 0.2], [0.03, tall * 0.21], [0.0, tall * 0.24]], sides=10, finish='iron')
    for side in (-1, 1):
        volute(f, u + side * 0.16, y + 0.17, 0.15, side, -0.02, 'iron', 0.04)
        path = ((0.28, 0.26), (0.17, 0.35), (0.08, 0.42), (0.05, 0.5), (0.1, 0.57), (0.15, 0.66), (0.155, 0.78), (0.12, 0.84), (0.07, 0.8), (0.05, 0.88), (0.08, 0.96), (0.04, 1.02))
        f.add('bar', path=[[u + side * x, y + h, 0] for x, h in path], radius=0.021, sides=6, finish='iron')
        f.add('bar', path=[[u + side * x, y + tall * 0.86 + h, 0] for x, h in ((0.02, -0.03), (0.05, 0.1), (0.1, 0.12), (0.12, 0.06), (0.11, -0.04), (0.135, -0.07))], radius=0.014, sides=6, finish='iron')


def add_round_pillar(t, f, z):
    u, y = f.u(z), ground(z)
    f.box(z - 0.46, z + 0.46, y - 0.6, y + 0.58, -0.3, 0.33, 'foot')
    f.box(z - 0.49, z + 0.49, y + 0.58, y + 0.65, -0.33, 0.37, 'foot')
    f.add('turned', at=[u, y + 0.65, 0], shape=[[0.4, 0], [0.41, 0.05], [0.39, 0.09], [0.36, 0.11], [0.35, 0.16], [0.325, 2.34], [0.3, 2.39], [0.0, 2.43]], sides=28, finish='stone')
    t.solids.append([[fence_x - 0.35, z - 0.35], [fence_x + 0.35, z - 0.35], [fence_x + 0.35, z + 0.35], [fence_x - 0.35, z + 0.35]])


def add_gate(t, f):
    """Two stone pillars with iron bowls and lanterns, and the closed double gate between them"""
    for z, s in ((gate[1] + 0.62, 1), (gate[0] - 0.62, -1)):
        u = f.u(z)
        for half, cut, y0, y1 in ((0.68, 0.1, 10.0, 10.48), (0.64, 0.14, 10.48, 10.58), (0.56, 0.16, 10.58, 12.9), (0.585, 0.16, 12.9, 12.96), (0.56, 0.16, 12.96, 13.26), (0.63, 0.14, 13.26, 13.34), (0.7, 0.14, 13.34, 13.46), (0.62, 0.14, 13.46, 13.54), (0.52, 0.12, 13.54, 13.82), (0.42, 0.1, 13.82, 14.02)):
            f.add('slab', outline=octagon(u, 0, half, cut), y=[y0, y1], finish='stone')
        for y in (10.95, 11.34, 11.73, 12.12, 12.51):
            for a, b in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
                f.add('slab', outline=[[u + a * 0.33, b * 0.565], [u + a * 0.405, b * 0.565], [u + a * 0.565, b * 0.405], [u + a * 0.565, b * 0.33], [u + a * 0.33, b * 0.33]][::a * b], y=[y, y + 0.014], finish='groove')
        for k in (-1, 0, 1):
            f.add('ball', at=[u + k * 0.1, 13.12, 0.57], size=[0.045, 0.12, 0.05], finish='stone')
        f.add('box', min=[u - 0.2, 12.97, 0.5], max=[u + 0.2, 13.02, 0.64], finish='stone')
        f.add('turned', at=[u, 14.0, 0], shape=[[0.17, 0], [0.17, 0.05], [0.08, 0.1], [0.07, 0.2], [0.11, 0.26], [0.27, 0.33], [0.33, 0.43], [0.32, 0.56], [0.34, 0.66], [0.37, 0.69], [0.37, 0.75], [0.32, 0.75], [0.28, 0.56], [0.0, 0.56]], sides=20, finish='iron')
        side = 1 if s > 0 else -1
        f.add('bar', path=[[u + side * (0.42 + math.sin(k / 10 * math.pi * 1.5) * 0.18), 14.45 + k * 0.05 if k < 7 else 14.78 - (k - 7) * 0.09, -0.15] for k in range(11)], radius=0.022, sides=6, finish='iron')
        add_lantern(f, u + side * 0.52, 14.3, -0.15, 0.62, 'iron')
        t.solids.append([[fence_x - 0.66, z - 0.66], [fence_x + 0.66, z - 0.66], [fence_x + 0.66, z + 0.66], [fence_x - 0.66, z + 0.66]])
    middle, y = (gate[0] + gate[1]) / 2, 10.42
    for a, b in ((gate[1] - 0.12, middle + 0.06), (middle - 0.06, gate[0] + 0.12)):
        u0, u1 = f.u(a), f.u(b)
        f.add('box', min=[u0, y, -0.03], max=[u1, y + 0.42, 0.0], finish='iron')
        f.add('railing', **{'from': [u0, y + 0.45, 0], 'to': [u1, y + 0.45, 0]}, height=1.98, count=18, pattern='ornate', finish='iron')
        for share in (0.34, 0.66):
            add_gate_post(f, u0 + (u1 - u0) * share, y, 2.72, 0.026)
    for z, tall, r in ((gate[1] - 0.1, 2.62, 0.045), (middle, 2.95, 0.05), (gate[0] + 0.1, 2.62, 0.045)):
        add_gate_post(f, f.u(z), y, tall, r)
    f.add_sign(middle - 0.45, 12.52, [0.62, 0.44], 0.035, notice())
    f.add_sign(middle - 1.15, 12.68, [0.38, 0.22], 0.035, [['r', 0, 0, 1, 1, '#b9853f'], ['r', 0.04, 0.06, 0.96, 0.94, '#c99a52'], ['c', 0.5, 0.5, 0.2, '#8d5a25'], ['r', 0.1, 0.78, 0.9, 0.84, '#6b4a22'], ['r', 0.1, 0.14, 0.9, 0.2, '#6b4a22']])
    t.solids.append([[fence_x - 0.1, gate[0]], [fence_x + 0.1, gate[0]], [fence_x + 0.1, gate[1]], [fence_x - 0.1, gate[1]]])
    for near, hinge, s in ((gate[1] + 1.36, gate[1] + 1.2, 1), (gate[0] - 1.36, gate[0] - 1.2, -1)):
        g = t.front([fence_x - 1.25, near], [fence_x - 0.1, near])
        g.add('railing', **{'from': [0, 10.5, 0], 'to': [1.15, 10.5, 0]}, height=2.2, count=7, pattern='ornate', finish='iron')


def add_gate_post(f, u, y, tall, r):
    f.add('turned', at=[u, y, 0], shape=[[r, 0], [r, tall * 0.9], [r * 1.9, tall * 0.915], [r * 1.9, tall * 0.94], [r, tall * 0.955], [0.0, tall * 1.04]], sides=8, finish='iron')
    for side in (-1, 1):
        f.add('bar', path=[[u, y + tall * 0.86, 0], [u + side * 0.07, y + tall * 0.9, 0], [u + side * 0.06, y + tall * 0.96, 0], [u + side * 0.02, y + tall * 0.98, 0]], radius=0.01, sides=5, finish='iron')


def notice():
    rows = (('ВНИМАНИЕ!', 0.8, 0.13), ('ВЪЕЗД АВТОТРАНСПОРТА', 0.62, 0.085), ('НА ТЕРРИТОРИЮ ИНСТИТУТА', 0.49, 0.06), ('осуществляется', 0.28, 0.09), ('с Сандуновского переулка', 0.12, 0.08))
    return [['r', 0, 0, 1, 1, '#9a958a'], ['r', 0.015, 0.02, 0.985, 0.98, '#dedbd0'], *(['t', text, 0.5, y, tall, '#57494a', 'sans', 'c', 0.9] for text, y, tall in rows)]


def add_lantern(f, u, y, d, size, finish):
    """Bell-shaped lantern with a clear glass bowl; y is the edge of the glass"""
    f.add('turned', at=[u, y, d], shape=[[size * v, size * h] for v, h in ((0.3, -0.02), (0.44, 0), (0.45, 0.05), (0.27, 0.16), (0.24, 0.2), (0.28, 0.24), (0.25, 0.3), (0.25, 0.46), (0.28, 0.5), (0.3, 0.56), (0.17, 0.66), (0.06, 0.72), (0.05, 0.9))], sides=14, finish=finish)
    f.add('ball', at=[u, y - size * 0.1, d], size=[size * 0.3, size * 0.32, size * 0.3], finish='white')
    f.add('lamp', at=[u, y - size * 0.1, d], size=[size * 0.5] * 3, height=y - 10.3, colour='#ffd9a0')


def add_lamp(t, x, z, side, foot=None):
    """Cast-iron yard lamp with a scrolled arm; side 1 hangs the lantern to the north"""
    f = t.front([x, z + 2], [x, z - 2])
    y = foot or (10.25 if abs(z) < 24 else 9.95)
    u = 2
    f.add('turned', at=[u, y - 0.2, 0], shape=[[0.2, 0], [0.2, 0.24], [0.17, 0.3], [0.14, 0.34], [0.14, 0.75], [0.17, 0.78], [0.17, 0.83], [0.11, 0.9], [0.085, 1.0], [0.07, 2.1], [0.1, 2.13], [0.1, 2.18], [0.07, 2.22], [0.062, 3.7], [0.085, 3.73], [0.085, 3.8], [0.05, 3.84], [0.05, 4.42], [0.08, 4.46], [0.05, 4.54], [0.03, 4.72], [0.0, 4.95]], sides=12, finish='lampGreen')
    for k in (3.15, 4.3):
        f.add('bar', path=[[u, y + k, 0], [u + side * 0.13, y + k, 0]], radius=0.018, sides=6, finish='lampGreen')
    line = [[u + side * 0.13, y + 3.05, 0], [u + side * 0.13, y + 4.15, 0]]
    line += [[u + side * (0.6 - math.cos(k / 9 * math.pi) * 0.47), y + 4.15 + math.sin(k / 9 * math.pi) * 0.5, 0] for k in range(1, 10)]
    line += [[u + side * (0.86 + math.cos(k / 8 * 1.5 * math.pi) * 0.21 * (1 - k / 16)), y + 4.15 - math.sin(k / 8 * 1.5 * math.pi) * 0.21 * (1 - k / 16), 0] for k in range(1, 9)]
    f.add('bar', path=line, radius=0.027, sides=7, finish='lampGreen')
    f.add('bar', path=[[u + side * 0.84, y + 3.96, 0], [u + side * 0.84, y + 3.75, 0]], radius=0.03, sides=6, finish='lampGreen')
    add_lantern(f, u + side * 0.84, y + 3.28, 0, 0.62, 'lampGreen')
    t.solids.append([[x - 0.15, z - 0.15], [x + 0.15, z - 0.15], [x + 0.15, z + 0.15], [x - 0.15, z + 0.15]])


def add_gatehouse(t):
    """Low gatehouse in the stripes of the main house"""
    west, east, south, north, low = 43.3, 46.8, 20.75, 14.65, 9.9
    runs = (([[east, south], [east, north]], north, south), ([[east, north], [west, north]], west, east), ([[west, south], [east, south]], west, east), ([[west, north], [west, south]], north, south))
    window = [45.15, 1.5, 11.45, 13.3, 'arch', 0.75]
    for i, (line, a, b) in enumerate(runs):
        f = t.front(*line)
        items = [window] if i == 1 else [[17.1, 1.3, 11.43, 12.98, 'arch', 0]] if i == 3 else []
        f.holes(items, 'sage', low, 14.48, a, b, 0.16 if i == 1 else 0.35, 'white')
        for y0, y1 in ((10.55, 10.86), (11.00, 11.40), (11.66, 11.92)):
            parts = [(a, b)] if not items or y1 < 11.43 else [(a, items[0][0] - items[0][1] / 2 - 0.02), (items[0][0] + items[0][1] / 2 + 0.02, b)]
            for left, right in parts:
                f.box(left, right, y0, y1, -0.02, 0.06, 'white')
        parts = [(a, b)] if not items else [(a, items[0][0] - items[0][1] / 2 - 0.12), (items[0][0] + items[0][1] / 2 + 0.12, b)]
        for left, right in parts:
            f.ledge(left, right, [[0, 12.14], [0.05, 12.18], [0.05, 12.28], [0.1, 12.31], [0.14, 12.38], [0.14, 12.44], [0, 12.48]], 'white')
        f.ledge(a, b, [[0, 13.48], [0.06, 13.52], [0.06, 13.62], [0.14, 13.66], [0.2, 13.74], [0.2, 13.80], [0, 13.84]], 'white', wrap=0.2)
        f.ledge(a, b, [[0, 14.08], [0.08, 14.11], [0.08, 14.20], [0.16, 14.23], [0.3, 14.32], [0.36, 14.40], [0.36, 14.48], [0, 14.50]], 'white', wrap=0.36)
        f.ledge(a, b, [[0.34, 14.48], [0.42, 14.47], [0.42, 14.51], [-0.3, 14.58]], 'dark', wrap=0.42)
        f.box(a, b, low - 0.4, 10.3, -0.02, 0.04, 'foot')
        if items:
            m, w, s, h, _, rise = items[0]
            u0, u1 = f.span(m - w / 2, m + w / 2)
            path = [[u0, 12.24], *[p for p in arch([u0, u1, s, h], rise) if p[1] > 12.28], [u1, 12.24]]
            f.add('trim', path=sorted(path, key=lambda p: (p[0], p[1] if p[0] < (u0 + u1) / 2 else -p[1]))[::-1], shape=[[0, 0], [0, 0.07], [0.14, 0.07], [0.16, 0.11], [0.22, 0.11], [0.22, 0]], finish='white')
            f.box(m - 0.1, m + 0.1, h - 0.04, 13.78, -0.02, 0.17, 'white')
            f.box(m - w / 2 - 0.14, m + w / 2 + 0.14, s - 0.07, s - 0.02, -0.02, 0.15, 'zinc')
        if i == 0:
            add_shell(f, 17.6, 13.94)
            f.add_sign(15.4, 13.30, [0.3, 0.3], 0.03, [['r', 0, 0, 1, 1, '#a8372c'], ['r', 0.1, 0.52, 0.46, 0.9, '#e6e1d8'], ['r', 0.54, 0.52, 0.9, 0.9, '#e6e1d8'], ['r', 0.1, 0.1, 0.9, 0.46, '#e6e1d8'], ['t', 'ПГ', 0.28, 0.6, 0.2, '#a8372c', 'sans', 'c', 0.9], ['t', '1', 0.5, 0.16, 0.24, '#a8372c', 'sans', 'c', 1]])
        if i == 2:
            u = f.u(45.1)
            f.add('bar', path=[[u - 0.5, 10.1, 0.12], [u - 0.34, 10.42, 0.12], [u - 0.05, 10.75, 0.14], [u, 10.95, 0.14], [u, 13.23, 0.14], [u, 13.48, 0.27], [u, 13.88, 0.27]], radius=0.055, sides=10, finish='zinc')
            f.add('turned', at=[u, 13.80, 0.27], shape=[[0.055, 0], [0.07, 0.04], [0.15, 0.22], [0.16, 0.3], [0.01, 0.3]], sides=12, finish='zinc')
    f = t.front([40, 0], [50, 0])
    f.add('turned', at=[f.u(44.2), 14.48, 19.3], shape=[[0.16, 0], [0.16, 0.42], [0.25, 0.44], [0.25, 0.56], [0.0, 0.66]], sides=12, finish='dark')
    f.add('slab', outline=[[f.u(x), z] for x, z in ((west - 0.3, north - 0.3), (east + 0.3, north - 0.3), (east + 0.3, south + 0.3), (west - 0.3, south + 0.3))], y=[14.44, 14.54], finish='dark')
    f.add('box', min=[f.u(west - 0.1), 14.48, north - 0.12], max=[f.u(45.4), 14.83, north + 1.1], finish='white')
    f.add('box', min=[f.u(west - 0.2), 14.83, north - 0.22], max=[f.u(45.5), 14.95, north + 1.2], finish='white')
    ring = [[west, south], [east, south], [east, north], [west, north]]
    t.mass(ring, 9.5, 14.48, [[[x, z, 14.48] for x, z in ring]])


def add_shell(f, z, y):
    u = f.u(z)
    for k in range(5):
        angle = math.radians(-60 + 30 * k)
        f.add('bar', path=[[u, y - 0.12, 0.03], [u + math.sin(angle) * 0.17, y - 0.12 + math.cos(angle) * 0.2, 0.03]], radius=[0.015, 0.03], sides=6, finish='white')


def add_fountain(t):
    """Octagonal granite basin with a cast-iron fountain of two bowls"""
    x, z, y = 31.5, 9.35, 10.2
    f = t.front([x - 5, 0], [x + 5, 0])
    u = 5
    ring = lambda r: [[u + math.cos((k + 0.5) / 8 * math.tau) * r, z + math.sin((k + 0.5) / 8 * math.tau) * r] for k in range(8)]
    for outer, inner, y0, y1, finish in ((2.5, 2.1, -0.3, 0.14, 'granite'), (2.47, 2.1, 0.15, 0.38, 'granite'), (2.62, 2.02, 0.39, 0.54, 'granite')):
        f.add('slab', outline=ring(outer), holes=[ring(inner)[::-1]], y=[y + y0, y + y1], finish=finish)
    f.add('slab', outline=ring(2.2), y=[y - 0.2, y + 0.16], finish='wet')
    f.add('slab', outline=ring(2.08), y=[y + 0.16, y + 0.24], finish='water')
    shape = [[0.5, 0.15], [0.5, 0.32], [0.3, 0.34], [0.28, 0.4], [0.2, 0.46], [0.13, 0.55], [0.11, 0.7], [0.16, 0.76], [0.12, 0.82], [0.14, 0.9], [0.34, 0.97], [0.5, 1.04], [0.58, 1.08], [0.56, 1.12], [0.4, 1.09], [0.12, 1.08], [0.08, 1.16], [0.11, 1.26], [0.06, 1.36], [0.07, 1.46], [0.17, 1.51], [0.23, 1.56], [0.2, 1.58], [0.06, 1.56], [0.05, 1.62], [0.08, 1.68], [0.03, 1.78], [0.0, 1.84]]
    f.add('turned', at=[u, y, z], shape=shape, sides=24, finish='cast')
    for r, h, count, size in ((0.56, 1.06, 20, 0.055), (0.21, 1.55, 12, 0.032)):
        for k in range(count):
            a = k / count * math.tau
            f.add('ball', at=[u + math.cos(a) * r, y + h, z + math.sin(a) * r], size=[size, size * 0.7, size], finish='cast')
    f.add('slab', outline=[[u + math.cos(k / 16 * math.tau) * 0.62, z + math.sin(k / 16 * math.tau) * 0.62] for k in range(16)], y=[y + 0.1, y + 0.3], finish='granite')
    t.solids.append([[x - 5 + a, b] for a, b in ring(2.6)])


def add_seats(t):
    """Low curved walls of concrete with slatted seats"""
    f = t.front([0, 0], [60, 0])
    for z0, s in ((16.5, 1), (2.15, -1)):
        line = [(36.1 - 0.035 * k * k * 0.5, z0 + s * k * 0.62) for k in range(13)]
        y = 10.17
        for i, ((xa, za), (xb, zb)) in enumerate(zip(line, line[1:])):
            points = [[xa - 0.24, za], [xa + 0.24, za], [xb + 0.24, zb], [xb - 0.24, zb]]
            outline = points if s < 0 else points[::-1]
            f.add('slab', outline=outline[::-1], y=[y - 0.3, y + 0.38], finish='concrete')
            t.solids.append(points)
            if i % 4 != 3:
                for k in range(5):
                    a = -0.25 + k * 0.105
                    plank = [[xa + a, za], [xa + a + 0.08, za], [xb + a + 0.08, zb], [xb + a, zb]]
                    f.add('slab', outline=plank if s > 0 else plank[::-1], y=[y + 0.4, y + 0.45], finish='slats')


def add_bin(t, x, z):
    f = t.front([x - 1, 0], [x + 1, 0])
    for k in range(18):
        a = k / 18 * math.tau
        c, s = math.cos(a), math.sin(a)
        f.add('bar', path=[[1 + c * 0.22, 10.25, z + s * 0.22], [1 + c * 0.24, 10.9, z + s * 0.24], [1 + c * 0.29, 11.02, z + s * 0.29]], radius=0.014, sides=4, finish='iron')
    f.add('turned', at=[1, 10.22, z], shape=[[0.2, 0], [0.2, 0.05], [0.17, 0.06], [0.19, 0.76], [0.25, 0.8], [0.25, 0.84], [0.17, 0.84], [0.1, 0.6], [0.0, 0.6]], sides=14, finish='iron')


def add_lane_gate(t):
    """Gate from Varsonofyevsky lane into the yard of the workshops, by eye"""
    f, y = t.front([32, -68.8], [18.8, -68.8]), 12.6
    for x in (25.0, 29.5):
        u = f.u(x)
        for half, y0, y1 in ((0.45, -0.4, 0.5), (0.38, 0.5, 2.7), (0.46, 2.7, 2.85), (0.4, 2.85, 2.95), (0.28, 2.95, 3.05)):
            f.add('slab', outline=octagon(u, 0, half, 0.02), y=[y + y0, y + y1], finish='stone')
        t.solids.append([[x - 0.45, -69.25], [x + 0.45, -69.25], [x + 0.45, -68.35], [x - 0.45, -68.35]])
    for a, b in ((29.05, 27.28), (27.22, 25.45)):
        f.add('railing', **{'from': [f.u(a), y + 0.1, 0], 'to': [f.u(b), y + 0.1, 0]}, height=2.3, count=11, pattern='tall', finish='iron')
    for a, b in ((31.7, 29.95), (24.55, 23.1)):
        f.box(b, a, y - 0.5, y + 0.4, -0.2, 0.2, 'foot')
        f.add('railing', **{'from': [f.u(a), y + 0.42, 0], 'to': [f.u(b), y + 0.42, 0]}, height=2.1, count=10, pattern='tall', finish='iron')
