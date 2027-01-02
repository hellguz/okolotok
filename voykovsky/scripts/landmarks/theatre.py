"""Deutsches Nationaltheater, measured from the photos named in notes/theatre.md and LoD2"""
import math
from kit import Landmark, arch, belt, crown, spread

joints = [1.1, 1.5, 1.95, 2.37, 2.8, 3.2, 3.67, 4.1, 4.5, 4.97, 5.4, 5.83, 6.27]
slope = 0.463
bays = [-7.45, -3.73, 0, 3.73, 7.45]
pilasters = [-9.35, -5.6, -1.87, 1.87, 5.6, 9.35]


def theatre():
    t = Landmark('nationaltheater', 'Deutsches Nationaltheater', [-17.064, 7.969], 5.9, [-0.4067, -0.9135], [22719769, 228603870, 235285986, 235285988, 235285989, 235285997, 236166860, 236166861, 236166862])
    add_looks(t)
    add_front(t)
    add_pediment(t)
    add_portico(t)
    add_terrace(t)
    for side in (-1, 1):
        add_wing(t, side)
        add_tower(t, side)
        add_hall_side(t, side)
        add_stand(t, side)
    add_stage(t)
    add_fly_tower(t)
    add_rear(t)
    add_masses(t)
    return t


def add_looks(t):
    t.finish('stone', 'smoothStone', '#e6d5b8')
    t.finish('shaft', 'smoothStone', '#efe0c4')
    t.finish('carved', 'smoothStone', '#e8dac0')
    t.finish('foot', 'travertine', '#b3a78f')
    t.finish('plaster', 'limePlaster', '#dcd1b2')
    t.finish('trim', 'limePlaster', '#e2d9c0')
    t.finish('tile', 'plainTile', '#8a5040')
    t.finish('sheet', 'roofMetal', '#575450')
    t.finish('copper', 'roofMetal', '#7f9c90')
    t.finish('flat', 'roofMetal', '#6d6a64')
    t.finish('iron', 'metal', '#8f9b99')
    t.finish('dark', 'metal', '#3b3a38')
    t.finish('bronze', 'metal', '#4b3d2b')
    t.finish('pipe', 'metal', '#6f5a4c')
    t.finish('frame', 'frame', '#e6e0d0')
    t.finish('wood', 'timber', '#b0784a')
    t.finish('case', 'metal', '#6a675f')
    t.window('attic', 'frame', [[1, 2, 2, 3, 'glass']], 'office')
    t.window('high', 'frame', [[2.3, 3, 1, 2, 'glass'], [1.6, 2, 1, 1, 'lattice'], [1.55, 2, 3, 3, 'glass']], 'empty', frame=0.1, leaf=0.06, transom=0.16)
    t.window('wing', 'frame', [[1.1, 2, 3, 2, 'glass'], [2.05, 2, 3, 4, 'glass']], 'office', transom=0.13)
    t.window('ground', 'frame', [[1.1, 2, 2, 2, 'glass'], [1.4, 2, 2, 2, 'glass']], 'office', transom=0.12)
    t.window('lunette', 'frame', [], 'empty', frame=0.1, bar=0.05)
    t.window('door', 'wood', [[0.35, 2, 1, 1, 'panel'], [0.45, 2, 1, 1, 'panel'], [1.75, 2, 1, 1, 'panel'], [0.95, 1, 4, 2, 'glass']], 'empty', frame=0.1, leaf=0.09, bar=0.04, transom=0.12)
    t.window('sideDoor', 'wood', [[0.5, 1, 1, 1, 'panel'], [1.1, 1, 2, 4, 'glass'], [0.25, 1, 1, 1, 'panel']], 'empty', leaf=0.13)
    t.window('plainDoor', 'wood', [[1, 1, 1, 3, 'panel']], 'empty', leaf=0.1)
    t.window('small', 'frame', [[1, 2, 1, 2, 'glass']], 'office')
    t.window('barred', 'dark', [[1, 1, 7, 1, 'glass']], 'empty', bar=0.025)
    t.window('tall', 'frame', [[1, 2, 2, 2, 'glass'], [1.4, 2, 2, 3, 'glass']], 'office', transom=0.1)
    t.window('modern', 'frame', [[1, 2, 1, 2, 'glass']], 'office', frame=0.08)
    t.window('modernHigh', 'frame', [[1, 2, 1, 1, 'glass'], [1.6, 2, 1, 2, 'glass']], 'office', frame=0.08)
    t.window('glassDoor', 'wood', [[2.2, 2, 1, 1, 'glass'], [0.6, 1, 2, 1, 'glass']], 'stairs', frame=0.1, leaf=0.1)
    ring = lambda rx, ry, n=12: [[0.5 + math.sin(k / n * math.tau) * rx, 0.5 + math.cos(k / n * math.tau) * ry] for k in range(n + 1)]
    octagon = [[0.1, 0.35], [0.3, 0.14], [0.7, 0.14], [0.9, 0.35], [0.9, 0.65], [0.7, 0.86], [0.3, 0.86], [0.1, 0.65], [0.1, 0.35]]
    rays = [[[0.5 + math.sin(k / 8 * math.tau) * 0.09, 0.5 + math.cos(k / 8 * math.tau) * 0.1], [0.5 + math.sin(k / 8 * math.tau) * 0.24, 0.5 + math.cos(k / 8 * math.tau) * 0.27]] for k in range(8)]
    ties = [[[0, 0.5], [0.1, 0.5]], [[0.9, 0.5], [1, 0.5]], [[0.5, 0], [0.5, 0.23]], [[0.5, 0.77], [0.5, 1]]]
    lines = [[octagon, 0.014], [ring(0.24, 0.27), 0.013], [ring(0.09, 0.1, 8), 0.02], *[[ray, 0.009] for ray in rays], *[[tie, 0.012] for tie in ties], [[[0, 0], [0, 1]], 0.018]]
    t.data['patterns']['sun'] = [dict(path=path, radius=radius) for path, radius in lines]
    t.data['patterns']['posts'] = [dict(path=[[0.5, 0], [0.5, 0.3], [0.5, 0.36], [0.5, 0.64], [0.5, 0.7], [0.5, 1]], radius=0.018), dict(path=[[0, 0.62], [1, 0.62]], radius=0.012)]


