"""Front house of the Sanduny baths, Neglinnaya 14: the long street front after photos 194230792525169, 871918343670636 and 836144113951463, the side on Sandunovsky lane after 310677640574599 and 249486166939419, the side on Zvonarsky lane after 551625659332931; and Neglinnaya 17 across the street, after 1752851101589894, 322079976288119 and 1687728341616525"""
import math
from kit import belt, spread
from moscow_corners import edge
from town_front import TownFront, cornice, dress, foot, lantern, read_house, row

top = 19.5
brown = '#6f4a31'


def moscow_sanduny():
    return [front_house().mark, neglinnaya_17().mark]


def front_house():
    """Cream with white pilasters, three storeys; only the sides on the streets are after photos, the yard is guessed"""
    t = TownFront(8911004, 'Сандуны, Неглинная 14', read_house(8911004), .7, top, dict(wall='#e8d9b9', trim='#eeebe4', base='#dccdb0', plinth='#85776a', roof='#7f8688', frame=brown, frameDark=brown, door='#5d3b28', yard='#ddcfb4', pipe='#6d675f', stone='#cfc3ae', dome='#8b9893', dark='#2b2724'))
    street_front(t.wall((-152.78, -177.7), (-151.22, -79.3)))
    lane_side(edge(t, 2))
    north_side(edge(t, 5))
    t.close(dict(rows=[4.6, 8.6, 13.6], pitch=3.6, w=1.2, h=2), slope=.3, cap=1.6)
    return t


def street_front(f):
    """Front on Neglinnaya: wings of shops, arched windows and window pairs between giant pilasters, a taller middle part with the gate"""
    long, a, b = f.width, 35.6, 56.85
    wings = ((0, a, [6.4, 12.9, 19.4, 25.9, 32.3]), (b, long, [60.5, 67.05, 73.6, 80.1, 86.5, 93.2]))
    for start, end, at in wings:
        pairs = [u + s * .82 for u in at for s in (-1, 1)]
        ground_row = row([u for u in at if u != 80.1], .1, 4.4, 3.6, 'shopsDark', dress='flat', width=.14, sill=False)
        rows = [ground_row, row([u for u in at if u == 80.1], .05, 4.4, 3.4, 'glassDoor', dress='flat', width=.2, sill=False), row(at, 7.3, 11.4, 2.9, 'triple', 1.44, dress='flat', width=.5, sill=False), row(pairs, 13.6, 15.9, .98, 'two', dress=None)]
        dress(f, [(foot, 5.5, 'base', .62, start, end), *storeys(5.5, start, end)], rows, reveal=.25)
        for u in at: wing_bay(f, u)
        posts = [(p + q) / 2 for p, q in zip(at, at[1:])] + [start + .8 if start == 0 else end - .7]
        for u in posts: giant_pilaster(f, u, 16.3)
        for u in posts: urn(f, u, top)
        f.add('railing', **{'from': [start + .2, top + .15, 0], 'to': [end - .2, top + .15, 0]}, height=.75, count=round((end - start) / .6), pattern='curls', finish='iron')
        f.ledge(start, end, belt(16.3, .35, .3), 'trim', wrap=.3)
        cornice(f, start, end, 18.1, 1.4, 1.1, pitch=.85)
        f.ledge(start, end, belt(5.7, .5, .35), 'trim', wrap=.3)
        f.box(start, end, foot, .35, 0, .07, 'plinth')
    for u in (b + .3, a - .3): f.pipe(u, .2, 18.2, 'pipe', .25)
    f.box(77.7, 82.5, 4.75, 5.05, 0, 1.7, 'dark')
    for u in (77.5, 82.7): lantern(f, u, 4)
    middle_part(f, a, b)
    for u in (3.9, long - 3.9): corner_dome(f, u)


def storeys(low, a, b):
    """Wall over the shops: ruled, but plain at the arched windows, because ruled stone has square openings"""
    return [(low, 7.2, 'wall', .55, a, b), (7.2, 11.6, 'wall', None, a, b), (11.6, top, 'wall', .55, a, b)]


