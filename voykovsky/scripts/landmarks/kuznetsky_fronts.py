"""Houses at the crossing of Rozhdestvenka and Kuznetsky Most: 13/9, 8/15, 18/7 and 12/1, after photos of 2008 to 2026"""
import math
from kit import arch, belt, crown, spread
from moscow_sandunovsky import lattice
from town_front import TownFront, balcony, column, cornice, dress, foot, lantern, pavilion, read_house, row, step_out


mint = dict(wall='#d3dbd3', trim='#eceae1', base='#cfd8cf', plinth='#8d8880', roof='#7d8587', frame='#f1efe9', pipe='#aeb4b6', yard='#d6d6c6', light='#e9dfbf', quoin='#eceae2')


def kuznetsky_fronts():
    return [make().mark for make in (moskovsky_kupechesky, international_bank, kuznetsky_18, rozhdestvenka_12, rozhdestvenka_12_north, rozhdestvenka_12_corner)]


def moskovsky_kupechesky():
    """Kuznetsky Most 13/9 of 1892: yellow with white old Russian ornament, round arches in two rows, little gables over the top windows, steep roofs with iron crests"""
    t = TownFront(2669505, 'Кузнецкий Мост 13/9', read_house(2669505), 9.55, 16.8, dict(wall='#dcbd6c', trim='#efe8d4', base='#dcbd6c', plinth=('smoothStone', '#6d5f55'), roof='#464a50', pipe='#5b3a30', frame='#6e3f2b', door='#5a3524', canopy=('metal', '#35363a'), brass=('metal', '#9a7a4a'), yard='#dcc68e'))
    street = t.wall((48.03, 89.96), (48.48, 47.33))
    bank_bays(street, ('pair', 'single', 'trio', 'trio', 'trio', 'trio', 'single'), 42.63)
    bank_bays(t.wall((5.36, 105.01), (45.04, 94.74)), ('single', 'trio', 'trio', 'trio', 'trio', 'single', 'pair'), 40.98)
    f = t.wall((45.04, 94.74), (48.03, 89.96))
    bank_bays(f, ('corner',), 5.64)
    door_canopy(f, 2.82)
    pavilion(f, 2.82, 3.0, -6.2, -.3, 16.9, 23.6, .62, 'roof', 'iron')
    t.close(dict(rows=[1, 6.4, 11.7], pitch=3.2, w=1.2, h=2.1), slope=.55, eaves=.3, cap=2.6)
    return t


def door_canopy(f, m):
    """Lean-to of dark sheet metal over the corner door on two openwork iron brackets"""
    half, near, far, high, low = 2.45, .22, 1.85, 4.3, 3.85
    lattice(f, m, .5, 2.6, 1.7, 'brass')
    f.add('prism', outline=[[m - half, high - .1], [m + half, high - .1], [m + half, high], [m - half, high]], d=[near, near + .25], finish='canopy')
    for lift in (0, .07): f.add('plane', points=[[m - half, high - lift, near], [m - half, low - lift, far], [m + half, low - lift, far], [m + half, high - lift, near]][::-1 if lift else 1], finish='canopy')
    f.box(m - half, m + half, low - .24, low + .02, far - .04, far, 'canopy')
    for k in range(1, 6): f.add('bar', path=[[m - half + k * half / 3, high + .01, near], [m - half + k * half / 3, low + .01, far]], radius=.018, sides=4, finish='canopy')
    for s in (-1, 1):
        u = m + s * (half - .06)
        for path in ([[u, 2.6, near + .03], [u, high, near + .03]], [[u, 3.65, near], [u, 3.65, far]], [[u, 2.65, near], [u, 2.85, near + .55], [u, 3.25, near + 1.05], [u, 3.65, far - .1]], [[u, 3.1, near], [u, 3.35, near + .35], [u, 3.65, near + .45]], [[u, 3.65, near + .9], [u, 3.35, near + .8], [u, 3.3, near + .55], [u, 3.5, near + .5]]): f.add('bar', path=path, radius=.024, sides=5, finish='canopy')


bay_widths = dict(pair=5.7, single=5.3, trio=6.2, corner=5.64)


def bank_bays(f, kinds, long):
    scale, a = long / sum(bay_widths[k] for k in kinds), 0
    for k, kind in enumerate(kinds):
        b = a + bay_widths[kind] * scale
        bank_bay(f, kind, a, b)
        if k: f.pipe(a, .2, 16.6, 'pipe', .2)
        a = b


