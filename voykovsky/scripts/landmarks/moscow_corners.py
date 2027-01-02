"""Large houses that close the views around the institute: Neglinnaya 15, the tower house behind the Sanduny lane and the Central Children's Store, after photos of 2017 to 2021"""
import math
from kit import belt, crown, spread
from town_front import TownFront, balcony, cornice, dress, foot, read_house, row
from kuznetsky_rows import steps

# painting on the blind gable of Zvonarsky 1: colour and corners in metres along the wall and above the foot
shapes = [
    ('rose', [(2.1, 26.9), (2.6, 27.1), (5.3, 24.2), (4.9, 23.8)]), ('coral', [(2.6, 27.3), (3, 27.4), (5.7, 24.5), (5.4, 24.2)]),
    ('navy', [(5.7, 25.6), (6.8, 26.4), (6.6, 25.2), (5.9, 24.9)]), ('wine', [(1.8, 21.7), (1.8, 26), (3.1, 24.4), (3.1, 22.2)]),
    ('rose', [(3.1, 24), (5, 22.9), (3.1, 21.9)]), ('navy', [(5.2, 24.1), (7.1, 24.3), (7.1, 22.8), (5.9, 22.3)]),
    ('sky', [(2.3, 21.7), (5.2, 22.9), (6.9, 22.2), (4.8, 20.9)]), ('wine', [(5, 22.1), (7.1, 22.1), (7.1, 19.8), (5.6, 20.3)]),
    ('coral', [(3.2, 21.3), (5.3, 20.9), (4.1, 19.4)]), ('wine', [(1.6, 21.3), (3.1, 20.9), (2.2, 18.1), (1.6, 18.3)]),
    ('navy', [(1.6, 18.2), (3.9, 19.3), (3.4, 17.3)]), ('rose', [(3.6, 19), (6.2, 19.9), (5.9, 17.8)]),
    ('sky', [(3.5, 17.6), (5.8, 17.7), (4.4, 15.7)]), ('wine', [(5.9, 19.2), (7.2, 19.4), (7.2, 15.9), (6, 16.3)]),
    ('coral', [(1.7, 17.2), (3.3, 17), (3.6, 14.9), (2, 15.3)]), ('navy', [(3.8, 15.6), (6, 16.1), (6.6, 14.2), (4.7, 13.9)]),
    ('sun', [(3.3, 14.8), (4.4, 15.1), (4.2, 13.3)]), ('wine', [(1.5, 14.9), (3.2, 14.5), (3.7, 12.4), (1.9, 12.1)]),
    ('sky', [(5, 13.6), (7.2, 15.2), (7, 12.4)]), ('coral', [(3.9, 13), (5.9, 12.8), (5.3, 10.9), (4.2, 10.8)]),
    ('navy', [(1.7, 11.8), (3.6, 12.1), (3.1, 9.6), (1.9, 9.8)]), ('wine', [(5.6, 12.3), (7, 12), (6.8, 9.4), (5.5, 10.2)]), ('sun', [(1.3, 11.3), (1.7, 11.2), (1.5, 10.3)]),
]


def moscow_corners():
    return [make().mark for make in (neglinnaya_15, lane_house, childrens_store, rozhdestvenka_1)]


def edge(t, k):
    points = t.house['points']
    return t.wall(points[(k + 1) % len(points)], points[k])


def longest(t, near):
    """Edge whose middle lies nearest to a place"""
    points = t.house['points']
    return min(range(len(points)), key=lambda k: math.dist(near, [(points[k][i] + points[(k + 1) % len(points)][i]) / 2 for i in (0, 1)]))


