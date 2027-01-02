"""Street side of the Nativity monastery on Rozhdestvenka: yellow corner house, brick tower with the black gate, brick wall with the arched gate, yellow cells with a gable; after photos of 10 June 2026"""
import math
from kit import belt, spread
from town_front import TownFront, cornice, dress, foot, read_house, row
from moscow_churches import cross, faith, ring
from moscow_kazan import moscow_kazan

street = dict(trim='#f3efe6', frame='#d9d2c4', frameDark='#4a352a', roof='#a3493b', brick='#be7866', panel='#c27c6a', stone='#d9d2c6', board='#f4f2ec', slate='#8d9193', gold=('metal', '#e0b04a'), pipe='#c9c3b4')


def moscow_monastery():
    return [make().mark for make in (corner_house, brick_wall, abbess_cells, cathedral, moscow_kazan, hotel)]


def corner_house():
    """Rozhdestvenka 18/1: two storeys, pale below and yellow above, white belt, cut corner, dark red roof"""
    t = TownFront(49591166, 'Рождественка 18/1', read_house(49591166), 14.3, 7.6, dict(street, wall='#ead07a', base='#efe2b4', plinth='#cfc8b8', yard='#e6d28c'), near=.2)
    points = t.house['points']
    for k, n in ((0, 7), (7, 5), (8, 1)):
        f = t.wall(points[(k + 1) % 9], points[k]); w = f.width
        if w < 1.2: n = 0
        at = spread(0, w, n) if n else []
        dress(f, [(foot, 3.75, 'base', None, 0, w), (3.75, 7.6, 'wall', None, 0, w)], [row(at, .9, 2.6, 1.15, 'pair', dress='flat', width=.1), row(at, 4.7, 6.5, 1.1, 'twoDark', dress=None)])
        for u in at: f.box(u - .57, u + .57, .9, 2.6, -.1, -.04, 'board')
        f.box(0, w, foot, .3, 0, .07, 'plinth'); f.ledge(0, w, belt(3.6, .35, .14), 'trim', wrap=.1); cornice(f, 0, w, 7.1, .5, .5)
        f.pipe(.25, .2, 7.1, 'pipe', .2)
    t.close(dict(rows=[1, 4.7], pitch=3, w=1.1, h=1.7), slope=.4, cap=2.6)
    return t


def panels(f, a, b, tall, low=.65):
    """Brick wall on a white stone base up to `low`: pilasters, and between them a raised border around a flat field; sheet metal cover"""
    f.box(a, b, foot, tall, -.6, 0, 'panel')
    f.box(a, b, foot, low, 0, .2, 'stone')
    n = max(round((b - a) / 4.6), 1)
    for k in range(n + 1):
        u = a + (b - a) * k / n
        f.box(max(u - .42, a), min(u + .42, b), low, tall - .2, 0, .3, 'brick')
        f.box(max(u - .47, a), min(u + .47, b), tall - .62, tall - .5, .3, .37, 'brick')
    edges = [a + (b - a) * k / n for k in range(n + 1)]
    for u0, u1 in zip(edges, edges[1:]):
        for v0, v1, y0, y1 in ((u0, u0 + .8, low, tall), (u1 - .8, u1, low, tall), (u0, u1, tall - .8, tall), (u0, u1, low, low + .5)): f.box(v0, v1, y0, y1, 0, .17, 'brick')
    loose_bricks(f, a, b, low, tall)
    f.add('prism', outline=[[a, tall], [b, tall], [b, tall + .14], [a, tall + .14]], d=[-.85, .42], finish='roof')


def loose_bricks(f, a, b, low, tall):
    """Single painted bricks that stand a few millimetres proud of the courses, scattered by a fixed rule; those on fields, borders and pilasters follow the depth of each"""
    n = max(round((b - a) / 4.6), 1)
    part = (b - a) / n
    for k in range(round((b - a) * (tall - low) * 2.2)):
        u = a + .2 + (k * .61803 % 1) * (b - a - .45)
        y = low + .03 + round((k * .41421 * 1.7 % 1) * (tall - low - .15) / .077) * .077
        wide = .24 if k % 3 else .12
        near_post = (u + wide / 2 - a) % part
        aside = min(near_post, part - near_post)
        if .25 < aside < .57 or .65 < aside < .97: continue
        d = .3 if aside < .42 and y < tall - .7 else .17 if aside < .8 or y > tall - .8 or y < low + .5 else 0
        f.box(u, u + wide, y, y + .063, d, d + (.009 if k % 2 else .014), 'panel' if k % 5 == 0 else 'brick')