def bank_bay(f, kind, a, b):
    m, half = (a + b) / 2, (b - a) / 2
    isWide = kind in ('single', 'corner')
    d = .22 if isWide else 0
    low = [m] if isWide else [m - 1.25, m + 1.25]
    wide, high = (2.1, 1.0) if isWide else (1.5, .74)
    rows = [row(low, .5, 3.9, wide, 'arched', high, dress=None), row(low, 6.2, 9.5, wide, 'arched', high, dress=None)]
    if kind == 'corner': rows[0] = row([m], 0, 3.7, 2.0, 'door', 1.0, dress=None)
    top = [m - 1.05, m, m + 1.05] if kind in ('trio', 'corner') else [m - .6, m + .6] if kind == 'single' else [m - 1.25, m + 1.25]
    rows.append(row(top, 11.75, 13.75, .78, 'tee', dress=None))
    dress(f, [(foot, 5.2, 'base', None, a, b), (5.2, 10.6, 'wall', None, a, b), (10.6, 16.8, 'wall', None, a, b)], rows, d=d, reveal=.3)
    if d: step_out(f, a, b, foot, 16.8, d, 'wall')
    f.box(a, b, foot, .45, d, d + .09, 'plinth')
    for y in (4.95, 5.95, 10.35, 11.0): f.ledge(a, b, belt(y, .2, .16, d), 'trim')
    f.box(a, b, 10.1, 10.28, d, d + .05, 'trim')
    for y0, y1 in ((.5, 3.9), (6.2, 9.5)):
        for u in low:
            if kind == 'corner' and y0 < 1: continue
            f.surround([u, wide, y0, y1, None, high], .36, .12, 'trim', d, foot=False)
            for s in (-1, 1): f.box(u + s * (wide / 2 + .2) - .26, u + s * (wide / 2 + .2) + .26, y1 - high - .3, y1 - high - .05, d, d + .2, 'trim')
    # blocks of the piers between the bays
    for s in (-1, 1):
        u = m + s * (half - .36)
        for k in range(6): f.box(u - .3, u + .3, 6.25 + k * .66, 6.72 + k * .66, d, d + .09, 'trim')
        f.box(u - .32, u + .32, .6, 4.4, d, d + .07, 'trim')
        f.add('ball', at=[u, 3.5, d + .06], size=[.3, .24, .08], finish='trim')
        if isWide:
            for o in (half - .3, half - .85): little_column(f, m + s * o, 11.2, 15.3, .19, d + .22)
        else:
            for k in range(8): f.box(u - .22, u + .22, 11.3 + k * .52, 11.65 + k * .52, d, d + .07, 'trim')
    edge = (top[-1] - top[0]) / 2 + .75
    groups = [(u - .75, u + .75) for u in top] if kind == 'pair' else [(m - edge, m + edge)]
    for g, h in groups:
        f.ledge(g, h, belt(11.45, .22, .2, d), 'trim', wrap=.2, d=d)
        f.box(g + .1, h - .1, 11.25, 11.45, d, d + .08, 'trim')
        f.ledge(g, h, belt(14.0, .22, .18, d), 'trim', wrap=.18, d=d)
    for u in {round(x + s * .53, 2) for x in top for s in (-1, 1)}: little_column(f, u, 11.7, 14.0, .11, d + .14)
    for u in top:
        f.add('prism', outline=[[u - .52, 14.2], [u + .52, 14.2], [u + .52, 14.5], [u, 15.2], [u - .52, 14.5]], d=[d, d + .14], finish='trim')
        f.add('prism', outline=[[u - .3, 14.3], [u + .3, 14.3], [u, 14.85]], d=[d + .14, d + .16], finish='wall')
        f.add('ball', at=[u, 14.48, d + .17], size=[.1, .1, .06], finish='trim')
    cornice(f, a, b, 15.9, .9, .55, pitch=.5, d=d)
    # a round gable with a small twin window over every bay
    if kind != 'pair':
        r = 1.35 if kind == 'corner' else 1.1
        bow, outer = (arch([m - q, m + q, 16.7, 16.7 + .9 + q], q) for q in (r, r + .28))
        f.add('prism', outline=bow, d=[-1.6, d + .1], finish='wall')
        f.add('prism', outline=outer, d=[-1.6, d - .02], finish='trim')
        f.add('prism', outline=arch([m - r - .36, m + r + .36, 17.2, 17.98 + r + .28], r + .36), d=[-1.7, d - .1], finish='roof')
        f.surround([m, 2 * r - .5, 16.8, 17.5 + r, None, r - .25], .2, .1, 'trim', d + .1, foot=False)
        for s in (-1, 1) if kind == 'corner' else (0,): f.add('window', rect=[m + s * .36 - .24, m + s * .36 + .24, 16.95, 18.0], d=d + .12, style='oneDark')
    if kind == 'single': pavilion(f, m, 2.5, -5, -.9, 16.9, 21, .7, 'roof', 'iron')
    f.add('railing', **{'from': [a, 16.8, d - .05], 'to': [b, 16.8, d - .05]}, height=.5, count=round((b - a) / .3), pattern='curls', finish='iron')


def little_column(f, u, y0, y1, r, d):
    """Turned white column with a thick belt in its middle, like those of old Russian window frames"""
    tall = y1 - y0
    f.add('turned', at=[u, y0, d], shape=[[r * 1.3, 0], [r * 1.3, r], [r * .85, r * 1.3], [r * .9, tall * .4], [r * 1.35, tall * .46], [r * 1.35, tall * .54], [r * .9, tall * .6], [r * .85, tall - r * 2], [r * 1.35, tall - r * 1.2], [r * 1.35, tall]], sides=10, finish='trim')