def neglinnaya_15():
    """Neglinnaya 15: white eclectic front with pairs of arched windows, a bay window and a tall archway in the middle"""
    t = TownFront(52877784, 'Неглинная 15', read_house(52877784), 1.9, 17, dict(wall='#ece7e0', trim='#f4f1ec', base='#e6e0d8', rose='#e2c2b4', plinth='#8f8a84', roof='#7b8386', frame='#4f4038', frameDark='#3a302b', yard='#ddd3c4', pipe='#a9afb3'), near=.2)
    f = edge(t, longest(t, (-173.8, 13.4)))
    long = f.width
    axes = [2.6, 6.4, 10.2, 14, 31, 34.9, 38.8, 42.9]
    pairs = [u + s * .68 for u in axes for s in (-1, 1)]
    m, arch_top = 22.6, 7.6
    rows = [row(axes + [17.6, 27.2], .7, 3.5, 2, 'shopsDark', dress=None), row(axes, 5.3, 8.6, 2.1, 'tripleDark', dress='flat', width=.2), row([17.6, 27.2], 5.3, 8.4, 1.1, 'arched', .55, dress='key', width=.2), row([m], .05, arch_top, 4.2, None, 2.1, dress=None), row(pairs, 9.9, 12.5, .95, 'arched', .47, dress='flat', width=.14), row([17.6, 27.2], 9.9, 12.4, 1.05, 'two', dress='gable', width=.2, tall=.7), row(pairs + [17.6, 27.2], 13.9, 15.7, .9, 'two', dress=None)]
    dress(f, [(foot, 4.6, 'base', .5, 0, long)], [dict(r, at=[u for u in r['at'] if u != m]) for r in rows[:1]])
    dress(f, [(4.6, 17, 'wall', None, 0, long)], [r for r in rows[1:] if r['at'] != [m]])
    # archway: drawn in front as a deep dark opening with a frame
    f.box(m - 2.1, m + 2.1, .05, 5.5, .02, .05, 'dark')
    f.add('prism', outline=[[m + math.cos(k * math.pi / 12) * 2.1, 5.5 + math.sin(k * math.pi / 12) * 2.1] for k in range(13)], d=[.02, .05], finish='dark')
    f.surround([m, 4.2, 0, arch_top, None, 2.1], .55, .2, 'trim', foot=False)
    # round reliefs over the pairs, posts between them, rose fields under the eaves
    for u in axes:
        f.add('prism', outline=[[u + math.cos(k * math.pi / 10) * 1.55, 12.3 + math.sin(k * math.pi / 10) * 1.1] for k in range(11)], d=[0, .09], finish='trim')
        f.add('ball', at=[u, 12.75, .08], size=[.3, .26, .1], finish='trim')
        for s in (-1, 0, 1): f.box(u + s * 1.3 - .14, u + s * 1.3 + .14, 13.8, 15.8, 0, .12, 'trim')
        for s in (-.68, .68): f.box(u + s - .5, u + s + .5, 15.72, 15.95, 0, .05, 'rose')
        f.box(u - 1.05, u + 1.05, 4.1, 4.5, 0, .1, 'rose')
    for u in [.35, *[(a + b) / 2 for a, b in zip(axes, axes[1:]) if b - a < 5], 15.9, 29, long - .35]: f.pilaster(u, .55, 4.7, 16, .16, 'trim')
    for y, tall in ((4.5, .3), (9, .35), (13.3, .3)): f.ledge(0, long, belt(y, tall, .28), 'trim', wrap=.25)
    cornice(f, 0, long, 16, 1, .85, pitch=.55)
    # bay window on consoles
    a, b, deep = m - 2.5, m + 1.7, 1.25
    dress(f, [(8.9, 13.2, 'wall', None, a, b)], [row([(a + b) / 2], 9.9, 12.3, 1.5, 'two', dress='flat', width=.18)], d=deep)
    for u in (a, b - .12): f.box(u, u + .12, 8.9, 13.2, 0, deep, 'wall')
    for k in range(4): f.box(a + .25 * (3 - k), b - .25 * (3 - k), 7.75 + .3 * k, 8.05 + .3 * k, 0, deep * (k + 1) / 4, 'trim')
    f.ledge(a, b, belt(8.8, .3, .2, deep), 'trim', wrap=.2, d=deep); f.ledge(a, b, crown(12.9, .45, .35, deep), 'trim', wrap=.35, d=deep)
    f.box(a, b, 13.2, 13.35, 0, deep, 'trim')
    f.add('railing', **{'from': [a, 13.35, deep - .05], 'to': [b, 13.35, deep - .05]}, height=.8, count=14, pattern='bars', finish='trim')
    balcony(f, 27.2, 2.4, 9.35, .95)
    for u in (.9, 15.6, 29.2, long - .9): f.pipe(u, .2, 16.1, 'pipe', .3)
    for u in axes: f.box(u - .35, u + .35, 17, 18.1, -1.6, -.6, 'trim'); f.box(u - .45, u + .45, 18.1, 18.3, -1.7, -.5, 'trim')
    t.close(dict(rows=[1, 5.3, 9.9, 13.9], pitch=3.2, w=1.1, h=1.9), slope=.35, cap=2.6)
    return t