def wing_bay(f, u):
    """Trim of one bay: balustrade panel and shoulders of the arched window, frame of the pair above"""
    f.box(u - 1.65, u + 1.65, 6.45, 7.15, 0, .12, 'trim')
    for k in range(13): f.box(u - 1.47 + k * .23, u - 1.35 + k * .23, 6.55, 7.05, .12, .17, 'stone')
    for s in (-1, 1): f.box(u + s * 1.75 - .35, u + s * 1.75 + .35, 9.85, 10.05, 0, .16, 'trim')
    f.box(u - .22, u + .22, 11.6, 12.8, 0, .2, 'trim')
    f.ledge(u - 2.2, u + 2.2, belt(13.05, .4, .25), 'trim', wrap=.25)
    for s in (-1.55, 0, 1.55): f.box(u + s - .2, u + s + .2, 13.45, 16.1, 0, .12, 'trim')
    f.box(u - 1.5, u + 1.5, 16.75, 17.4, 0, .1, 'trim')


def giant_pilaster(f, u, head, half=.5, d=0):
    """White pilaster through two storeys with a carved capital"""
    f.box(u - half - .2, u + half + .2, 6.2, 7.2, d, d + .22, 'trim')
    f.pilaster(u, half * 2, 7.2, head - .8, .16, 'trim', d)
    f.add('prism', outline=[[u - half, head - .85], [u + half, head - .85], [u + half + .32, head - .1], [u + half + .32, head + .05], [u - half - .32, head + .05], [u - half - .32, head - .1]], d=[d, d + .3], finish='trim')
    for s in (-1, 1): f.add('ball', at=[u + s * (half + .08), head - .25, d + .28], size=[.2, .2, .12], finish='trim')


def urn(f, u, y):
    """Vase on a block of the parapet"""
    f.box(u - .45, u + .45, y, y + 1.3, -.7, .1, 'trim')
    f.add('turned', at=[u, y + 1.3, -.3], shape=[[.32, 0], [.14, .2], [.4, .6], [.44, .85], [.2, .98], [.26, 1.1], [.05, 1.45]], sides=10, finish='trim')


def middle_part(f, a, b):
    """Gate under a great arch with a clock, small windows beside it, heavy cornice, attic with an oval window and the dome"""
    m, d = (a + b) / 2, .35
    sides = [m - 7.6, m + 7.6]
    rows = [row(sides, .05, 4.1, 1.5, 'door', dress='flat', width=.3, sill=False), row(sides, 8, 11.2, 1.4, 'archedDark', .69, dress='gable', width=.35, tall=.7, lift=.35), row(sides, 14, 16.6, 1.35, 'twoDark', dress='flat', width=.3)]
    opening = [m, 4.8, foot, 9.3, None, .5]
    f.holes([opening], 'wall', foot, 11.3, m - 5, m + 5, 3, 'wall', d=d)
    f.box(m - 2.4, m + 2.4, foot, 9.3, -2.9, -2.7, 'dark')
    f.add('railing', **{'from': [m - 2.35, 0, -.3], 'to': [m + 2.35, 0, -.3]}, height=7.4, count=14, pattern='curls', finish='iron')
    f.surround([m, 4.8, 0, 9.3, None, .5], .5, .25, 'trim', d, foot=False)
    f.holes([[m, 7.4, 12.1, 15.8, None, 3.68]], 'wall', 11.3, 21, m - 5, m + 5, 1.1, 'trim', d=d)
    f.box(m - 3.7, m + 3.7, 12.1, 15.8, -.8, -.7, 'stone')
    f.add('window', rect=[m - 2.5, m + 2.5, 12.3, 14.8], d=-.65, style='tripleDark', rise=2.45)
    clock = [[m + math.cos(k * math.pi / 10) * .8, 13.5 + math.sin(k * math.pi / 10) * .8] for k in range(20)]
    f.add('prism', outline=clock, d=[-.6, -.45], finish='trim')
    for path in ([[m, 13.5, -.42], [m, 14.1, -.42]], [[m, 13.5, -.42], [m + .35, 13.3, -.42]]): f.add('bar', path=path, radius=.035, sides=4, finish='dark')
    f.surround([m, 7.4, 12.1, 15.8, None, 3.68], .65, .2, 'trim', d, foot=False)
    f.ledge(m - 5, m + 5, belt(11.4, .5, .4, d), 'trim', wrap=.3, d=d)
    for p, q in ((a, m - 5), (m + 5, b)):
        dress(f, [(foot, 5.5, 'base', .62, p, q), (5.5, 21, 'wall', None, p, q)], [dict(r, at=[u for u in r['at'] if p < u < q]) for r in rows], d=d, reveal=.3)
        f.ledge(p, q, belt(5.7, .5, .35, d), 'trim', wrap=.3, d=d)
        f.box((p + q) / 2 - 1.2, (p + q) / 2 + 1.2, 4.5, 4.75, d, d + 1.4, 'dark')
        f.box(p, q, foot, .35, d, d + .07, 'plinth')
        for u in (p + .75, q - .65): giant_pilaster(f, u, 18.6, .62, d)
    f.box(a, b, 19.5, 21, -6, d, 'wall')
    f.ledge(a, b, belt(18.8, .4, .3, d), 'trim', wrap=.3, d=d)
    cornice(f, a, b, 20.6, 1.9, 1.4, pitch=1.1, d=d)
    f.box(a + .3, b - .3, 22.5, 24.2, -5.5, .1, 'wall')
    f.ledge(a + .3, b - .3, belt(24.1, .35, .3, .1), 'trim', wrap=.3, d=.1)
    f.add('prism', outline=[[m - 2.6, 24.2], [m + 2.6, 24.2], [m + 2.2, 25.6], [m + 1.1, 26.5], [m - 1.1, 26.5], [m - 2.2, 25.6]], d=[-.5, .2], finish='trim')
    f.add('ball', at=[m, 25.2, .2], size=[.85, .6, .12], finish='dark')
    f.add('turned', at=[m, 24.2, -5], shape=[[4.4, 0], [4.4, .9], [4.6, 1], [4.3, 2.2], [3.4, 3.4], [2, 4.2], [.6, 4.5], [.7, 4.9], [.3, 5.3], [.05, 6.3]], sides=20, finish='dome')
    for u in (a + 1, b - 1): urn(f, u, 24.2)