def add_front(t):
    f = t.front([-10.07, 0], [10.07, 0])
    high = [[m, 1.8, 6.05, 11.45, 'high', 0] for m in bays]
    attic = [[m, 1.35, 13.35, 14.7, 'attic', 0] for m in bays]
    doors = [[m, 1.85, 0.85, 4.6, 'door', 0] for m in bays]
    f.holes(doors, 'stone', -1, 5.2, -10.07, 10.07, 0.4, 'stone')
    f.holes(high + attic, 'stone', 5.2, 14.95, -10.07, 10.07, 0.4, 'stone')
    for m in pilasters:
        f.pilaster(m, 1.35, 6.05, 13.9, 0.32, 'stone')
        f.ledge(m - 0.72, m + 0.72, [[0, 6.05], [0.12, 6.05], [0.12, 6.4], [0.05, 6.5], [0, 6.52]], 'stone', wrap=0.3, d=0.32)
        # head: flute band, volutes, swag, slab
        f.box(m - 0.62, m + 0.62, 13.9, 14.75, -0.05, 0.3, 'carved')
        f.ledge(m - 0.68, m + 0.68, [[0, 13.84], [0.05, 13.88], [0.05, 13.95], [0, 13.99]], 'carved', wrap=0.3, d=0.32)
        for side in (-1, 1):
            f.spiral(m + side * 0.46, 14.5, 0.235, side, 0.3, 'carved', 0.11)
        f.swag(m - 0.24, m + 0.24, 14.62, 0.2, 0.36, 0.05, 'carved')
        f.swag(m - 0.5, m + 0.5, 14.24, 0.28, 0.36, 0.055, 'carved')
        f.ledge(m - 0.72, m + 0.72, [[-0.02, 14.72], [0.08, 14.78], [0.12, 14.8], [0.12, 14.92], [0, 14.95]], 'sheet', wrap=0.34, d=0.32)
        # foot door pilasters below the terrace belong to the portico
    for m, item in zip(bays, high):
        f.meander(m - 1.17, m + 1.17, 12.0, 12.3, 'carved', d=0.03)
        f.ledge(m - 1.19, m + 1.19, belt(11.93, 0.07, 0.06), 'carved')
        f.ledge(m - 1.19, m + 1.19, belt(12.31, 0.07, 0.08), 'carved')
        f.sill([m, 1.35, 13.35], 'carved', over=0.1)
        for side in (-1, 1):
            f.pilaster(m + side * 0.8, 0.2, 12.42, 14.8, 0.08, 'stone')
            f.pilaster(m + side * 1.05, 0.26, 6.05, 11.5, 0.1, 'stone')
            f.ledge(m + side * 1.05 - 0.15, m + side * 1.05 + 0.15, [[0.1, 11.48], [0.14, 11.52], [0.14, 11.6], [0.1, 11.64], [0.1, 11.72], [0.18, 11.8], [0.18, 11.9], [0, 11.93]], 'carved', wrap=0.1)
            f.add('garland', path=[[f.u(m + side * x), y] for x, y in ((1.12, 14.62), (1.13, 14.1), (1.12, 13.6), (1.05, 13.2), (0.9, 12.93), (0.66, 12.83), (0.42, 12.95))], d=0.2, radius=[0.07, 0.11, 0.12, 0.13, 0.13, 0.11, 0.08], finish='carved')
            f.wreath(m + side * 0.2, 12.98, 0.25, 0.085, 0.22, 'carved')
        f.wreath(m, 12.72, 0.27, 0.09, 0.27, 'carved')
        f.add('ball', at=[f.u(m), 12.76, 0.2], size=[0.1, 0.1, 0.1], finish='bronze')
        f.add('bar', path=[[f.u(m), 12.85, 0.25], [f.u(m), 14.1, 1.7]], radius=[0.03, 0.02], finish='iron')
        f.surround(item, 0.12, 0.07, 'carved', foot=False)
    # frieze and cornice below the pediment
    f.box(-10.07, 10.07, 14.95, 15.6, -0.1, 0.12, 'stone')
    cuts = [(-10.07, 0), *[(m + side * 0.72, side * 0.12) for m in bays for side in (-1, 1)], (10.07, 0)]
    for (a, lean), (b, other) in zip(cuts, cuts[1:]):
        f.add('prism', outline=[[f.u(a) + 0.01, 15.0], [f.u(b) - 0.01, 15.0], [f.u(b) - 0.01 + other, 15.57], [f.u(a) + 0.01 + lean, 15.57]], d=[0.1, 0.14], finish='stone')
    f.ledge(-10.12, 10.12, [[0.12, 15.58], [0.22, 15.63], [0.22, 15.72], [0.3, 15.8], [0.34, 15.86], [0.68, 15.95], [0.68, 16.05], [0.74, 16.1], [0.74, 16.42]], 'stone', wrap=2.3)
    f.ledge(-10.12, 10.12, [[0.74, 16.42], [0.8, 16.42], [0.8, 16.47], [-0.02, 16.5]], 'sheet', wrap=2.3)


def add_pediment(t):
    f = t.front([-10.9, 0], [10.9, 0])
    top = 21.35
    edge = lambda u: top - slope * abs(u)
    u = f.u
    line = [[u(-10.9), edge(10.9)], [u(0), top], [u(10.9), edge(10.9)]]
    hole = arch([u(-1.4), u(1.4), 17.2, 18.6], 1.4)
    f.add('wall', outline=[[u(-10.4), 16.45], [u(10.4), 16.45], [u(0), top - 0.2]], holes=[hole], reveal=0.35, d=0.02, finish='stone')
    f.add('window', rect=[u(-1.4), u(1.4), 17.2, 18.6], d=-0.33, style='lunette', rise=1.4)
    for x, half in [(k * 0.65, 0.05) for k in (-1, 0, 1)] + [(-0.975 + 0.217 * k, 0.014) for k in range(10) if k % 3]:
        f.box(x - half, x + half, 17.2, 17.2 + math.sqrt(1.33 ** 2 - x * x), -0.33, -0.27 if half > 0.02 else -0.3, 'frame')
    for y in (0.35, 0.7, 1.05):
        reach = math.sqrt(1.33 ** 2 - y * y)
        f.box(-reach, reach, 17.19 + y, 17.21 + y, -0.33, -0.3, 'frame')
    shape = [[-0.78, 0], [-0.7, 0.14], [-0.62, 0.18], [-0.5, 0.5], [-0.46, 0.68], [-0.02, 0.74], [-0.02, 0]]
    f.add('trim', path=line, shape=shape, finish='stone')
    f.add('trim', path=line, shape=[[-0.06, 0.7], [-0.06, 0.82], [0.03, 0.82], [0.03, -0.2]], finish='sheet')
    f.add('garland', path=[[u(0) + math.cos(a) * 1.78, 17.2 + math.sin(a) * 1.78] for a in [math.pi * k / 20 for k in range(21)]], d=0.12, radius=0.14, finish='carved')
    f.add('ball', at=[u(0), 18.98, 0.22], size=[0.2, 0.2, 0.12], finish='carved')
    f.box(-2.05, 2.05, 17.02, 17.2, -0.35, 0.18, 'carved')
    f.add('flag', foot=[u(-0.25), 17.3, 0.15], tip=[u(-1.6), 19.5, 2.7], width=1.35, length=3.4, colours=['#2b2a86'])
    f.add('flag', foot=[u(0.25), 17.3, 0.15], tip=[u(1.6), 19.5, 2.7], width=1.35, length=3.4, colours=['#c9a227', '#a3201f', '#1f1e1e'])