def lane_house():
    """Tenement house of seven storeys that closes the Sanduny lane: white above a pink ground zone, slim bay tower, arched gateway"""
    t = TownFront(51257864, 'Звонарский переулок 1', read_house(51257864), 4.9, 30, dict(wall='#f0ece7', trim='#e6bfa9', base='#e4b89f', pale='#f3efe9', plinth='#8b6a60', roof='#7b8386', frame='#e8e8e6', frameDark='#5a473d', yard='#dfcbb9', pipe='#b5b2ad', gable='#d6cbc2', dark='#2b2523', wine='#7d3a42', navy='#39485c', sky='#7fb0b5', coral='#dd8f80', sun='#dfc46c', rose='#e6bdb0'), near=.2)
    f = edge(t, longest(t, (-102, -180)))
    long = f.width
    m = long * .42
    at = [u for u in spread(0, long, 11) if abs(u - m) > 2]
    levels = [7, 10.4, 13.8, 17.2, 20.6, 24, 27]
    rows = [row(at, .9, 3, 1.3, 'two', dress='flat', width=.15, trim='pale'), row(at, 4.2, 5.6, 1.2, 'arched', .6, dress='flat', width=.15, trim='pale')]
    rows += [row(at, y, y + 2, 1.4, 'two', dress='sill') for y in levels]
    dress(f, [(foot, 6.1, 'base', .5, 0, long), (6.1, 30, 'wall', None, 0, long)], rows)
    for u in spread(0, long, 11) + [0]:
        side = u + long / 22
        if u and abs(side - m) > 2.5 and side < long - .5: f.box(side - .28, side + .28, 6.2, 29, 0, .12, 'trim')
    for u in at:
        for y in levels[:-1]: f.box(u - .7, u + .7, y + 2.3, y + 2.75, 0, .06, 'trim')
    f.ledge(0, long, belt(5.9, .4, .35), 'trim', wrap=.3); f.ledge(0, long, belt(23.3, .3, .25), 'trim', wrap=.2)
    cornice(f, 0, long, 29.2, .8, .7, pitch=.7)
    # slim tower with five faces
    for k, (a, b) in enumerate((((m - 1.9, 0), (m - 1.2, 1.1)), ((m - 1.2, 1.1), (m + 1.2, 1.1)), ((m + 1.2, 1.1), (m + 1.9, 0)))):
        g = t.add_wall(*(place(t, p) for p in (a, b)))
        wide = math.dist(a, b)
        spots = [.62, wide - .62] if k == 1 else [wide / 2]
        dress(g, [(8.2, 32, 'pale', None, 0, wide)], [row(spots, y - .2, y + 2.1, .62, 'one', dress=None) for y in [9.4, *levels[1:]]], reveal=.12)
        for y in [*levels[1:]]: g.box(0, wide, y - .9, y - .45, 0, .08, 'trim')
        g.ledge(0, wide, crown(31.3, .7, .4), 'trim', wrap=.2)
    for k in range(4): f.box(m - 1.8 + .35 * (3 - k), m + 1.8 - .35 * (3 - k), 7 + .3 * k, 7.3 + .3 * k, 0, 1.1 * (k + 1) / 4, 'trim')
    f.add('prism', outline=[[m - 1.6, 32], [m + 1.6, 32], [m, 33.6]], d=[-1.5, 1.3], finish='roof')
    # gateway
    f.box(m - 1.7, m + 1.7, 0, 3.6, .02, .06, 'dark')
    f.add('prism', outline=[[m + math.cos(k * math.pi / 12) * 1.7, 3.6 + math.sin(k * math.pi / 12) * 1.7] for k in range(13)], d=[.02, .06], finish='dark')
    f.surround([m, 3.4, 0, 5.3, None, 1.7], .4, .2, 'pale', foot=False)
    painted_gable(t)
    side_balconies(edge(t, longest(t, (-114.3, -191.1))))
    t.close(dict(rows=levels, pitch=3.2, w=1.3, h=1.9), slope=.3, cap=2)
    return t