def corner_dome(f, u):
    """Low ribbed dome on an attic over a corner of the house, the south one after photo 232476758745939, the north one, lit in 3949419548468373, like it"""
    low = top + 1.7
    f.box(u - 3.7, u + 3.7, top, low - .3, -7.5, -.35, 'wall')
    f.box(u - 3.85, u + 3.85, low - .3, low, -7.65, -.2, 'trim')
    f.add('turned', at=[u, low, -3.95], shape=[[3.5, 0], [3.5, .35], [3.3, .4], [3.25, 1.1], [2.9, 2], [2.2, 2.8], [1.2, 3.3], [.5, 3.45], [.5, 3.7], [.25, 3.8], [.45, 4.1], [.4, 4.45], [.05, 4.7]], sides=24, finish='dome')
    for k in range(12):
        turn = k * math.pi / 6
        f.add('bar', path=[[u + math.cos(turn) * r, low + y, -3.95 + math.sin(turn) * r] for r, y in ((3.3, .4), (3.27, 1.1), (2.92, 2), (2.22, 2.8), (1.2, 3.32))], radius=.07, sides=5, finish='dome')


def lane_side(f):
    """Side on Sandunovsky lane: slim windows with iron baskets between piers of blocks, the same two storeys as on the front above; the pavement climbs by 3.4 m to the east"""
    long = f.width
    at, bays = spread(0, long, 20), spread(0, long, 7)
    door = 7
    lit = [(u, lane_sill(u, k < door), k > door) for k, u in enumerate(at) if k != door]
    low = [row([u], y, 5.15, 1.1, 'two', dress='flat', width=.13, sill=False) for u, y, _ in lit]
    pairs = [u + s * .82 for u in bays for s in (-1, 1)]
    dress(f, [(foot, 6.2, 'wall', None, 0, long), *storeys(6.2, 0, long)], [*low, row([at[door]], .55, 5, 1.5, 'door', dress='flat', width=.16, sill=False), row(bays, 7.3, 11.4, 2.9, 'triple', 1.44, dress='flat', width=.5, sill=False), row(pairs, 13.6, 15.9, .98, 'two', dress=None)], reveal=.35)
    gaps = [0, *[(p + q) / 2 for p, q in zip(at, at[1:])], long]
    for k, (p, q) in enumerate(zip(gaps, gaps[1:])):
        if k != door: lane_foot(f, p, q)
    for u in [.25, *gaps[1:-1], long - .25]:
        half = .25 if u < 1 or u > long - 1 else .5
        for k in range(7):
            y = 5.45 - k * .64
            if y - .6 > 1.3 + lane_ground(u): f.box(u - half, u + half, y - .6, y, 0, .14, 'wall')
    for u, y, hasBasket in lit:
        f.box(u - .66, u + .66, y - .12, y, 0, .24, 'trim')
        if hasBasket: f.add('railing', **{'from': [u - .6, y, .24], 'to': [u + .6, y, .24]}, height=.62, count=4, pattern='curls', finish='iron')
    for u in bays: wing_bay(f, u)
    for u in [.75, *((p + q) / 2 for p, q in zip(bays, bays[1:])), long - .75]: giant_pilaster(f, u, 16.3)
    f.ledge(0, long, belt(5.7, .5, .35), 'trim', wrap=.3)
    f.ledge(0, long, belt(16.3, .35, .3), 'trim', wrap=.3)
    cornice(f, 0, long, 18.1, 1.4, 1.1, pitch=.85)
    lantern(f, at[door] + 1.16, 3.7, .14)
    for u in (.2, at[door] + .95, long - .2): f.pipe(u, lane_ground(u) + .2, 18.2, 'pipe', .3)