def add_portico(t):
    f = t.front([-10, 0], [10, 0])
    u = f.u
    for m in (-9.4, -5.55, -1.8, 1.8, 5.55, 9.4):
        shape = [[0.6, 0], [0.6, 0.12], [0.57, 0.13], [0.59, 0.2], [0.56, 0.28], [0.47, 0.34], [0.455, 0.42], [0.45, 1.5], [0.435, 2.5], [0.405, 3.86], [0.44, 3.9], [0.44, 3.97], [0.405, 4.0], [0.405, 4.12], [0.45, 4.18], [0.53, 4.3], [0.53, 4.34]]
        f.add('turned', at=[u(m), 0.75, 3.25], shape=shape, sides=24, finish='shaft')
        f.box(m - 0.6, m + 0.6, 5.08, 5.2, 2.65, 3.85, 'stone')
    # ceiling with coffers between the beams
    coffers = [[[u(m + x), y] for x, y in ((-1.45, 0.45), (1.45, 0.45), (1.45, 2.55), (-1.45, 2.55))] for m in bays]
    f.add('slab', outline=[[0, 0], [20, 0], [20, 3.8], [0, 3.8]], holes=coffers, y=[5.2, 5.6], finish='stone')
    f.add('shelter', corners=[[0, 5.2, 0], [20, 5.2, 0], [20, 5.2, 2.1], [0, 5.2, 2.1]])
    f.box(-10, 10, 5.6, 5.98, 0, 3.8, 'stone')
    f.ledge(-10, 10, [[0, 5.92], [0.08, 5.98], [0.1, 6.0], [0.1, 6.08], [0, 6.1]], 'stone', wrap=3.8, d=3.8)
    f.add('slab', outline=[[0, 0], [20, 0], [20, 3.8], [0, 3.8]], y=[6.0, 6.1], finish='foot')
    for m in bays:
        # hanging lamps under the ceiling
        f.add('turned', at=[u(m), 5.38, 1.5], shape=[[0.0, 0], [0.2, 0.02], [0.24, 0.12], [0.1, 0.2]], sides=12, finish='iron')
        f.add('lamp', at=[u(m), 5.34, 1.5], size=[0.3, 0.1, 0.3], height=4.4, colour='#ffe6c4')
    for m in (-7.65, -3.8, 3.8, 7.65):
        add_lion(f, u(m), 5.7, 3.8)
    # ironwork on the terrace
    for a, b, d0, d1, count in ((-9.85, 9.85, 3.62, 3.62, 23), ):
        f.add('railing', **{'from': [u(a), 6.16, d0]}, to=[u(b), 6.16, d1], height=0.8, count=count, pattern='sun', finish='iron')
    for m in (-9.85, 9.85):
        f.add('railing', **{'from': [u(m), 6.16, 0.1]}, to=[u(m), 6.16, 3.62], height=0.8, count=4, pattern='sun', finish='iron')
        f.box(m - 0.035, m + 0.035, 6.96, 7.02, 0, 3.65, 'iron')
        f.box(m - 0.02, m + 0.02, 6.12, 6.16, 0, 3.65, 'iron')
    f.box(-9.89, 9.89, 6.96, 7.02, 3.58, 3.66, 'iron')
    f.box(-9.89, 9.89, 6.12, 6.16, 3.6, 3.64, 'iron')
    for m in (-9.85, -7.65, -5.7, -3.8, -1.9, 0, 1.9, 3.8, 5.7, 7.65, 9.85):
        f.box(m - 0.03, m + 0.03, 6.08, 6.98, 3.59, 3.65, 'iron')
    for m in (-7.65, -3.8, 3.8, 7.65):
        f.box(m - 0.5, m + 0.5, 6.18, 6.94, 3.6, 3.62, 'iron')
        f.wreath(m, 6.56, 0.3, 0.06, 3.68, 'iron')
        for k in range(5):
            f.add('ball', at=[u(m) - 0.12 + 0.06 * k, 6.6 + 0.04 * (k % 2), 3.68], size=[0.05, 0.05, 0.05], finish='iron')
        f.add('prism', outline=[[u(m) - 0.12, 6.44], [u(m) + 0.12, 6.44], [u(m) + 0.17, 6.57], [u(m) - 0.17, 6.57]], d=[3.62, 3.7], finish='iron')
    # wall behind the columns
    for m in (-9.35, -5.6, -1.87, 1.87, 5.6, 9.35):
        f.pilaster(m, 0.95, 0.8, 5.2, 0.18, 'stone')
        f.ledge(m - 0.5, m + 0.5, [[0, 4.42], [0.05, 4.46], [0.05, 4.52], [0, 4.56], [0, 4.7], [0.1, 4.82], [0.1, 4.92], [0, 4.94]], 'carved', wrap=0.18, d=0.18)
        add_wall_lantern(f, u(m), 3.1, 0.18)
    for m in bays:
        f.surround([m, 1.85, 0.85, 4.6, '', 0], 0.16, 0.08, 'carved', foot=False)
        for side in (-1, 1):
            f.add('ball', at=[u(m) + side * 0.12, 2.0, -0.28], size=[0.03, 0.1, 0.04], finish='bronze')
    for m in (-4.75, 4.75):
        f.box(m - 0.24, m + 0.24, 1.75, 2.75, 0.02, 0.1, 'case')
        f.box(m - 0.19, m + 0.19, 1.8, 2.7, 0.1, 0.11, 'trim')