def international_bank():
    """Rozhdestvenka 8/15 of 1898: red granite with shop windows below, ochre sandstone with giant columns above, a clock at the rounded corner"""
    t = TownFront(15353127, 'Рождественка 8/15', read_house(15353127), 10, 21.4, dict(wall=('smoothStone', '#c5a06e'), trim=('smoothStone', '#cdab7c'), base=('smoothStone', '#86655a'), deep=('smoothStone', '#70554b'), cap=('limePlaster', '#40382f'), roof='#5d5a57', frame='#a5793f', frameDark='#5b3f28', door='#7a5229', yard='#d9c9a2', face='#eeeae0', iron='#1e1d1c'))
    f = t.wall((64.17, 58.24), (63.76, 89.42))
    risalit(f, 0, 7.6)
    for m in (11.3, 18.5, 25.7): arch_axis(f, m, 7.2, m < 25)
    dress(f, [(foot, 8, 'base', .66, 29.3, 31.18), (8, 21.4, 'wall', None, 29.3, 31.18)], [])
    crowning(f, 7.6, 31.18)
    attic_wing(f, 25.4, 31.1)
    f = t.wall((70.0, 96.04), (100.74, 98.45))
    flat_axis(f, 0, 6)
    for m in (9.15, 15.45, 21.75): arch_axis(f, m, 6.3)
    crowning(f, 0, 24.9)
    attic_wing(f, .1, 5.8)
    risalit(f, 24.9, 30.83, 2.3)
    for left, right in (((63.76, 89.42), (65.5, 91.26)), ((65.5, 91.26), (64.12, 92.55)), ((67.2, 95.82), (68.58, 94.52)), ((68.58, 94.52), (70, 96.04))):
        g = t.wall(left, right)
        dress(g, [(foot, 8, 'base', .66, 0, g.width), (8, 21.4, 'wall', .8, 0, g.width)], [])
        crowning(g, 0, g.width)
    clock_corner(t.wall((64.12, 92.55), (67.2, 95.82)))
    t.close(dict(rows=[1, 5, 9.4, 13.5, 17.4], pitch=3.3, w=1.4, h=2.2), slope=.3, cap=2.5)
    return t


def crowning(f, a, b, d=0):
    """Granite cornice over the shops, the main cornice on large brackets and the balustrade of the roof"""
    f.ledge(a, b, crown(7.45, .65, .5, d), 'base', wrap=.5, d=d)
    f.box(a, b, 8.1, 8.45, d, d + .12, 'trim')
    f.ledge(a, b, belt(19.75, .25, .16, d), 'trim', wrap=.16, d=d)
    cornice(f, a, b, 20.4, 1.05, 1.0, pitch=.95, d=d, deep=.8)
    f.box(a, b, 21.4, 21.65, d - .35, d, 'trim')
    f.box(a, b, 22.35, 22.55, d - .38, d + .05, 'trim')
    count = max(round((b - a) / 2.5), 1)
    for k in range(count + 1):
        u = a + .35 + (b - a - .7) * k / count
        f.box(u - .35, u + .35, 21.4, 22.75, d - .4, d + .08, 'trim')
    f.add('railing', **{'from': [a, 21.65, d - .17], 'to': [b, 21.65, d - .17]}, height=.7, count=round((b - a) / .25), pattern='bars', finish='trim')