def lane_ground(u):
    """Height of the pavement along the side on Sandunovsky lane, over the foot of the house"""
    return -.31 + .045 * u + .00059 * u * u


def lane_sill(u, isLow):
    """Windows near the corner stand on the moulding, those beyond the door are level until the pavement comes too near"""
    return lane_ground(u) + 1.45 if isLow else max(2.5, lane_ground(u) + 1.05)


def lane_foot(f, p, q):
    """Brown stone foot that follows the pavement, with a white moulding"""
    y0, y1 = (lane_ground(u) + (1.1 if u < 17 else .8) for u in (p, q))
    f.add('prism', outline=[[p, foot], [q, foot], [q, y1], [p, y0]], d=[0, .2], finish='plinth')
    f.add('prism', outline=[[p, y0], [q, y1], [q, y1 + .2], [p, y0 + .2]], d=[0, .26], finish='stone')


def north_side(f):
    """Side on Zvonarsky lane: plainer, slim barred windows below, ledges over the first floor, downpipes between three parts and a door canopy"""
    long = f.width
    at = spread(0, long, 14)
    door = at[5]
    low = [(u, max(2, 3.2 - .0626 * u + 1.3)) for u in at if u != door]
    dress(f, [(foot, 6.6, 'base', .62, 0, long), (6.6, top, 'wall', .6, 0, long)], [*[row([u], y, 5.9, 1.1, 'two', dress='flat', width=.14) for u, y in low], row([door], 2.3, 5.1, 1.5, 'door', dress='flat', width=.16, sill=False), row(at, 8.7, 11.5, 1.2, 'two', dress='ledge', width=.2, lift=.3, apron=.7), row(at, 14, 16.2, 1.2, 'two', dress='flat', width=.18)], reveal=.25)
    for u, y in low: f.add('railing', **{'from': [u - .5, y, .03], 'to': [u + .5, y, .03]}, height=5.9 - y, count=5, pattern='bars', finish='iron')
    f.add('prism', outline=[[0, foot], [long, foot], [long, 1], [0, 3.9]], d=[0, .1], finish='plinth')
    f.box(door - 1.5, door + 1.5, 5.5, 5.75, 0, 1.5, 'dark')
    f.ledge(0, long, belt(6.7, .5, .3), 'trim', wrap=.3)
    f.ledge(0, long, belt(13.1, .3, .18), 'trim', wrap=.18)
    cornice(f, 0, long, 18.1, 1.4, 1.1, pitch=.85)
    for u in (.4, long * .36, long * .64, long - .4): f.pipe(u, 3.2 - .0626 * u + .2, 18.2, 'pipe', .25)