def add_lion(f, u, y, d):
    f.add('ball', at=[u, y, d + 0.02], size=[0.2, 0.22, 0.12], finish='bronze')
    f.add('ball', at=[u, y + 0.02, d + 0.13], size=[0.13, 0.14, 0.1], finish='bronze')
    f.add('ball', at=[u, y - 0.05, d + 0.2], size=[0.075, 0.06, 0.08], finish='bronze')
    for side in (-1, 1):
        f.add('ball', at=[u + side * 0.13, y + 0.15, d + 0.08], size=[0.045, 0.05, 0.03], finish='bronze')
        f.add('ball', at=[u + side * 0.055, y + 0.05, d + 0.215], size=[0.02, 0.016, 0.02], finish='dark')
    ring = [[u + math.sin(k / 12 * math.tau) * 0.1, y - 0.17 + math.cos(k / 12 * math.tau) * 0.1, d + 0.2] for k in range(13)]
    f.add('bar', path=ring, radius=0.014, finish='bronze')


def add_wall_lantern(f, u, y, d):
    f.add('bar', path=[[u, y + 0.42, d], [u, y + 0.5, d + 0.16], [u, y + 0.44, d + 0.27]], radius=0.02, finish='iron')
    f.add('turned', at=[u, y - 0.32, d + 0.27], shape=[[0.02, -0.08], [0.05, -0.02], [0.1, 0]], sides=6, finish='iron')
    f.add('lamp', at=[u, y, d + 0.27], size=[0.17, 0.5, 0.17], height=2.3, colour='#ffe6c4')
    for k in range(6):
        a = (k + 0.5) / 6 * math.tau
        f.add('bar', path=[[u + math.sin(a) * 0.105, y - 0.32, d + 0.27 + math.cos(a) * 0.105], [u + math.sin(a) * 0.16, y + 0.27, d + 0.27 + math.cos(a) * 0.16]], radius=0.011, sides=4, finish='iron')
    f.add('turned', at=[u, y + 0.27, d + 0.27], shape=[[0.19, 0], [0.2, 0.03], [0.13, 0.12], [0.05, 0.17], [0.03, 0.24]], sides=6, finish='iron')


def add_terrace(t):
    f = t.front([-10.6, 0], [10.6, 0])
    u = f.u
    f.box(-10.6, 10.6, -1, 0.8, -0.35, 4.05, 'foot')
    for k in range(4):
        f.box(-5.75, 5.75, -1, 0.64 - 0.16 * k, 4.0, 4.4 + 0.36 * k, 'foot')
    for side in (-1, 1):
        # walls beside the steps, then ramps that fall outwards
        a, b = sorted((side * 5.75, side * 6.65))
        f.box(a, b, -1, 0.75, 4.0, 5.9, 'foot')
        a, b = sorted((side * 6.6, side * 11))
        f.box(a, b, -1, 0.75, 4.0, 4.6, 'foot')
        ends = [[u(side * 11), -1], [u(side * 16.5), -1], [u(side * 16.5), 0.02], [u(side * 11), 0.75]]
        f.add('prism', outline=ends, d=[4.2, 4.6], finish='foot')
        ends = [[u(side * 10.6), -1], [u(side * 16.5), -1], [u(side * 16.5), -0.1], [u(side * 11), 0.72], [u(side * 10.6), 0.72]]
        f.add('prism', outline=ends, d=[2.6, 4.22], finish='foot')
        for a, b, y0, y1, n in ((6.7, 11, 0.75, 0.75, 9), (11, 16.5, 0.75, 0.02, 12)):
            f.add('railing', **{'from': [u(side * a), y0, 4.4]}, to=[u(side * b), y1, 4.4], height=0.95, count=n, pattern='posts', finish='iron')
            f.add('bar', path=[[u(side * a), y0 + 0.95, 4.4], [u(side * b), y1 + 0.95, 4.4]], radius=0.028, finish='iron')
    t.solids += [[[m + x, 3.25 + y] for x, y in ((-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5))] for m in (-9.4, -5.55, -1.8, 1.8, 5.55, 9.4)]
    t.solids += [[[side * 5.75, 4.0], [side * 6.65, 4.0], [side * 6.65, 5.9], [side * 5.75, 5.9]] for side in (-1, 1)]
    t.solids += [[[side * 6.6, 4.1], [side * 16.5, 4.1], [side * 16.5, 4.6], [side * 6.6, 4.6]] for side in (-1, 1)]
    # floor and steps for walkers: heights of the ground on a grid of the building
    t.rises.append(dict(ring=[[-10.6, 0], [10.6, 0], [10.6, 4.1], [-10.6, 4.1]], y=0.8))
    t.rises += [dict(ring=[[-5.75, 4.04 + 0.36 * k], [5.75, 4.04 + 0.36 * k], [5.75, 4.4 + 0.36 * k], [-5.75, 4.4 + 0.36 * k]], y=0.64 - 0.16 * k) for k in range(4)]


def add_stand(t, side):
    """Iron lamp stand on the wall beside the steps"""
    f = t.front([side * 6.2 - 1, 5.2], [side * 6.2 + 1, 5.2])
    y = 0.75
    f.box(side * 6.2 - 0.3, side * 6.2 + 0.3, y, y + 0.08, -0.3, 0.3, 'iron')
    for a, b in ((0.1, 0.22), (1.95, 2.1)):
        half = 0.235 - a * 0.035
        f.add('turned', at=[1, y, 0], shape=[[half * 1.5, a], [half * 1.56, (a + b) / 2], [half * 1.5, b]], sides=4, turn=45, finish='iron')
    for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        f.add('bar', path=[[1 + x * 0.23, y + 0.08, z * 0.23], [1 + x * 0.16, y + 2.1, z * 0.16]], radius=0.022, sides=4, finish='iron')
        curl = [[1 + x * (0.24 + 0.09 * math.sin(k / 5 * math.pi)), y + 0.05 + 0.3 * k / 5, z * (0.24 + 0.09 * math.sin(k / 5 * math.pi))] for k in range(6)]
        f.add('bar', path=curl, radius=0.02, sides=5, finish='iron')
    for y0, y1 in ((0.25, 1.05), (1.75, 1.95)):
        a, b = 0.23 - 0.033 * y0, 0.23 - 0.033 * y1
        for sx, sz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            for flip in (-1, 1):
                p = [1 + sx * a - sz * flip * a, y + y0, sz * a + sx * flip * a]
                q = [1 + sx * b + sz * flip * b, y + y1, sz * b - sx * flip * b]
                f.add('bar', path=[p, q], radius=0.011, sides=4, finish='iron')
    for d in (0.19, -0.19):
        f.add('ball', at=[1, y + 1.4, d], size=[0.05, 0.05, 0.04], finish='iron')
        for k in range(10):
            a = k / 10 * math.tau
            f.add('ball', at=[1 + math.sin(a) * 0.1, y + 1.4 + math.cos(a) * 0.1, d], size=[0.034, 0.034, 0.016], finish='trim')
    f.add('turned', at=[1, y + 2.1, 0], shape=[[0.26, 0], [0.28, 0.05], [0.12, 0.13], [0.1, 0.22], [0.17, 0.32]], sides=8, finish='iron')
    f.add('lamp', at=[1, y + 2.83, 0], size=[0.36, 0.72, 0.36], height=3.6, colour='#ffe6c4')
    for k in range(8):
        a = (k + 0.5) / 8 * math.tau
        f.add('bar', path=[[1 + math.sin(a) * 0.19, y + 2.42, math.cos(a) * 0.19], [1 + math.sin(a) * 0.3, y + 3.22, math.cos(a) * 0.3]], radius=0.014, sides=4, finish='iron')
    f.add('turned', at=[1, y + 3.2, 0], shape=[[0.34, 0], [0.36, 0.05], [0.31, 0.1], [0.27, 0.22], [0.16, 0.33], [0.05, 0.38], [0.06, 0.44], [0.0, 0.52]], sides=16, finish='iron')