def brick_wall():
    """Round corner tower with a grey cone, black sheet gate, high brick wall and the arched main gate with a cross"""
    t = TownFront(464132543, 'Стена Рождественского монастыря', read_house(464132543), 14.1, 4.2, dict(street, wall='#be7866', base='#be7866', plinth='#d9d2c6', yard='#be7866', door='#1f2124'), near=.2)
    f = t.wall((69.9, -242.3), (70.2, -233.8)); w = f.width
    gate = (1.1, 4.7)
    panels(f, 0, gate[0], 4.2); panels(f, gate[1], w - 1.6, 4.2)
    f.box(*gate, 3.6, 4.5, -.6, .05, 'brick'); f.box(gate[0] - .1, gate[1] + .1, 4.5, 4.62, -.85, .3, 'roof')
    f.box(*gate, foot, 3.6, -.25, -.15, 'door')
    for k in range(1, 6): f.box(gate[0] + k * .6 - .02, gate[0] + k * .6 + .02, 0, 3.6, -.15, -.12, 'iron')
    for y in (1.2, 2.4): f.box(*gate, y - .02, y + .02, -.15, -.12, 'iron')
    u, d = w - 1.75, -.55
    f.add('turned', at=[u, foot, d], shape=[[2.0, 0], [2.0, 3.4], [1.9, 3.5], [1.9, 7.1], [2.05, 7.2], [2.05, 7.4]], sides=28, finish='brick')
    f.add('turned', at=[u, foot, d], shape=[[2.03, 0], [2.03, 3.35], [1.9, 3.45]], sides=28, finish='stone')
    f.add('turned', at=[u, 4.85, d], shape=[[2.3, 0], [2.3, .06], [.32, 1.9], [.32, 2.3], [.4, 2.35], [.05, 2.7]], sides=28, finish='slate')
    f.add('bar', path=[[u, 7.4, d], [u, 8.9, d]], radius=.03, sides=5, finish='iron')
    f.add('prism', outline=[[u, 8.2], [u + .7, 8.3], [u + .55, 8.5], [u + .7, 8.7], [u, 8.75]], d=[d - .01, d + .01], finish='iron')
    t.close(slope=.2, cap=.8)
    g = t.add_wall((69.3 - t.origin[0], -267.7 - t.origin[1]), (69.9 - t.origin[0], -242.3 - t.origin[1]))
    long = math.dist((69.3, -267.7), (69.9, -242.3))
    panels(g, 7.4, long, 3.6, -.1)
    # main gate: arch of 3.6 m between broad piers
    m, half, tall = 3.7, 1.8, 5.2
    g.add('wall', outline=g.corners(0, 7.4, foot, tall), holes=[[[m - half, foot + .01], [m + half, foot + .01], *[[m + math.cos(math.pi * k / 14) * half, 2 + math.sin(math.pi * k / 14) * half] for k in range(15)]]], reveal=.9, d=.3, finish='brick')
    g.box(0, 7.4, tall - .5, tall - .15, .3, .45, 'brick'); g.box(-.1, 7.5, tall, tall + .14, -.8, .6, 'roof')
    for u0, u1 in ((0, m - half), (m + half, 7.4)): g.box(u0, u1, foot, .3, .3, .42, 'stone'); g.box(u0, u0 + .02, foot, tall, -.5, .3, 'brick'); g.box(u1 - .02, u1, foot, tall, -.5, .3, 'brick')
    for s in (-1, 1): g.box(m + s * 2.15 - .4, m + s * 2.15 + .4, 1.85, 2.1, .3, .42, 'trim')
    g.box(m - .2, m + .2, 3.75, 4.5, .3, .45, 'trim')
    for s in (-1, 1): g.box(m + s * .88 - .8, m + s * .88 + .8, .08, .75, -.16, -.1, 'iron')
    gate_turret(g, m, tall)
    gate_cross(g, m, tall + 1.95)
    for u, y, radius in ((m, 2.95, .5), (m - .88, 1.75, .48), (m + .88, 1.75, .48)): wheel(g, u, y, radius)
    for s in (-1, 1):
        g.box(m + s * 2.75 - .45, m + s * 2.75 + .45, .3, tall - .5, .3, .4, 'brick'); g.box(m + s * 2.75 - .28, m + s * 2.75 + .28, .6, tall - .9, .4, .44, 'panel')
    for k in range(13):
        u = m - half + .15 + k * .275
        g.add('bar', path=[[u, .05, -.2], [u, 2 + math.sqrt(max(half ** 2 - (u - m) ** 2, 0)), -.2]], radius=.016, sides=4, finish='iron')
    for y in (.1, 1.1, 2): g.add('bar', path=[[m - half, y, -.2], [m + half, y, -.2]], radius=.025, sides=4, finish='iron')
    return t