def arch_axis(f, m, w, hasColumn=True):
    a, b = m - w / 2, m + w / 2
    shop = row([m], .7, 6.3, w * .5, 'hall', dress=None)
    sides, middle = row([m - 1.25, m + 1.25], 9.4, 12.4, .6, 'one', dress=None), row([m], 9.4, 12.6, 1.3, 'tee', dress=None)
    great = row([m], 15, 19, 3.1, 'arched', 1.55, dress=None)
    dress(f, [(foot, 8, 'base', .66, a, b), (8, 14, 'wall', None, a, b), (14, 21.4, 'wall', None, a, b)], [shop, sides, middle, great], reveal=.45)
    f.surround([m, w * .5, .7, 6.3, None, 0], .3, .12, 'deep', foot=False)
    for s in (-1, 1):
        u = m + s * (w / 2 - .75)
        f.box(u - .55, u + .55, .3, 6.4, 0, .22, 'base')
        f.box(u - .34, u + .34, 1.2, 3.2, .22, .3, 'deep'); f.box(u - .34, u + .34, 3.7, 5.7, .22, .3, 'deep')
        f.box(u - .3, u + .3, 6.5, 7.45, 0, .42, 'base')
        for o in (.82, 1.72): column(f, m + s * o, 9.2, 12.7, .15, .2, 'trim', cap='cap', sides=10)
        f.ledge(m + s * 1.27 - .6, m + s * 1.27 + .6, belt(12.7, .22, .3), 'trim', wrap=.3)
    f.ledge(m - 1.95, m + 1.95, belt(9.0, .2, .3), 'trim', wrap=.3)
    f.box(m - 1.9, m + 1.9, 8.45, 9.0, 0, .2, 'cap')
    for k in range(13): f.box(m - 1.85 + k * .3, m - 1.73 + k * .3, 8.45, 9.0, .2, .28, 'trim')
    f.ledge(m - 1.15, m + 1.15, belt(12.95, .2, .36), 'trim', wrap=.36)
    f.add('prism', outline=[[m - 1.45, 13.15], [m + 1.45, 13.15], [m, 14.0]], d=[0, .3], finish='trim')
    f.add('prism', outline=[[m - .9, 13.27], [m + .9, 13.27], [m, 13.8]], d=[.3, .32], finish='wall')
    f.surround([m, 3.1, 14.7, 19, None, 1.55], .38, .18, 'trim', foot=False)
    for s in (-1, 1): f.box(m + s * .62 - .09, m + s * .62 + .09, 15, 18.7, -.4, .02, 'trim')
    f.box(m - 1.55, m + 1.55, 17.1, 17.3, -.4, .05, 'trim')
    f.ledge(m - 1.9, m + 1.9, belt(14.55, .2, .22), 'trim', wrap=.22)
    f.add('prism', outline=[[m - .22, 18.9], [m + .22, 18.9], [m + .34, 19.75], [m - .34, 19.75]], d=[0, .42], finish='cap')
    ends = (a, b) if hasColumn else (a,)
    for u in ends[:1] if a > 8 else ends:
        f.box(u - .7, u + .7, 8.1, 9.3, 0, .95, 'trim')
        column(f, u, 9.3, 19.8, .48, .5, 'trim', cap='cap')
        f.box(u - .72, u + .72, 19.75, 20.45, 0, 1.05, 'trim')


def flat_axis(f, a, b):
    m = (a + b) / 2
    rows = [row([m], .2, 5.2, 1.7, 'arched', .85, dress=None), row([m], 9.4, 12.6, 1.5, 'tee', dress=None), row([m], 16.3, 18.6, 1.3, 'tee', dress='flat')]
    dress(f, [(foot, 8, 'base', .66, a, b), (8, 14.5, 'wall', .8, a, b), (14.5, 21.4, 'wall', .8, a, b)], rows, reveal=.45)
    f.surround([m, 1.7, .2, 5.2, None, .85], .5, .2, 'base', foot=False)
    f.ledge(m - 1.4, m + 1.4, belt(8.9, .25, .3), 'trim', wrap=.3)
    for s in (-1, 1): column(f, m + s * 1.05, 9.2, 12.8, .16, .2, 'trim', cap='cap', sides=10)
    f.ledge(m - 1.4, m + 1.4, belt(12.8, .24, .36), 'trim', wrap=.36)
    f.add('prism', outline=[[m - 1.75, 13.04], [m + 1.75, 13.04], [m, 14.05]], d=[0, .3], finish='trim')


def risalit(f, a, b, door=1.9):
    """Closed end part with a low arched door and a square tower"""
    d, m = .5, (a + b) / 2
    rows = [row([m], .2, 5.2, door, 'arched', door / 2, dress=None), row([m], 9.4, 12.7, 1.5, 'tee', dress=None), row([m], 16.3, 19.1, 1.4, 'tee', dress=None)]
    dress(f, [(foot, 8, 'base', .66, a, b), (8, 14.5, 'wall', .8, a, b), (14.5, 21.4, 'wall', .8, a, b)], rows, d=d, reveal=.45)
    step_out(f, a, b, foot, 21.4, d, 'wall')
    f.surround([m, door, .2, 5.2, None, door / 2], .55, .22, 'base', d, foot=False)
    f.add('prism', outline=[[m - .25, 5.1], [m + .25, 5.1], [m + .42, 6.3], [m - .42, 6.3]], d=[d, d + .4], finish='deep')
    f.box(m - 1.7, m + 1.7, 7.9, 9.1, d, d + .75, 'base')
    for s in (-1, 1):
        f.add('box', min=[m + s * 1.1 - .2, 6.6, d], max=[m + s * 1.1 + .2, 7.9, d + .6], finish='base')
        for y0, y1 in ((9.2, 12.9), (16.1, 19.3)): column(f, m + s * 1.05, y0, y1, .17, d + .2, 'trim', cap='cap', sides=10)
    for y in (12.9,):
        f.ledge(m - 1.4, m + 1.4, belt(y, .24, .36, d), 'trim', wrap=.36, d=d)
        f.add('prism', outline=[[m - 1.75, y + .24], [m + 1.75, y + .24], [m, y + 1.25]], d=[d, d + .3], finish='trim')
    f.ledge(m - 1.4, m + 1.4, belt(15.75, .24, .25, d), 'trim', wrap=.25, d=d)
    crowning(f, a, b, d)
    f.box(a + .9, b - .9, 21.4, 25, -5, d - .3, 'wall')
    for k in (-1, 0, 1):
        f.add('window', rect=[m + k * 1.35 - .42, m + k * 1.35 + .42, 22.6, 24.5], d=d - .28, style='one')
        f.surround([m + k * 1.35, .84, 22.6, 24.5, None, 0], .14, .1, 'trim', d - .3)
    cornice(f, a + .9, b - .9, 25, .85, .9, pitch=.7, d=d - .3)
    f.box(a + .2, b - .2, 25.83, 25.95, -5.4, d + .6, 'roof')