def add_wing(t, side):
    edge = -18.1 if side < 0 else 17.8
    a, b = (edge, -10) if side < 0 else (10, edge)
    f = t.front([a, -2.3], [b, -2.3])
    u = f.u
    m = side * 13.92
    ground = [m, 1.85, 1.95, 4.45, 'ground', 0]
    first = [m, 1.85, 7.2, 10.35, 'wing', 0]
    f.holes([ground], 'stone', 0.9, 6.75, a, b, 0.32, 'stone', joints)
    f.box(a, b, -1.6, 0.9, -0.3, 0.06, 'foot')
    f.holes([first], 'stone', 6.75, 12.25, a, b, 0.32, 'stone')
    f.ledge(a, b, belt(6.72, 0.28, 0.12), 'carved')
    f.sill(first, 'carved')
    f.sill(ground, 'carved')
    f.surround(first, 0.16, 0.07, 'carved', foot=False)
    f.box(m - 1.25, m + 1.25, 10.45, 10.8, -0.1, 0.2, 'carved')
    f.ledge(m - 1.25, m + 1.25, [[0, 10.72], [0.1, 10.78], [0.1, 10.85], [-0.2, 10.9]], 'sheet', wrap=0.2, d=0.2)
    for x0, x1 in ((m - 2.5, m - 1.12), (m + 1.12, m + 2.5)):
        f.swag(x0, x1, 10.3, 0.45, 0.1, 0.1, 'carved', tails=0.85)
    f.meander(a + 0.1, b - 0.1, 12.0, 12.3, 'carved')
    f.ledge(a, b, belt(11.9, 0.08, 0.05), 'carved')
    f.ledge(a, b, crown(12.32, 0.4, 0.35), 'stone')
    f.add('slab', outline=[[u(a), -7.8], [u(b), -7.8], [u(b), 0.3], [u(a), 0.3]], y=[12.62, 12.74], finish='flat')
    f.add('railing', **{'from': [u(a) + 0.1, 12.8, 0.1]}, to=[u(b) - 0.1, 12.8, 0.1], height=0.8, count=9, pattern='sun', finish='iron')
    f.box(a, b, 13.6, 13.66, 0.06, 0.14, 'iron')
    f.box(a, b, 12.76, 12.8, 0.08, 0.12, 'iron')
    f.box(side * 16.5 - 0.9, side * 16.5 + 0.9, 2.6, 3.35, 0, 0.05, 'bronze')
    f.box(side * 16.5 - 0.82, side * 16.5 + 0.82, 2.68, 3.27, 0.05, 0.065, 'dark')
    # return wall between the wing and the middle block
    r = t.front([side * 10.07, -2.4], [side * 10.07, 0]) if side < 0 else t.front([10.07, 0], [10.07, -2.4])
    lo, hi = -2.4, 0
    s = t.front([side * 10.07, -10], [side * 10.07, -2.4]) if side < 0 else t.front([10.07, -2.4], [10.07, -10])
    s.holes([], 'stone', 12.6, 15.6, -10, -2.4, 0.1, 'stone')
    s.ledge(-10, -2.4, crown(15.6, 0.7, 0.75), 'stone')
    r.holes([], 'stone', -1, 15.0, lo, hi, 0.1, 'stone')
    r.box(lo, hi, 15.0, 15.6, -0.1, 0.1, 'stone')
    # outer end of the wing: two doors below a blind arch
    e = t.front([edge, -10], [edge, -2.3]) if side < 0 else t.front([edge, -2.3], [edge, -10])
    mid = -6.15
    pair = [[mid - 1.05, 1.5, 0.05, 3.5, 'door', 0], [mid + 1.05, 1.5, 0.05, 3.5, 'door', 0]]
    niche = [mid, 4.5, 3.75, 6.1, '', 2.2]
    e.holes(pair, 'stone', -1.6, 3.75, -10, -2.3, 0.35, 'stone')
    e.holes([niche], 'stone', 3.75, 6.75, -10, -2.3, 0.14, 'stone')
    e.box(mid - 2.25, mid + 2.25, 3.75, 6.1, -0.3, -0.14, 'stone')
    line = arch([*e.span(mid - 2.25, mid + 2.25), 3.9, 6.1], 2.2)[2:]
    e.add('trim', path=line[::-1], shape=[[0, 0], [0, 0.07], [0.32, 0.07], [0.32, 0]], finish='carved')
    e.ledge(mid - 2.4, mid + 2.4, crown(3.68, 0.2, 0.3), 'carved', wrap=0.3, d=0.02)
    for x in (mid - 1.05, mid + 1.05):
        add_wall_lantern(e, e.u(x), 4.35, 0.02)
    e.holes([[mid, 1.4, 7.4, 10.1, 'wing', 0]], 'stone', 6.75, 12.25, -10, -2.3, 0.3, 'stone')
    e.surround([mid, 1.4, 7.4, 10.1, '', 0], 0.16, 0.07, 'carved')
    e.ledge(-10, -2.3, belt(6.72, 0.28, 0.12), 'carved')
    e.meander(-9.9, -2.4, 12.0, 12.3, 'carved')
    e.ledge(-10, -2.3, crown(12.32, 0.4, 0.35), 'stone')
    e.add('railing', **{'from': [0.1, 12.8, -0.1]}, to=[7.6, 12.8, -0.1], height=0.8, count=9, pattern='sun', finish='iron')
    e.box(-10, -2.3, 13.6, 13.66, -0.14, -0.06, 'iron')