def gate_turret(g, m, tall):
    """Square brick turret on the gate with a sunk field and a low sheet metal tent"""
    g.box(m - .9, m + .9, tall + .1, tall + 1.3, -1.15, .2, 'brick')
    g.box(m - 1, m + 1, tall + 1.18, tall + 1.3, -1.25, .3, 'brick')
    for u0, u1, y0, y1 in ((m - .32, m - .2, .35, 1.05), (m + .2, m + .32, .35, 1.05), (m - .32, m + .32, .35, .47), (m - .32, m + .32, .93, 1.05)): g.box(u0, u1, tall + y0, tall + y1, .2, .28, 'brick')
    corners = [[m - 1.12, .42], [m + 1.12, .42], [m + 1.12, -1.37], [m - 1.12, -1.37]]
    for (u0, d0), (u1, d1) in zip(corners, corners[1:] + corners[:1]): g.add('plane', points=[[u0, tall + 1.3, d0], [u1, tall + 1.3, d1], [m, tall + 1.85, -.47]], finish='roof')


def gate_cross(g, m, y):
    """Gilded cross with rays, discs at the ends and a crescent at the foot"""
    d, middle = -.47, y + 1.55
    g.add('bar', path=[[m, y - .15, d], [m, y + 2.25, d]], radius=.045, sides=6, finish='gold')
    g.add('bar', path=[[m - .62, middle, d], [m + .62, middle, d]], radius=.045, sides=6, finish='gold')
    for u, v in ((m, y + 2.25), (m - .62, middle), (m + .62, middle)):
        for a, b in ((0, 0), (.08, 0), (-.08, 0), (0, .08)): g.add('ball', at=[u + a, v + b, d], size=[.09, .09, .05], finish='gold')
    g.add('bar', path=[[m + .22 * math.cos(math.tau * k / 16), middle + .22 * math.sin(math.tau * k / 16), d] for k in range(17)], radius=.022, sides=5, finish='gold')
    for k in range(4):
        c, s = math.cos(math.pi / 4 + math.pi * k / 2), math.sin(math.pi / 4 + math.pi * k / 2)
        g.add('bar', path=[[m + .1 * c, middle + .1 * s, d], [m + .46 * c, middle + .46 * s, d]], radius=.026, sides=4, finish='gold')
    g.add('bar', path=[[m + .32 * math.cos(math.pi * (1 + k / 10)), y + .72 + .32 * math.sin(math.pi * (1 + k / 10)), d] for k in range(11)], radius=.03, sides=5, finish='gold')
    g.add('bar', path=[[m - .22, y + 1.06, d], [m + .22, y + .96, d]], radius=.03, sides=5, finish='gold')


def wheel(g, u, y, radius):
    """Iron wheel with a hub and twelve spokes in the gate"""
    for r, thick in ((radius, .028), (radius * .28, .03)): g.add('bar', path=[[u + r * math.cos(math.tau * k / 20), y + r * math.sin(math.tau * k / 20), -.13] for k in range(21)], radius=thick, sides=5, finish='iron')
    for k in range(12):
        c, s = math.cos(math.tau * k / 12), math.sin(math.tau * k / 12)
        g.add('bar', path=[[u + radius * .28 * c, y + radius * .28 * s, -.13], [u + radius * c, y + radius * s, -.13]], radius=.016, sides=4, finish='iron')