def side_balconies(f):
    """Narrow side beside the painted gable: one window and a small iron balcony on each upper floor"""
    m = f.width / 2
    levels = [7, 10.4, 13.8, 17.2, 20.6, 24, 27]
    dress(f, [(foot - 2, 6.1, 'base', .5, 0, f.width), (6.1, 30, 'yard', None, 0, f.width)], [row([m], y, y + 2.1, 1.3, 'two', dress=None) for y in levels])
    for y in levels[1:]: balcony(f, m, 2, y - .1, .8, 0, 'yard', brackets=False)


def painted_gable(t):
    """Blind wall towards Neglinnaya: courses of blocks and a dark arch below, a large painting of coloured shapes above, simplified after photo 764783324202314 of 2017"""
    f = edge(t, longest(t, (-116.8, -187.2)))
    long = f.width
    dress(f, [(foot - 2, 6.1, 'base', .5, 0, long), (6.1, 30, 'gable', None, 0, long)], [])
    f.box(0, long, foot - 2, -.4, 0, .08, 'plinth')
    f.box(long - 3.4, long - 1.6, foot, 1.2, .02, .05, 'dark')
    f.add('prism', outline=[[long - 2.5 + math.cos(k * math.pi / 10) * .9, 1.2 + math.sin(k * math.pi / 10) * .9] for k in range(11)], d=[.02, .05], finish='dark')
    f.ledge(0, long, belt(5.9, .4, .3), 'trim', wrap=.2)
    f.box(-.15, long + .15, 30, 30.9, -.5, .06, 'gable')
    for u in (.2, long - .2): f.box(u - .35, u + .35, 30.9, 31.3, -.6, .1, 'gable')
    for n, (colour, outline) in enumerate(shapes): f.add('prism', outline=turn_left(outline), d=[0, .012 + n * .0012], finish=colour)
    for u, y, r, colour in ((1.8, 23.1, .36, 'sun'), (5.5, 26.6, 1, 'coral'), (5.5, 26.6, .5, 'gable'), (4.6, 23.6, .95, 'sky')):
        f.add('prism', outline=[[u + math.cos(k * math.pi / 12) * r, y + math.sin(k * math.pi / 12) * r] for k in range(24)], d=[0, .06 + (.004 if colour == 'gable' else 0)], finish=colour)


def turn_left(outline):
    """Corners in the order the drawing needs, against the clock"""
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(outline, [*outline[1:], outline[0]]))
    return [list(p) for p in (outline if area > 0 else outline[::-1])]


def place(t, spot):
    """Local point of the last dressed front: metres along it and in front of it"""
    a, b = t.used[-1]
    long = math.dist(a, b)
    along = [(b[i] - a[i]) / long for i in (0, 1)]
    return [a[0] + along[0] * spot[0] - along[1] * spot[1], a[1] + along[1] * spot[0] + along[0] * spot[1]]