def add_tower(t, side):
    """Stair house behind the wing"""
    edge = -18.1 if side < 0 else 17.8
    f = t.front([edge, -21.8], [edge, -10]) if side < 0 else t.front([edge, -10], [edge, -21.8])
    low = [[-12.0, 1.3, 0.05, 2.9, 'sideDoor', 0], [-14.6, 0.95, 0.05, 2.15, 'plainDoor', 0], [-16.6, 0.6, 1.5, 2.3, 'small', 0], [-18.6, 1.1, 1.3, 2.9, 'small', 0]]
    f.holes(low, 'stone', -0.4, 6.75, -21.8, -10, 0.3, 'stone', joints)
    f.box(-21.8, -13.0, -1.8, -0.4, -0.3, 0.06, 'foot')
    f.box(-13.0, -10, -1.8, -0.4, -0.3, 0.02, 'foot')
    add_wall_lantern(f, f.u(-12.0), 3.55, 0)
    upper = [[m, 1.35, 7.4, 9.9, 'tall', 0] for m in (-12.9, -15.9, -18.9)]
    f.holes(upper, 'stone', 6.75, 13, -21.8, -10, 0.3, 'stone', [7.2, 7.65, 8.1, 8.55, 9, 9.45, 9.9, 10.35, 10.8, 11.25])
    f.ledge(-21.8, -10, belt(6.72, 0.28, 0.12), 'carved')
    f.meander(-21.7, -10.1, 12.0, 12.3, 'carved')
    f.ledge(-21.8, -10, belt(12.4, 0.2, 0.12), 'carved')
    attic = [[m, 1.2, 13.6, 14.9, 'attic', 0] for m in (-12.9, -15.9, -18.9)]
    gable = [[f.u(-21.8), 13], [f.u(-10), 13], [f.u(-10), 16.45], [f.u(-15.9), 19.2], [f.u(-21.8), 16.45]]
    holes = [arch([*f.span(m - 0.6, m + 0.6), 13.6, 14.9], 0) for m in (-12.9, -15.9, -18.9)]
    f.add('wall', outline=gable, holes=holes, reveal=0.3, finish='stone')
    f.glaze(attic, -0.3)
    for item in attic:
        f.sill(item, 'carved')
    verge = [[f.u(-22.3) if side < 0 else f.u(-9.5), 16.3], [f.u(-15.9), 19.42], [f.u(-9.5) if side < 0 else f.u(-22.3), 16.3]]
    f.add('trim', path=verge, shape=[[-0.4, 0], [-0.3, 0.3], [0, 0.35], [0, -0.1]], finish='stone')
    f.pipe(-21.6, -0.6, 16.3, 'pipe')
    # walls above the terrace and above the hall
    a, b = (edge, -10) if side < 0 else (10, edge)
    n = t.front([a, -10], [b, -10])
    items = [[side * 12.6, 1.2, 13.6, 14.9, 'attic', 0], [side * 15.6, 1.2, 13.6, 14.9, 'attic', 0]]
    n.holes(items, 'stone', 12.6, 16.5, a, b, 0.3, 'stone')
    n.ledge(a, b, crown(16.1, 0.5, 0.5), 'stone')
    back = t.front([b, -21.8], [a, -21.8])
    back.holes([], 'plaster', 12.5, 16.5, a, b, 0.1, 'plaster')
    back.ledge(a, b, crown(16.1, 0.5, 0.5), 'trim')
    r = t.front([-1, 0], [1, 0])
    out = edge + side * 0.3
    for d in (-9.5, -22.3):
        eave, inner = [out, 16.55, d], [side * 10.3, 16.55, d]
        ridge, end = [side * 4.7, 19.45, -15.9], [out, 19.45, -15.9]
        t_plane(r, [eave, inner, ridge, end], 'tile')


def t_plane(front, points, finish):
    """Piece of a roof whose first two points are the eaves, in either direction"""
    (ax, ay, az), (bx, by, bz), (cx, cy, cz) = points[0], points[1], points[-1]
    # up part of the normal in the axes [right, up, out]
    up = (bz - az) * (cx - ax) - (bx - ax) * (cz - az)
    if up < 0:
        points = [points[1], points[0], *points[:1:-1]]
    front.add('plane', points=[[front.u(x), y, z] for x, y, z in points], finish=finish)


def add_hall_side(t, side):
    edge = -18.6 if side < 0 else 18.4
    f = t.front([edge, -44.5], [edge, -21.8]) if side < 0 else t.front([edge, -21.8], [edge, -44.5])
    axes = [-24.6, -28.2, -31.8, -35.4, -39, -42.6]
    f.holes([[m, 1.2, -0.75, 0.2, 'barred', 0] for m in axes], 'foot', -2, 0.65, -44.5, -21.8, 0.3, 'foot')
    f.ledge(-44.5, -21.8, [[0.06, 0.6], [0.06, 0.66], [0, 0.72]], 'foot')
    f.holes([[m, 1.25, 1.7, 3.5, 'small', 0] for m in axes], 'plaster', 0.65, 6.0, -44.5, -21.8, 0.24, 'plaster', joints)
    f.ledge(-44.5, -21.8, belt(5.9, 0.28, 0.1), 'trim')
    tall = [[m, 1.35, 6.9, 9.3, 'tall', 0] for m in axes]
    f.holes(tall, 'plaster', 6.0, 13, -44.5, -21.8, 0.24, 'plaster')
    for item in tall:
        f.sill(item, 'trim')
        f.surround(item, 0.13, 0.05, 'trim')
    f.meander(-44.4, -21.9, 11.2, 11.6, 'trim')
    f.ledge(-44.5, -21.8, belt(11.7, 0.18, 0.1), 'trim')
    f.ledge(-44.5, -21.8, crown(12.45, 0.55, 0.55), 'trim')
    f.pipe(-33.6, -1, 12.7, 'pipe')
    r = t.front([-1, 0], [1, 0])
    out = edge + side * 0.6
    top = 21.42
    y = lambda x: top - slope * abs(x)
    t_plane(r, [[side * 11, y(11), 0.72], [side * 11, y(11), -10], [0, top, -10], [0, top, 0.72]], 'tile')
    t_plane(r, [[out, y(out), -21.8], [out, y(out), -44.6], [0, top, -44.6], [0, top, -21.8]], 'tile')
    t_plane(r, [[side * 10.4, y(10.4), -10], [side * 10.4, y(10.4), -21.8], [0, top, -21.8], [0, top, -10]], 'tile')