def abbess_cells():
    """Abbess cells: low yellow wing with small windows and a taller part with a wide gable at the gate"""
    t = TownFront(51258981, 'Игуменские кельи', read_house(51258981), 12.9, 6.1, dict(street, wall='#edc56a', base='#edc56a', plinth='#c9bda6', yard='#edc56a'), near=.2)
    f = t.wall((69.8, -302.1), (69.2, -267.8)); w = f.width
    a = w - 14; m = (a + w) / 2; eaves = 7.5
    low, high = spread(0, a, 10), spread(a, w, 5)
    dress(f, [(foot, 6.1, 'wall', None, 0, a)], [row(low, 1.5, 2.4, .8, 'one', dress=None), row(low, 3.9, 5.1, .85, 'two', dress='flat', width=.08)])
    dress(f, [(foot, eaves, 'wall', None, a, w)], [row(high, 1.1, 2.9, 1.3, 'one', dress=None), row(high, 4.6, 6.6, 1.25, 'two', dress='flat', width=.08)], d=.12)
    for u in low: f.box(u - .4, u + .4, 1.5, 2.4, -.08, .02, 'board')
    for u in high: f.box(u - .65, u + .65, 1.1, 2.9, 0, .14, 'board')
    for u0, u1, d in ((0, a, 0), (a, w, .12)): f.box(u0, u1, foot, .35, d, d + .07, 'plinth')
    f.ledge(0, a, belt(3.05, .2, .12), 'trim'); f.ledge(a, w, belt(3.55, .22, .14, .12), 'trim', d=.12)
    f.ledge(0, a, belt(5.75, .35, .4), 'trim')
    f.box(a, w, 6.1, eaves, -8.5, .0, 'wall'); f.box(a, a + .02, foot, eaves, 0, .12, 'wall')
    f.ledge(a, w, belt(eaves - .2, .25, .35, .12), 'trim', wrap=.3, d=.12)
    f.add('prism', outline=[[a, eaves], [w, eaves], [m, eaves + 3]], d=[-8.5, .12], finish='wall')
    for s in (-1, 1):
        side = [[m, eaves + 3], [m + s * 7.5, eaves - .2], [m + s * 7.5, eaves], [m, eaves + 3.22]]
        f.add('prism', outline=side[::s], d=[-8.8, .5], finish='roof')
        f.add('prism', outline=[[u, y - .25] for u, y in side][::s], d=[.12, .42], finish='trim')
    f.add('window', rect=[m - .4, m + .4, eaves + .7, eaves + 1.8], d=.14, style='two')
    f.surround([m, .8, eaves + .7, eaves + 1.8, None, 0], .1, .08, 'trim', .12)
    for u in (a - .2, .3): f.pipe(u, .2, 5.9, 'pipe', .2)
    for u in (m - 3, m + 1): f.box(u, u + 1.3, eaves + 1, eaves + 4.2, -6, -4.8, 'wall'); f.box(u - .15, u + 1.45, eaves + 4.2, eaves + 4.4, -6.15, -4.65, 'roof')
    t.close(dict(rows=[1, 3.9], pitch=3, w=.9, h=1.4), slope=.45, cap=2.2, ring=[near(t, 69.4, -281.8), *t.points[1:], near(t, 77.5, -267.3), near(t, 77.5, -281.8)])
    return t


def near(t, x, z):
    return x - t.origin[0], z - t.origin[1]