def childrens_store():
    """Central Children's Store on Lubyanka, 1957: pale stone in ruled courses over brown granite, giant glazed arches framed in granite"""
    t = TownFront(19569819, 'Центральный детский магазин', read_house(19569819), 5.2, 32.5, dict(wall='#ccbba9', trim='#d5c8b8', base='#4b3b36', granite='#594840', plinth='#40342f', canopy='#2b2d30', roof='#6f7677', frame='#5d6a78', steel='#6b7580', pane='#7f938f', step=('smoothStone', '#a39a94'), frameDark='#5b3a30', yard='#d6c8b8'), near=.2)
    glass = 'glass'
    t.mark.window('giant', 'frame', [[.2, 4, 1, 1, glass], [.2, 4, 2, 1, glass], [.2, 4, 2, 1, glass], [.2, 4, 2, 1, glass], [.2, 4, 1, 1, glass]], 'empty', frame=.16, leaf=.05, transom=.22, fan=dict(rays=4, rings=[.5]))
    doors = {2: -1.2, 4: -1.67, 5: -1.72}
    for near, count in (((85, 331), 7), ((154, 291), 10), ((214, 330), 4), ((145.8, 367), 8)):
        store_wall(edge(t, longest(t, near)), count, doors if near == (85, 331) else {})
    f = edge(t, longest(t, (85, 331)))
    arches = spread(0, f.width, 7)
    # the names over both doors are boards street-nedetsky-* and street-debarkader in sign-posters.json
    for k, y in doors.items(): entrance(f, arches[k], y, k)
    for near in ((88.7, 379.2), (84.1, 282.8), (224.7, 303.1)):
        f = edge(t, longest(t, near))
        dress(f, [(foot - 2, 4.6, 'base', None, 0, f.width), (4.6, 32.5, 'wall', .75, 0, f.width)], [])
        cornice(f, 0, f.width, 31.2, 1.3, 1.3)
    f = t.add_wall(*(t.used[1]))
    f.add('letters', text='ЦЕНТРАЛЬНЫЙ ДЕТСКИЙ МАГАЗИН', rect=[85.5, 94.5, 6.2, 6.9], d=[.35, .5], colour='#f4f1ea')
    t.close(slope=.06, eaves=.1, cap=.6)
    return t


def store_wall(f, count, doors):
    """Side with its arches; doors: pavement height at the arches one can walk into"""
    long = f.width
    pitch = long / count
    arches = spread(0, long, count)
    piers = [pitch * k for k in range(1, count)] + [1.6, long - 1.6]
    top = 32.5
    rows = [row([u for k, u in enumerate(arches) if k not in doors], .1, 22.6, 6.4, 'giant', 3.2, dress=None), *[row([arches[k]], y + .15, 22.6, 6.4, 'giant', 3.2, dress=None) for k, y in doors.items()], row(piers, .3, 3.2, 1.3, 'oneDark', dress=None), *[row(piers, y, y + 3, 1.3, 'oneDark', dress=None) for y in (6, 11.2, 16.4)], row(piers, 22.8, 24, 1, 'oneDark', dress=None)]
    ends = [0, *[u + s * 4.1 for u in arches for s in (-1, 1)], long]
    upper = steps(pitch / 8, pitch / 4, count * 4)
    small = [row(upper, y, y + 1.9, 1.2, 'oneDark', dress=None) for y in (26.2, 29)]
    dress(f, [(foot - 2, 25.2, 'wall', .5, 0, long)], rows, reveal=.9)
    dress(f, [(25.2, top, 'wall', None, 0, long)], small)
    for a, b in zip(ends[::2], ends[1::2]):
        for u0, u1 in split_around(a, b, piers): f.box(u0, u1, foot - 2, 4.6, 0, .22, 'base')
        for u in piers:
            if a < u < b:
                for y0, y1 in ((foot - 2, .3), (3.2, 4.6)): f.box(max(u - .66, a), min(u + .66, b), y0, y1, 0, .22, 'base')
    for k, u in enumerate(arches):
        for a, b in ((u - 4.1, u - 3.2), (u + 3.2, u + 4.1)) if k in doors else ((u - 4.1, u + 4.1),): f.box(a, b, foot - 2, .1, 0, .22, 'base')
        f.surround([u, 6.4, doors.get(k, 0), 22.6, None, 3.2], .75, .3, 'granite', foot=False)
        f.surround([u, 7.9, 4.6, 23.35, None, 3.95], .35, .12, 'trim', foot=False)
        for y in (4.4, 9, 13.5, 18): f.box(u - 3.2, u + 3.2, y, y + .3, -.9, -.78, 'steel')
    # the deep openings in the piers are lined with granite
    for u in piers:
        for y0, y1 in ((.3, 3.2), (6, 9), (11.2, 14.2), (16.4, 19.4)):
            for a, b in ((u - .65, u - .58), (u + .58, u + .65)): f.box(a, b, y0, y1, -.9, .02, 'granite')
            f.box(u - .65, u + .65, y1 - .07, y1, -.9, .02, 'granite'); f.box(u - .65, u + .65, y0, y0 + .07, -.9, .06, 'granite')
    f.ledge(0, long, belt(24.9, .4, .4), 'trim', wrap=.3)
    for u in steps(0, pitch / 4, count * 4 + 1): f.pilaster(min(max(u, .4), long - .4), .7, 25.3, top - 1.4, .15, 'trim')
    cornice(f, 0, long, top - 1.4, 1.4, 1.4, pitch=.9)