def clock_corner(f):
    """Narrow front between two giant columns: the arched window with the clock breaks through the cornice into the attic storey"""
    w = f.width; m = w / 2; top = 25.3
    rows = [row([m], 0, 5, 2, 'door', 1, dress=None), row([m], 9.4, 13, 2.6, 'triple', dress='gable', width=.2), row([m], 15, 22.9, 2.9, 'arched', 1.45, dress=None)]
    dress(f, [(foot, 8, 'base', .66, 0, w), (8, 14.3, 'wall', None, 0, w), (14.3, top, 'wall', None, 0, w)], rows, reveal=.45)
    f.surround([m, 2, 0, 5, None, 1], .5, .25, 'base', foot=False)
    f.surround([m, 2.9, 20.6, 22.9, None, 1.45], .75, .3, 'trim', foot=False)
    balcony(f, m, 3.6, 9, .9, 0, 'base', 'iron', 1, 'bars')
    f.ledge(m - 1.6, m + 1.6, belt(14.6, .3, .35), 'trim', wrap=.3)
    for u in (.35, w - .35):
        column(f, u, 9.3, 19.8, .42, .35, 'trim', cap='cap')
        f.ledge(u - .5, u + .5, crown(20.3, 1.1, .9), 'trim', wrap=.5)
        f.box(u - .45, u + .45, 21.4, 24.6, 0, .25, 'trim')
        f.box(u - .3, u + .3, 23.4, 24.5, .25, .4, 'cap')
    for k in range(1, 8):
        turn = math.pi * k / 8
        f.box(m + math.cos(turn) * 1.85 - .16, m + math.cos(turn) * 1.85 + .16, 21.45 + math.sin(turn) * 1.85 - .16, 21.45 + math.sin(turn) * 1.85 + .16, .2, .42, 'trim')
    face_y, face_d = 20.9, .2
    disc = [[m + math.cos(k * math.pi / 12) * .55, face_y + math.sin(k * math.pi / 12) * .55] for k in range(24)]
    f.add('prism', outline=[[m + (u - m) * 1.25, face_y + (y - face_y) * 1.25] for u, y in disc], d=[-.4, face_d - .04], finish='trim')
    f.add('prism', outline=disc, d=[face_d - .04, face_d], finish='face')
    for du, dy in ((.06, .36), (.24, -.07)): f.add('bar', path=[[m, face_y, face_d + .02], [m + du, face_y + dy, face_d + .02]], radius=.025, sides=4, finish='iron')
    f.box(-1.6, w + 1.6, 21.4, top, -7, -.9, 'wall')
    cornice(f, -.2, w + .2, top, .95, 1, pitch=.7, finish='trim')
    f.box(-.9, w + .9, top + .9, 28.2, -6, -.3, 'wall')
    f.ledge(-.9, w + .9, belt(28.1, .35, .4, -.3), 'trim', wrap=.4, d=-.3)
    f.box(-1.1, w + 1.1, 28.45, 28.6, -6.2, .1, 'roof')
    f.add('letters', text='БАНКЪ', rect=[m - 2, m + 2, 26.75, 27.75], d=[-.3, -.2], colour='#e0b03c')


def attic_wing(f, a, b):
    """Low storey over the cornice beside the clock, with two small arched windows between short columns"""
    d, m = -.5, (a + b) / 2
    f.box(a, b, 21.4, 25.3, -6, d, 'wall')
    for s in (-1, 1):
        f.add('window', rect=[m + s * .85 - .4, m + s * .85 + .4, 22.4, 24.3], d=d + .02, style='arched', rise=.4)
        f.surround([m + s * .85, .8, 22.4, 24.3, None, .4], .16, .12, 'trim', d, foot=False)
    for u in (m - 1.7, m, m + 1.7): column(f, u, 22.2, 24.7, .17, d + .15, 'trim', sides=8)
    f.ledge(m - 2, m + 2, belt(22, .2, .35, d), 'trim', wrap=.1, d=d)
    cornice(f, a, b, 25.3, .95, 1, pitch=.7, d=d)
    f.box(a - .3, b + .3, 26.2, 26.35, -6.2, d + .8, 'roof')