def add_storeys(f, a, b, axes, foot, garlands=True, pipes=()):
    """Side of the stage house: banded foot, tall storey, attic above a meander"""
    f.holes([[m, 1.2, foot + 0.35, foot + 1.35, 'barred', 0] for m in axes], 'foot', foot - 1, 0.8, a, b, 0.3, 'foot')
    f.ledge(a, b, [[0.06, 0.75], [0.06, 0.81], [0, 0.87]], 'foot')
    low = [[m, 1.35, 1.2, 3.0, 'ground', 0] for m in axes] + [[m, 1.35, 4.45, 5.3, 'small', 0] for m in axes]
    f.holes(low, 'plaster', 0.8, 6.0, a, b, 0.24, 'plaster', joints)
    f.ledge(a, b, belt(5.9, 0.28, 0.1), 'trim')
    tall = [[m, 1.35, 7.0, 8.9, 'tall', 0] for m in axes]
    second = [[m, 1.35, 10.0, 11.25, 'attic', 0] for m in axes]
    attic = [[m, 1.25, 12.95, 13.85, 'small', 0] for m in axes]
    f.holes(tall + second, 'plaster', 6.0, 11.7, a, b, 0.24, 'plaster')
    f.holes(attic, 'plaster', 11.7, 14.7, a, b, 0.24, 'plaster')
    for item in tall + second + attic:
        f.sill(item, 'trim')
    for m in axes:
        for side in (-1, 1):
            f.pilaster(m + side * 0.95, 0.24, 6.3, 11.7, 0.05, 'trim')
    if garlands:
        for m, n in zip(axes, axes[1:]):
            if abs(n - m) < 5:
                c = (m + n) / 2
                f.swag(c - 0.55, c + 0.55, 11.1, 0.3, 0.06, 0.07, 'trim', tails=0.55)
    f.meander(a + 0.1, b - 0.1, 11.85, 12.3, 'trim')
    f.ledge(a, b, belt(12.42, 0.2, 0.14), 'trim')
    f.ledge(a, b, crown(14.15, 0.65, 0.65), 'trim')
    for place in pipes:
        f.pipe(place, foot, 14.4, 'pipe')


def add_stage(t):
    west = t.front([-18.9, -85.7], [-18.9, -44.5])
    add_storeys(west, -85.7, -44.5, spread(-85.7, -44.5, 10), -1.35, pipes=(-73.3, -57))
    back = t.front([-8.4, -85.7], [-18.9, -85.7])
    add_storeys(back, -18.9, -8.4, [-16.9, -13.65, -10.4], -1.2)
    east = t.front([44.2, -44.5], [44.2, -85.7])
    add_storeys(east, -85.7, -44.5, spread(-85.7, -44.5, 10), -1.0, pipes=(-73.3, -57))
    back = t.front([44.2, -85.7], [35.3, -85.7])
    add_storeys(back, 35.3, 44.2, [37.8, 41.7], -1.0)
    front = t.front([18.4, -44.5], [44.2, -44.5])
    add_storeys(front, 18.4, 44.2, spread(18.4, 44.2, 6), -0.9, pipes=(31.3,))
    front.box(19.4, 22.4, -0.9, 2.0, 0.02, 0.1, 'wood')
    small = t.front([-18.9, -44.5], [-18.4, -44.5])
    small.holes([], 'plaster', -2, 14.7, -18.9, -18.4, 0.1, 'plaster')
    # slopes up to the flat roof
    r = t.front([-1, 0], [1, 0])
    low = dict(a=-19.55, b=44.85, f=-43.9, r=-86.35, y=14.72)
    top = dict(a=-8.5, b=33.7, f=-54.9, r=-75.2, y=20.35)
    c = lambda q: [[q['a'], q['y'], q['f']], [q['b'], q['y'], q['f']], [q['b'], q['y'], q['r']], [q['a'], q['y'], q['r']]]
    p, q = c(low), c(top)
    for i in range(4):
        k = (i + 1) % 4
        t_plane(r, [p[i], p[k], q[k], q[i]], 'tile')
    t_plane(r, q, 'flat')
    for x, d in ((20, -80), (30, -80), (38, -65), (38, -55), (-13.5, -75)):
        y = 17.4
        r.add('turned', at=[r.u(x), y - 0.6, d], shape=[[0.3, 0], [0.3, 1.5], [0.42, 1.52], [0.42, 1.7], [0, 1.9]], sides=8, finish='flat')


def add_fly_tower(t):
    lines = [([-12.5, -44.5], [12.5, -44.5]), ([12.5, -44.5], [12.5, -66.5]), ([12.5, -66.5], [-12.5, -66.5]), ([-12.5, -66.5], [-12.5, -44.5])]
    for i, (a, b) in enumerate(lines):
        f = t.front(a, b)
        axis = f.axis
        lo, hi = sorted((a[axis], b[axis]))
        mid = (lo + hi) / 2
        axes = [] if i == 2 else [mid + k * 2.6 for k in (-1.5, -0.5, 0.5, 1.5)]
        small = [[m, 1.15, 23.4, 24.75, 'small', 0] for m in axes]
        tall = [[m, 1.15, 19.1, 22, 'tall', 0] for m in axes] if i % 2 else []
        f.holes(small + tall, 'plaster', 13, 28, lo, hi, 0.25, 'plaster')
        for item in small + tall:
            f.sill(item, 'trim', over=0.06, out=0.07)
        for y in (23.85, 21.1):
            ends = [lo + 0.3, *[m + s * 0.65 for m in axes for s in (-1, 1)], hi - 0.3] if y > 23 or tall else [lo + 0.3, hi - 0.3]
            for u0, u1 in zip(ends[::2], ends[1::2]):
                f.meander(u0, u1, y, y + 0.42, 'trim', out=0.03)
        f.ledge(lo, hi, crown(27.75, 0.6, 0.6), 'trim')
        f.pipe(lo + 0.5 if i == 3 else hi - 0.5, 15.5, 27.9, 'pipe')
    r = t.front([-1, 0], [1, 0])
    e, d0, d1, y = 13.1, -43.9, -67.1, 28.35
    apex = [0, 36.3, -55.5]
    share = 0.3
    cut = lambda p: [apex[k] + (p[k] - apex[k]) * share for k in range(3)]
    ring = [[-e, y, d0], [e, y, d0], [e, y, d1], [-e, y, d1]]
    for i in range(4):
        p, q = ring[i], ring[(i + 1) % 4]
        t_plane(r, [p, q, cut(q), cut(p)], 'tile')
        p, q = [[apex[0] + (c[0] - apex[0]) * 1.06, c[1] + 0.05, apex[2] + (c[2] - apex[2]) * 1.06] for c in (cut(p), cut(q))]
        t_plane(r, [p, q, [apex[0], apex[1] + 0.05, apex[2]]], 'copper')
    r.add('turned', at=[r.u(0), 36.1, -55.5], shape=[[0.35, 0], [0.14, 0.35], [0.1, 0.9], [0.3, 1.0], [0.42, 1.25], [0.42, 1.45], [0.28, 1.7], [0.08, 1.8], [0.05, 2.6], [0, 2.7]], sides=12, finish='copper')