def cathedral():
    """Nativity cathedral of 1505: low white gallery, cube with round gables and one dome; from general knowledge, no photo at hand"""
    t = TownFront(51259167, 'Собор Рождества Богородицы', read_house(51259167), 13.9, 5.2, dict(faith, wall='#efebe2', base='#efebe2', plinth='#cfcac0', yard='#efebe2', roof='#7f8b86', dome='#6f7674'), near=.2)
    points = t.house['points']
    for k in range(len(points)):
        f = t.wall(points[(k + 1) % len(points)], points[k])
        at = spread(0, f.width, round(f.width / 5)) if f.width > 5 else []
        dress(f, [(foot, 5.2, 'wall', None, 0, f.width)], [row(at, 1.8, 3.9, 1, 'arched', .5, dress='flat', width=.2)])
        cornice(f, 0, f.width, 4.7, .5, .35)
    t.close(slope=.25, cap=2)
    middle = near(t, 116.5, -274)
    cube = ring(middle, 9.2, 4)
    for k, right in enumerate(cube):
        left = cube[(k + 1) % 4]; f = t.add_wall(left, right); long = math.dist(left, right)
        dress(f, [(5, 13, 'wall', None, 0, long)], [row([long / 2], 8, 11, .8, 'arched', .4, dress=None)])
        for j in range(4): f.pilaster(min(max(long * j / 3, .4), long - .4), .7, 5, 12.4, .2, 'trim')
        f.ledge(0, long, belt(12.4, .3, .3), 'trim', wrap=.2)
        for j in range(3): gable(f, long * (j + .5) / 3, long / 6 - .1, 13, 0)
        for j in range(2): gable(f, long * (j + 1) / 3, long / 7, 15.1, -2)
    t.body(cube, 13)
    flat = ring(middle, 5.6, 4)
    t.body(flat, 15.1)
    f = t.add_wall((middle[0] - .5, middle[1]), (middle[0] + .5, middle[1]))
    f.add('turned', at=[.5, 13, 0], shape=[[8.8, 0], [6.6, 2.1], [4.2, 3.9], [2.6, 4.4]], sides=4, finish='roof')
    f.add('turned', at=[.5, 17, 0], shape=[[2.5, 0], [2.5, 5], [2.8, 5.3], [2.8, 5.6]], sides=28, finish='wall')
    for k in range(8):
        a, b = ring(middle, 2.56, 8)[k], ring(middle, 2.56, 8)[(k + 1) % 8]
        t.add_wall(b, a).add('window', rect=[.8, 1.15, 18.2, 21], d=.12, style='one')
    f.add('turned', at=[.5, 22.6, 0], shape=[[2.7, 0], [3.0, .7], [2.9, 1.5], [2.2, 2.5], [1.1, 3.4], [.35, 4.1], [.08, 4.9]], sides=28, finish='dome')
    cross(f, (.5, 0), 27.5, 2.6)
    return t


def gable(f, u, half, y, d):
    arch = [[u + math.cos(math.pi * k / 12) * half, y + math.sin(math.pi * k / 12) * half] for k in range(13)]
    f.add('prism', outline=arch, d=[d - 2.2, d + .1], finish='wall')
    f.add('prism', outline=[*[[u + (q - u) * 1.1, y + (h - y) * 1.1] for q, h in arch], *arch[::-1]], d=[d - 2.3, d + .3], finish='roof')


def hotel():
    """Red brick house behind the monastery wall: two wings and a middle that stands out, white frames around cream windows, toothed friezes, rails and a dormer on the dark red roof; the sides not seen from the street are guessed"""
    t = TownFront(51259124, 'Гостиничный корпус Рождественского монастыря', read_house(51259124), 13.76, 11.9, dict(street, brick='#c96a4e', wall='#c4644a', base='#c4644a', yard='#c4644a', frame='#dcb878', roof='#6b2028', rail='#c9c5b8', tin=('metal', '#b9bdbe'), dent='#a04a36'), near=.2)
    t.mark.data['patterns']['rails'] = [dict(path=[[0, 0], [0, 1]], radius=.022), dict(path=[[0, 1], [1, 1]], radius=.022), dict(path=[[0, .5], [1, .5]], radius=.016)]
    points = t.house['points']
    for k, at, pipes in ((4, [1.8, 3.6], 'left'), (2, [2.3, 5.1], 'both'), (0, [1, 3.2, 5.45], 'right')):
        brick_front(t.wall(points[k + 1], points[k]), at, pipes)
    for k in (1, 3):
        f = t.wall(points[k + 1], points[k]); w = f.width
        dress(f, [(foot, 11.9, 'wall', None, 0, w)], [])
        f.ledge(0, w, belt(6.5, .3, .14), 'trim'); cornice(f, 0, w, 11.22, .64, .55)
    t.close(dict(rows=[1.2, 4.1, 7.8], pitch=3, w=1, h=1.8), slope=.32, cap=2.2)
    a, b = near(t, *points[2]), near(t, *points[3])
    along = [(b[i] - a[i]) / math.dist(a, b) for i in (0, 1)]
    inward = (-along[1], along[0]) if -along[1] > 0 else (along[1], -along[0])
    back = [[p[i] + inward[i] * 7 for i in (0, 1)] for p in (b, a)]
    ring_up = [a, b, *back]
    kept, t.top = t.top, 11.75
    t.roof(ring_up, .32, .6, 1.3)
    t.mark.masses[-1]['ring'] = [list(p) for p in ring_up]
    t.top = kept
    dormer(t.add_wall(b, a), math.dist(a, b) / 2 - .1, 12.95)
    return t