def kuznetsky_18():
    """Three storeys of the 1900s in salmon plaster with broad glazed bays and a rounded corner"""
    t = TownFront(2669558, 'Кузнецкий Мост 18/7', read_house(2669558), 9.55, 14.4, dict(wall='#f3c9ae', trim='#f5dccb', base='#e8d6c4', plinth=('smoothStone', '#8d857c'), roof='#7d8486', frame='#7b6658', frameDark='#4a3c33', yard='#d8c2ae'), near=.1)
    for left, right in (((44.09, 116.14), (15.56, 123.06)), ((48.71, 147.54), (47.77, 118.13)), ((47.77, 118.13), (47.32, 117.02)), ((47.32, 117.02), (46.44, 116.35)), ((46.44, 116.35), (45.26, 116.02)), ((45.26, 116.02), (44.09, 116.14))):
        f = t.wall(left, right)
        w = f.width
        if w < 2:
            round_piece(f, w)
            continue
        n = max(round(w / 3.8), 1)
        at = spread(0, w, n) if n > 1 else [w / 2]
        rows = [row(at, .5, 3.9, 3.0, 'shopsDark', dress=None), row(at, 5.1, 8.6, 3.05, 'triple', dress=None), row(at, 9.8, 13.2, 3.05, 'triple', dress=None)]
        dress(f, [(foot, 4.6, 'base', None, 0, w), (4.6, 9.2, 'wall', None, 0, w), (9.2, 14.4, 'wall', None, 0, w)], rows, reveal=.3)
        f.box(0, w, foot, .45, 0, .08, 'plinth')
        f.ledge(0, w, belt(4.45, .3, .25), 'trim')
        f.box(0, w, 8.75, 9.6, 0, .06, 'trim')
        for m in at:
            for s in (-1, 1):
                f.box(m + s * .51 - .035, m + s * .51 + .035, 5.1, 8.6, -.25, .0, 'trim'); f.box(m + s * .51 - .035, m + s * .51 + .035, 9.8, 13.2, -.25, .0, 'trim')
        for k in range(n + 1):
            u = min(max(w * k / n, .3), w - .3)
            f.pilaster(u, .48, 4.75, 13.8, .14, 'wall')
            f.box(u - .3, u + .3, 14.9, 16.1, -.5, 0, 'trim')
        f.ledge(0, w, crown(13.9, .5, .95), 'trim', wrap=.95)
        f.box(0, w, 14.4, 15.1, -.35, -.05, 'wall')
        f.add('railing', **{'from': [0, 15.1, -.2], 'to': [w, 15.1, -.2]}, height=.75, count=round(w / .3), pattern='bars', finish='iron')
        for u in ((w * 2 / n, w * 6 / n) if n > 6 else ()): f.pipe(u + .35, .2, 13.8, 'pipe', .25)
    t.close(dict(rows=[1, 5.4, 10], pitch=3.4, w=1.5, h=2), slope=.25, cap=2)
    return t


def round_piece(f, w):
    at = [w / 2]
    rows = [row(at, y0, y1, w - .22, style, dress=None) for y0, y1, style in ((.5, 3.9, 'shopDark'), (5.2, 8.5, 'tee'), (9.9, 13.1, 'tee'))]
    dress(f, [(foot, 4.6, 'base', None, 0, w), (4.6, 9.2, 'wall', None, 0, w), (9.2, 16.2, 'wall', None, 0, w)], rows, reveal=.25)
    f.ledge(0, w, belt(4.45, .3, .25), 'trim', wrap=.06)
    f.box(0, w, 8.75, 9.6, 0, .06, 'trim')
    f.ledge(0, w, crown(13.9, .5, .95), 'trim', wrap=.25)
    f.ledge(0, w, belt(16, .25, .15), 'trim', wrap=.05)


def rozhdestvenka_12():
    """Rozhdestvenka 12/1: four pale grey-green storeys with white heads over the windows"""
    house = read_house(17096998)
    t = TownFront(17096998, 'Рождественка 12/1', dict(points=house['points'][:7] + house['points'][15:], open=house['open'][:6] + [0] + house['open'][15:]), 13.9, 15.9, mint)
    f = t.wall((66.65, -78.65), (65.69, -45.23))
    plain_rows(f, 0, 33.43, [2.3 + 2.54 * k for k in range(12)] + [32.5], 0)
    for k in range(25): f.box(0, 1, .2 + k * .62, .68 + k * .62, 0, .09, 'quoin')
    for u in (1.2, 11.3, 21.5): f.pipe(u, .1, 15.6, 'pipe', .2)
    for u in (3.5, 6.1, 16.3, 18.8, 29, 31.6): lantern(f, u, 3.5)
    corner_bay(t.wall((68.49, -80.38), (66.65, -78.65)), 0, 2.53, False)
    g = t.wall((65.69, -45.23), (99.71, -41.77))
    corner_bay(g, 0, 4)
    plain_rows(g, 4, 34.19, [5.6 + 2.6 * k for k in range(11)], 0, 1.4)
    for u in (4.1, 19): g.pipe(u, 1.2, 15.6, 'pipe', .2)
    t.close(dict(rows=[1.5, 5, 9, 13], pitch=2.9, w=1.15, h=1.9), slope=.32, eaves=.4, cap=2.4)
    return t