def add_rear(t):
    """Long wing from the fifties at the back"""
    a, b, foot = -8.4, 35.3, -1.1
    f = t.front([b, -93.6], [a, -93.6])
    axes = [-3.4 + 3.0 * k for k in range(13)]
    door = 5
    rows = [(0.75, 2.5, 'modernHigh'), (3.8, 5.0, 'modern'), (6.1, 7.95, 'modernHigh'), (9.15, 10.35, 'modern')]
    items = [[m, 1.45, s, h, style, 0] for r, (s, h, style) in enumerate(rows) for k, m in enumerate(axes) if r or abs(k - door) > 1]
    entry = [axes[door], 3.4, -0.1, 2.5, 'glassDoor', 0]
    f.holes(items + [entry], 'plaster', -0.35, 12.0, a, b, 0.2, 'plaster')
    for item in items:
        f.sill(item, 'trim', over=0.05, out=0.05, tall=0.06)
        f.surround(item, 0.07, 0.03, 'trim')
    f.holes([[m, 1.2, -1.0, -0.5, 'barred', 0] for k, m in enumerate(axes) if abs(k - door) > 1], 'foot', foot - 1, -0.35, a, b, 0.2, 'foot')
    f.box(axes[door] - 4.4, axes[door] + 4.4, 2.75, 3.0, 0, 2.9, 'copper')
    for k in range(4):
        f.box(axes[door] - 2.6, axes[door] + 2.6, foot - 1, -0.1 - 0.2 * k, 0, 1.7 + 0.35 * k, 'foot')
    for x in (axes[door] - 2.4, axes[door] + 2.4):
        f.add('turned', at=[f.u(x), -0.1, 1.4], shape=[[0.07, 0], [0.07, 2.86]], sides=10, finish='dark')
    f.ledge(a, b, [[0, 11.95], [0.18, 12.0], [0.18, 12.2], [-0.3, 12.26]], 'sheet', wrap=7.9)
    # cloths with the names of the branches, as on the photo of 2015
    for m, words in ((-6.1, ['MUSIKTHEATER', 'SCHAUSPIEL', 'STAATSKAPELLE']), (34.2, [])):
        f.box(m - 0.75, m + 0.75, 5.0, 11.7, 0.1, 0.12, 'trim')
        for i, word in enumerate(words):
            u = f.u(m)
            f.add('letters', text=word, rect=[u - 0.6, u + 0.6, 9.9 - i * 1.7, 10.07 - i * 1.7], d=[0.121, 0.125], colour='#7c2723')
    south = t.front([a, -93.6], [a, -85.7])
    items = [[m, 1.0, s, h, 'modern', 0] for s, h, _ in rows for m in (-91.6, -89.4, -87.2)]
    south.holes(items, 'plaster', foot - 1, 12.0, -93.6, -85.7, 0.2, 'plaster')
    south.pipe(-92.9, foot, 11.6, 'pipe')
    north = t.front([b, -85.7], [b, -93.6])
    north.holes(items, 'plaster', foot - 1, 12.0, -93.6, -85.7, 0.2, 'plaster')
    r = t.front([-1, 0], [1, 0])
    t_plane(r, [[a, 12.2, -85.7], [b, 12.2, -85.7], [b, 12.2, -93.6], [a, 12.2, -93.6]], 'flat')


def box(a, b, f, r):
    return [[a, f], [b, f], [b, r], [a, r]]


def add_masses(t):
    y = lambda x: 21.42 - slope * abs(x)
    gable = lambda half, f, r: [[[half, f, y(half)], [half, r, y(half)], [0, r, 21.42], [0, f, 21.42]], [[-half, f, y(half)], [-half, r, y(half)], [0, r, 21.42], [0, f, 21.42]]]
    t.mass(box(-10.07, 10.07, -0.5, -10), -1, 15.6, gable(11, 0.72, -10))
    t.mass(box(-18.6, 18.4, -10, -44.5), -1, 12.4, gable(18.9, -21.8, -44.5))
    t.mass(box(-18.1, -10.07, -2.3, -10), -1, 12.6)
    t.mass(box(10.07, 17.8, -2.3, -10), -1, 12.6)
    for a, b in ((-18.1, -5), (5, 17.8)):
        t.mass(box(a, b, -10, -21.8), -1, 16.4, [[[a, -10, 16.5], [b, -10, 16.5], [b, -15.9, 19.4], [a, -15.9, 19.4]], [[a, -21.8, 16.5], [b, -21.8, 16.5], [b, -15.9, 19.4], [a, -15.9, 19.4]]])
    low, top = box(-19.4, 44.7, -44, -86.2), box(-8.5, 33.7, -54.9, -75.2)
    sides = [[[*low[i], 14.7], [*low[(i + 1) % 4], 14.7], [*top[(i + 1) % 4], 20.3], [*top[i], 20.3]] for i in range(4)]
    t.mass(box(-18.9, 44.2, -44.5, -85.7), -1.4, 14.6, [*sides, [[*p, 20.3] for p in top]])
    low = box(-13, 13, -44, -67)
    t.mass(box(-12.5, 12.5, -44.5, -66.5), -1, 28.2, [[[*low[i], 28.3], [*low[(i + 1) % 4], 28.3], [0, -55.5, 36.3]] for i in range(4)])
    t.mass(box(-8.4, 35.3, -85.7, -93.6), -1.2, 12.0, [[[*p, 12.2] for p in box(-8.4, 35.3, -85.7, -93.6)]])