def entrance(f, u, y, k):
    """Way in at the pavement: a flat granite landing, steel doors, the middle one a turning door in a drum under the north arch, and a thin glass canopy on rods"""
    f.box(u - 3.9, u + 3.9, y - 1, y + .15, -.9, 1.5, 'step')
    f.box(u - 4.3, u + 4.3, y - 1, y + .02, -.9, 1.95, 'step')
    low, high = y + .15, y + 2.75
    for x in (u - 3.1, u - 1.55, u, u + 1.55, u + 3.1): f.box(x - .06, x + .06, low, y + 4.2, -.6, -.3, 'frame')
    for v in (high, low + .1): f.box(u - 3.2, u + 3.2, v - .08, v + .08, -.6, -.3, 'frame')
    if k == 2:
        f.add('turned', at=[u, high, -.1], shape=[[1.45, 0], [1.45, .5], [0, .52]], sides=28, finish='steel')
        for n in range(9):
            turn = math.pi * n / 8
            f.add('bar', path=[[u + 1.4 * math.cos(turn), v, -.1 + 1.4 * math.sin(turn)] for v in (low, high)], radius=.035, sides=5, finish='frame')
    f.box(u - 3.5, u + 3.5, y + 4.3, y + 4.34, -.3, 2.3, 'pane')
    for v in (-.28, 1, 2.28): f.box(u - 3.5, u + 3.5, y + 4.2, y + 4.3, v - .04, v + .04, 'steel')
    for x in (u - 3.1, u - 1.05, u + 1.05, u + 3.1): f.add('bar', path=[[x, y + 6, -.3], [x, y + 4.36, 2]], radius=.028, sides=5, finish='steel')


def split_around(a, b, doors):
    """Stretches from a to b without the small granite doorways"""
    inside = sorted(u for u in doors if a < u < b)
    cuts = [a, *[v for u in inside for v in (max(u - .65, a), min(u + .65, b))], b]
    return [(u0, u1) for u0, u1 in zip(cuts[::2], cuts[1::2]) if u1 - u0 > .02]


def rozhdestvenka_1():
    """Office house opposite the Children's Store: dark granite below, arched and square windows with brown frames, stone balconies, a dark open storey under wide eaves; bays spaced after a photo, the long side on Teatralny proezd repeats them after photo 764216410921250, sides to the yard guessed"""
    t = TownFront(37453461, 'Рождественка 1 с1', read_house(37453461), 3.75, 26.4, dict(wall='#e9e5da', trim='#ddd8cb', base=('smoothStone', '#4b3732'), stone=('smoothStone', '#a9a59b'), loggia='#3a3330', roof='#3a3431', frame='#4a3127', frameDark='#4a3127', yard='#e2ddd0', pipe='#4a423d', shutter=('metal', '#57534f')), near=.2)
    bays = {5: [7.3, 15.4, 23.5, 31.6, 39.7, 47.8], 4: [5.2, 14.4], 3: [7.1], 6: [4.4], 7: [4.4, 11.75, 19.1, 26.45, 33.8, 41.15], 8: [5.2, 14.3]}
    for k in bays: office_wall(edge(t, k), bays[k], k)
    t.close(dict(rows=[6.2, 10.1, 13.9, 17.2, 20.4], pitch=3.4, w=1.3, h=2), slope=.3, eaves=1.1, cap=2.8)
    return t