def rozhdestvenka_12_north():
    """Wing of Rozhdestvenka 12/1 behind the little garden: four storeys up the street"""
    points = [[67.38, -133], [68.22, -171.17], [85.77, -170.79], [85.03, -134.43], [83.84, -134.47], [83.85, -133]]
    t = TownFront(17096998, 'Рождественка 12/1, северное крыло', dict(points=points, open=[0, 1, 1, 1, 1, 1]), 13.9, 15.9 + 1.9, mint)
    t.mark.data['id'], t.mark.buildings = 'front-17096998-north', []
    h = t.wall((68.22, -171.17), (67.38, -133))
    long = h.width
    plain_rows(h, 0, long, [1.9 + 2.66 * k for k in range(14)], 1.9, 0, .5)
    for u in (.3, 19.2, long - .3):
        h.pipe(u, 2, 17.4, 'pipe', .25)
        for k in range(11): h.box(max(u - .6, 0), min(u + .6, long), 2.1 + k * 1.2, 2.9 + k * 1.2, 0, .08, 'quoin')
    t.close(dict(rows=[3.4, 6.9, 10.9, 14.6], pitch=2.9, w=1.15, h=1.9), slope=.32, eaves=.4, cap=2.4)
    return t


def rozhdestvenka_12_corner():
    """Lower mint wing of Rozhdestvenka 12/1 at the little garden: three storeys, a cream corner with two iron balconies and a round gable, after street photo 4621514404532190; its yard side guessed"""
    points = [[67.38, -133], [83.85, -133], [83.92, -121.32], [96.3, -120.67], [96.39, -111.94], [93.11, -111.97], [69.54, -112.28], [66.96, -114.14]][::-1]
    t = TownFront(17096998, 'Рождественка 12/1, угол у сквера', dict(points=points, open=[1, 1, 0, 1, 1, 1, 0, 1]), 13.9, 14.2, dict(mint, wall='#bdd6cb', trim='#ebe6da', base='#bdd6cb', yard='#c6d9cf'), near=.2)
    t.mark.data['id'], t.mark.buildings = 'front-17096998-corner', []
    street, garden = t.wall((67.38, -133), (66.96, -114.14)), t.wall((69.54, -112.28), (93.11, -111.97))
    low_rows(street, [1.3 + 2.1 * k for k in range(9) if k != 5], [1.3 + 2.33 * k for k in range(8)], 3)
    street.surround([11.8, 1.5, 1.8, 4.3, None, 0], .35, .2, 'trim', foot=False); street.ledge(10.6, 13, crown(4.7, .3, .35), 'trim', wrap=.3)
    street.add('window', rect=street.rect(11.05, 12.55, 1.85, 4.3), d=.02, style='door')
    low_rows(garden, [1.6 + 2.9 * k for k in range(8)], [1.6 + 2.9 * k for k in range(8)], 2)
    balcony_corner(t.wall((66.96, -114.14), (69.54, -112.28)))
    t.close(dict(rows=[6.7, 10.6], pitch=2.9, w=1.1, h=1.8), slope=.3, eaves=.3, cap=2)
    return t


def low_rows(f, ground, at, pipes):
    """Three storeys of the lower wing: narrow barred ground windows, a pale strip between the upper rows, plain white frames"""
    w = f.width
    rows = [row(ground, 2.7, 4.5, .8, 'two', dress=None), row(at, 6.6, 8.5, 1.1, 'tee', dress='flat', width=.16), row(at, 10.5, 12.2, 1.1, 'tee', dress='flat', width=.16)]
    dress(f, [(foot, 5.3, 'base', None, 0, w), (5.3, 9.5, 'wall', None, 0, w), (9.5, 14.2, 'wall', None, 0, w)], rows)
    for u in ground:
        for k in range(4): f.add('bar', path=[[u - .33 + k * .22, 2.7, -.03], [u - .33 + k * .22, 4.5, -.03]], radius=.011, sides=4, finish='iron')
    f.box(0, w, foot, 2.35, 0, .07, 'plinth')
    f.ledge(0, w, belt(5.3, .25, .15), 'trim'); f.box(0, w, 5.55, 6.4, 0, .05, 'trim')
    f.box(0, w, 9.1, 9.9, 0, .05, 'trim'); f.ledge(0, w, belt(9.9, .18, .14), 'trim')
    f.box(0, w, 12.7, 13.4, 0, .06, 'trim'); cornice(f, 0, w, 13.4, .8, .5, pitch=.4)
    for k in range(pipes): f.pipe(.3 + (w - .6) * k / max(pipes - 1, 1), 2.1, 13.5, 'pipe', .2)