def brick_front(f, at, pipes):
    """One part of the street side with windows at `at`; pipes: the ends that have a rain pipe"""
    w, top, string, low, sill, head = f.width, 11.9, 10.45, 6.5, 7.8, 9.6
    dress(f, [(foot, top, 'wall', None, 0, w)], [row(at, 1.2, 2.9, .95, 'tee', dress='flat', width=.16), row(at, 4.1, 5.8, .95, 'tee', dress='flat', width=.16), row(at, sill, head, .95, 'tee', dress='flat', width=.16)])
    fields = [(u - .82, u + .82) for u in at]
    edges = [0, *[v for a, b in fields for v in (max(a, 0), min(b, w))], w]
    for a, b in zip(edges[::2], edges[1::2]):
        if b - a > .04: f.box(a, b, low + .3, string, 0, .07, 'brick')
    for u in at:
        f.box(max(u - .8, 0), min(u + .8, w), low + .3, low + .42, 0, .07, 'brick'); f.box(u - .6, u + .6, sill - .62, sill - .2, 0, .06, 'brick')
    f.ledge(0, w, belt(low, .3, .16), 'trim', wrap=.1)
    f.ledge(0, w, belt(string, .16, .13), 'brick', wrap=.1)
    for u in at:
        f.box(u - .6, u + .6, string + .24, string + .6, 0, .012, 'dent')
        for k in range(8): f.box(u - .6 + k * .1586, u - .51 + k * .1586, string + .24, string + .5, 0, .07, 'brick')
        for v0, v1 in ((string + .5, string + .66), (string + .16, string + .24)): f.box(u - .7, u + .7, v0, v1, 0, .07, 'brick')
    cornice(f, 0, w, top - .68, .64, .55)
    f.box(-.5, w + .5, top - .05, top + .05, -.2, .68, 'roof')
    f.add('railing', **{'from': [.1, top + .1, -.1], 'to': [w - .1, top + .1, -.1]}, height=.85, count=max(round(w / .8), 1), pattern='rails', finish='rail')
    for u in dict(left=(.15,), right=(w - .15,), both=(.12, w - .12))[pipes]: f.pipe(u, .2, top - .7, 'tin', .2)


def dormer(f, m, y):
    """Small gabled dormer of red sheet metal with one cream window"""
    near_d, far_d = -1.3, -4
    f.box(m - .82, m + .82, y - 1.1, y + .98, far_d, near_d, 'roof')
    f.add('prism', outline=[[m - .82, y + .98], [m + .82, y + .98], [m, y + 1.5]], d=[far_d, near_d], finish='roof')
    for s in (-1, 1): f.add('prism', outline=[[m, y + 1.5], [m + s * 1.04, y + .84], [m + s * 1.04, y + .96], [m, y + 1.63]][::s], d=[far_d, near_d + .3], finish='roof')
    f.add('window', rect=[m - .43, m + .43, y, y + .88], d=near_d + .03, style='tee')
    f.surround([m, .86, y, y + .88, None, 0], .08, .05, 'frame', near_d)