def office_wall(f, axes, k):
    w = f.width
    triples = [u + s * 1.9 for u in axes for s in (-1, 0, 1)]
    low = 5.1
    doors = [u for n, u in enumerate(axes) if n % 3 == 1 and k == 5]
    shut = [u for u in axes if u not in doors]
    rows = [row(doors, .15 if k == 5 else 1.2, 3.1, 1.7, 'glassDoor', dress=None), row(shut, 1.1, 3.1, 2.3, 'oneDark', dress=None)]
    rows += [row(axes, 6, 8.9, 2.4, 'tripleDark', .6, dress=None), row(axes, 10, 12.3, 2.5, 'tripleDark', dress='sill'), row([u + s * .95 for u in axes for s in (-1, 1)], 13.95, 16.1, 1, 'pairDark', dress=None)]
    rows += [row(triples, y, y + 1.7, 1, 'teeDark', dress='sill', width=.04) for y in (17.3, 20.4)]
    dress(f, [(foot - 1, low, 'base', .85, 0, w), (low, 23.1, 'wall', None, 0, w)], rows, reveal=.35)
    for u in shut[::2]: f.box(u - 1.15, u + 1.15, 1.1, 3.1, -.25, -.15, 'shutter')
    for u in axes: stone_balcony(f, u, 13.75, 3.4)
    f.ledge(0, w, belt(low - .1, .2, .1), 'base'); f.ledge(0, w, belt(22.7, .3, .2), 'trim', wrap=.2)
    # open dark storey under the eaves
    dress(f, [(23.1, 26.4, 'loggia', None, 0, w)], [row(triples, 23.6, 25.9, 1.3, 'tripleDark', dress=None)], d=-.5)
    f.box(0, w, 23.1, 23.3, -.6, .1, 'loggia'); f.box(0, w, 26, 26.4, -.6, .06, 'loggia')
    for u in [.3, *[(a + b) / 2 for a, b in zip(axes, axes[1:])], w - .3]: f.box(u - .3, u + .3, 23.3, 26, -.5, 0, 'wall' if u in (.3, w - .3) else 'loggia')
    for u in axes:
        for s in (-.95, .95): f.box(u + s - .15, u + s + .15, 23.3, 26, -.5, -.05, 'loggia')
    f.box(-.9, w + .9, 26.3, 26.45, -.3, 1.15, 'roof')
    for n in range(round(w / .9)): f.box(.3 + n * .9, .45 + n * .9, 26.1, 26.3, 0, 1, 'roof')
    for u in (.5, w - .5): f.pipe(u, .2, 23, 'pipe', .22)


def stone_balcony(f, m, y, width):
    """Balcony with turned balusters on two stone consoles"""
    a, b, deep = m - width / 2, m + width / 2, .95
    f.box(a, b, y - .2, y, 0, deep, 'stone'); f.box(a + .1, b - .1, y - .36, y - .2, 0, deep - .12, 'stone')
    f.box(a, b, y + .85, y + 1, deep - .24, deep, 'stone'); f.box(a, b, y, y + .12, deep - .24, deep, 'stone')
    for u in (a + .13, b - .13): f.box(u - .13, u + .13, y, y + 1, deep - .26, deep + .02, 'stone'); f.box(u - .11, u + .11, y + .85, y + 1, 0, deep, 'stone'); f.box(u - .11, u + .11, y, y + .85, 0, .16, 'stone')
    count = round((width - .5) / .26)
    for k in range(count): f.add('turned', at=[a + .3 + (width - .6) * (k + .5) / count, y + .12, deep - .12], shape=[[.06, 0], [.04, .06], [.085, .22], [.04, .55], [.06, .73]], sides=8, finish='stone')
    for u in (a + .4, b - .4): f.add('prism', outline=[[u - .16, y - .36], [u - .16, y - 1], [u + .16, y - 1], [u + .16, y - .36]], d=[0, .35], finish='stone'); f.box(u - .16, u + .16, y - .66, y - .36, .35, .7, 'stone')