def neglinnaya_17():
    """Pale green house that closes Sandunovsky lane: after photos for the 20 m at the north end up to the third floor, the rest of the front repeats them, the top is guessed"""
    t = TownFront(31608128, 'Неглинная 17', read_house(31608128), .12, 20.2, dict(wall='#bcc5b5', trim='#dbd8cc', base='#cbcec6', plinth='#1f1f21', roof='#6d7673', frame='#70432d', frameDark='#70432d', door='#7a4329', yard='#c3c9b8', pipe='#8d918c', stone='#c9c6ba'))
    f = t.wall((-174.61, -9.56), (-177.02, -81.92))
    long = f.width
    pairs = [2.2, 15.2, long / 2, long - 15.2, long - 2.2]
    gables, bows = [5.3, 7.45, 9.55, 11.7], [round(17.9 + k * 2.3, 2) for k in range(7)]
    gables += [long - u for u in gables]
    bows += [long - u for u in bows]
    single, double = gables + bows, [u + s * .67 for u in pairs for s in (-1, 1)]
    door = long - 15.2
    glass = [u for u in single + double if abs(u - door) > 1]
    sills = [(u, max(1, .0175 * (long - u) + .75)) for u in glass]
    rows = [*[row([u], y, 3.4, 1, 'arched', .5, dress='flat', width=.26, sill=False) for u, y in sills], row([door], .2, 3.5, 1.5, 'door', .75, dress='flat', width=.34, sill=False)]
    first = [row(gables, 5.1, 7.1, 1.05, 'two', .12, dress='gable', width=.2, tall=.6, lift=.35), row(bows, 5.1, 7.1, 1.05, 'two', .12, dress='round', width=.2, tall=.45, lift=.35), row(double, 5.1, 7.1, 1, 'two', .12, dress='flat', width=.18)]
    upper = [row(single + double, y, y + 1.75, 1, 'two', .15, dress='flat', width=.18) for y in (8.9, 12, 15.3)]
    dress(f, [(foot, 4.2, 'base', .5, 0, long), (4.2, 20.2, 'wall', None, 0, long)], [*rows, *first, *upper], reveal=.22)
    for u in single:
        for y, tall in ((3.45, .5), (10.85, .35)): f.box(u - .17, u + .17, y, y + tall, 0, .16, 'trim')
    for u in pairs: pair_bay(f, u)
    for u in pairs:
        for v in (u - 1.95, u + 1.95): strip(f, v)
    f.add('prism', outline=[[0, foot], [long, foot], [long, .85], [0, .85 + .0175 * long]], d=[0, .08], finish='plinth')
    f.ledge(0, long, belt(4.2, .35, .25), 'trim', wrap=.2)
    f.ledge(0, long, belt(4.85, .15, .12), 'trim', wrap=.1)
    f.ledge(0, long, belt(14.4, .25, .2), 'trim', wrap=.15)
    cornice(f, 0, long, 18.8, 1.4, .9, pitch=.9)
    for u in (door - 1.2, door + 1.2): lantern(f, u, 2.7)
    t.close(dict(rows=[1, 5.1, 8.9, 12, 15.3], pitch=3.2, w=1.1, h=1.9), slope=.35, cap=2.4)
    return t


def pair_bay(f, u):
    """Windows in pairs under one ledge, with carved panels between the storeys"""
    f.ledge(u - 1.5, u + 1.5, belt(7.35, .3, .25), 'trim', wrap=.2)
    for y in (7.95, 11.15): f.box(u - 1.3, u + 1.3, y, y + .45, 0, .08, 'stone'); f.box(u - 1.15, u + 1.15, y + .1, y + .35, .08, .12, 'trim')
    for v in (u - 1.35, u, u + 1.35): f.box(v - .1, v + .1, 5.1, 7.1, 0, .12, 'trim')


def strip(f, u):
    """Pilaster of blocks through all storeys"""
    u = min(max(u, .32), f.width - .32)
    for k in range(25):
        y = .95 + k * .7
        if y < 18.2 and not 3.9 < y + .3 < 5: f.box(u - .3, u + .3, y, y + .64, 0, .14, 'base')
    f.box(u - .32, u + .32, 3.7, 4.2, 0, .18, 'trim')