def balcony_corner(f):
    """Cut corner of the lower wing with two balconies under a round gable with a round window"""
    w = f.width; m = w / 2
    dress(f, [(foot, 5.3, 'trim', None, 0, w), (5.3, 9.5, 'trim', None, 0, w), (9.5, 14.2, 'trim', None, 0, w)], [row([m], 2.6, 4.6, 1.1, 'two', dress='flat', width=.14), *[row([m], y, y + 2.6, 1.15, 'tee', dress='flat', width=.2, sill=False) for y in (5.75, 9.95)]])
    f.box(0, w, foot, 2.35, 0, .07, 'plinth')
    for y in (5.7, 9.9): balcony(f, m, 2.5, y, .85)
    for y in (5.2, 9.3): f.ledge(0, w, belt(y, .2, .14), 'trim')
    cornice(f, 0, w, 13.4, .8, .5, pitch=.4)
    f.box(0, w, 14.2, 15.1, -.5, .05, 'trim'); f.ledge(0, w, belt(15, .14, .12), 'trim', wrap=.1)
    f.add('prism', outline=arch([m - .95, m + .95, 15.1, 16.3], .95), d=[-.5, .05], finish='trim')
    f.surround([m, 1.7, 15.1, 16.15, None, .85], .16, .12, 'trim', .05, foot=False)
    f.add('prism', outline=[[m + math.cos(k * math.pi / 8) * .3, 15.35 + math.sin(k * math.pi / 8) * .3] for k in range(16)], d=[.05, .07], finish='dark')


def plain_rows(f, a, b, at, up, low=0, more=0):
    """Ground windows behind iron grilles, then heads in turn round and straight, heavier heads above and plain frames on top"""
    y = float(up).__add__
    grilled = row(at, y(.2) + low, max(y(2.15), y(1.4) + low), 1.1, 'pair', dress='flat', width=.14, sill=False)
    first = row(at, y(4.1), y(6.05), 1.05, 'tee', dress='ledge', width=.12, lift=.2, sill=False)
    first['at'] = at[1::2]
    curved = dict(first, at=at[::2], dress='round')
    second, third = row(at, y(8.3), y(10.35), 1.1, 'tee', dress='ledge', width=.15, lift=.45, sill=False), row(at, y(12.85), y(14.55), 1.05, 'tee', dress='flat', width=.15, sill=False)
    top = 15.9 + (up if up else 0)
    dress(f, [(foot, y(3.9), 'base', None, a, b), (y(3.9), y(7.8), 'wall', None, a, b), (y(7.8), y(12.6), 'wall', None, a, b), (y(12.6), top, 'wall', None, a, b)], [grilled, first, curved, second, third])
    for u in at:
        g0, g1 = grilled['y0'], grilled['y1']
        for k in range(4): f.add('bar', path=[[u - .42 + k * .28, g0, -.02], [u - .42 + k * .28, g1, -.02]], radius=.011, sides=4, finish='iron')
        for k in range(1, 5): f.add('bar', path=[[u - .55, g0 + (g1 - g0) * k / 5, -.02], [u + .55, g0 + (g1 - g0) * k / 5, -.02]], radius=.011, sides=4, finish='iron')
        f.box(u - .62, u + .62, y(10.55), y(10.9), 0, .07, 'trim')
    f.box(a, b, foot, .05 + up + low, 0, .07, 'plinth')
    f.ledge(a, b, belt(y(3.85), .2, .14), 'trim')
    f.box(a, b, y(7.55), y(8.05), 0, .07, 'trim')
    f.ledge(a, b, belt(y(8.05), .18, .16), 'trim')
    f.ledge(a, b, belt(y(12.6), .17, .13), 'trim')
    cornice(f, a, b, top - .8, .8, .55 + more * .5, pitch=.34)


def corner_bay(f, a, b, isYellow=True):
    """Cream corner with iron balconies and a round gable with a small round window"""
    m, d, light = (a + b) / 2, .18, 'light' if isYellow else 'wall'
    rows = [row([m], .3, 2.6, 1.3, 'tee', dress='flat', width=.15), *[row([m], y, y + 2.4, 1.5, 'tee', dress='ledge', width=.18, sill=False) for y in (4.3, 8.3)], row([m], 12.5, 14.5, 1.4, 'tee', dress='flat', width=.15)]
    dress(f, [(foot, 3.9, light, .5 if isYellow else None, a, b), (3.9, 11.6, light, None, a, b), (11.6, 15.9, light, None, a, b)], rows, d=d)
    step_out(f, a, b, foot, 15.9, d, light)
    for u in (a + .35, b - .35):
        for k in range(18): f.box(u - .25, u + .25, 4.3 + k * .62, 4.75 + k * .62, d, d + .07, 'quoin')
    for y in (4.2, 8.2): balcony(f, m, min(2.6, b - a - .1), y, .75, d)
    for y in (3.85, 7.9, 12): f.ledge(a, b, belt(y, .2, .16, d), 'trim', wrap=.16, d=d)
    cornice(f, a, b, 15.1, .8, .55, pitch=.34, d=d)
    if not isYellow: return
    f.add('prism', outline=arch([m - 1.4, m + 1.4, 15.9, 18.4], 1.4), d=[-.6, d], finish=light)
    f.surround([m, 2.5, 15.9, 18.1, None, 1.25], .3, .14, 'trim', d, foot=False)
    f.surround([m, .7, 16.7, 17.4, None, .35], .14, .08, 'trim', d)
    f.add('prism', outline=[[m + math.cos(k * math.pi / 8) * .35, 17.05 + math.sin(k * math.pi / 8) * .35] for k in range(16)], d=[d, d + .02], finish='dark')
