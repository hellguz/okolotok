"""Houses in the second row around the institute: bank quarter on Neglinnaya, corner houses of Kuznetsky Most, Pushechnaya with the Savoy, upper Rozhdestvenka, after photos of 2007 to 2026"""
import math
from kit import arch, belt, crown, spread
from town_front import TownFront, balcony, column, cornice, dress, foot, read_house, row
from kuznetsky_rows import steps, storeys
from moscow_sandunovsky import brick_lane, carved_gate, red_bays


def moscow_blocks():
    return [make().mark for make in (rozhdestvenka_14, rozhdestvenka_19, rozhdestvenka_17, kuznetsky_22, kuznetsky_16, kuznetsky_14, kuznetsky_9, neglinnaya_10, pushechnaya_row, savoy, state_bank, bank_south, bank_north, bath_lane, department_store, insurance_house)]


def edge(t, k):
    """Front of edge k of the outline"""
    points = t.house['points']
    return t.wall(points[(k + 1) % len(points)], points[k])


def even(a, b, pitch, *kinds):
    """Rows over one rhythm; every kind: y0, y1, width, style, rise, dress, more"""
    at = [round(a + u, 2) for u in spread(0, b - a, max(round((b - a) / pitch), 1))]
    return [row(at, y0, y1, w, style, rise, kind, **more) for y0, y1, w, style, rise, kind, more in kinds]


def rozhdestvenka_14():
    """Rozhdestvenka 14: blue with white frames on a white ground floor, blind arch of an old gateway"""
    t = TownFront(17096997, 'Рождественка 14', read_house(17096997), 15.45, 16.4, dict(wall='#b9d2da', trim='#f2f2ee', base='#f0efea', plinth='#96776c', roof='#6f7779', frame='#eceae4', yard='#b9ccd2', pipe='#a8b6ba'), near=.2)
    f = edge(t, 1)
    at, slim = [1.7, 3.7, 5.7, 8.2, 11.8, 15.35, 18.1, 20, 22], [10.6, 13]
    low = [1.7, 3.5, 5.5, 8.2, 15.7, 18, 19.9, 21.9]
    rows = [row(low, 1.25, 3.3, .95, 'two', dress='sill'), row(at, 5.1, 7, .95, 'two', dress='flat', width=.12), row(at, 8.95, 11.05, .95, 'two', dress='flat', width=.12, apron=.45), row(at, 13.3, 15.1, .95, 'two', dress='flat', width=.14), *[row(slim, y, y + tall, .5, 'pair', dress='flat', width=.1) for y, tall in ((5.1, 1.9), (8.95, 2.1), (13.3, 1.8))]]
    storeys(f, 0, f.width, 16.4, rows, [4.5, 7.9, 11.5, 12.1], base=4.5, out=.45)
    f.box(0, f.width, foot, .75, 0, .09, 'plinth')
    f.surround([11.8, 3.4, .8, 3.5, None, 1.1], .3, .12, 'trim', foot=False)
    f.add('prism', outline=arch([10.1, 13.5, .75, 3.5], 1.1), d=[0, .03], finish='trim')
    for u in at[:3] + [8.2, 11.8, 15.35] + at[6:]: f.box(u - .35, u + .35, 12.35, 12.85, 0, .05, 'trim')
    for u in (6.85, 16.8): f.pipe(u, .2, 15.7, 'pipe', .2)
    g = edge(t, 2)
    storeys(g, 0, g.width, 16.4, [row([10.2, 13], y, y + tall, .95, 'two', dress='flat', width=.12) for y, tall in ((1.25, 2), (5.1, 1.9), (8.95, 2.1), (13.3, 1.8))], [4.5, 7.9, 12.1], base=4.5, out=.45)
    t.close(dict(rows=[1.3, 5.1, 9, 13.3], pitch=2.8, w=.95, h=1.9), slope=.25, cap=1.6)
    return t


yellow = dict(wall='#f0d58d', trim='#f2eee2', base='#f0d793', plinth='#c9c1ae', roof='#6f7d76', frame='#e6e2d8', frameDark='#57483c', yard='#ead7a0', pipe='#5b4338', door='#6b4427')


def rozhdestvenka_19():
    """Rozhdestvenka 19: two yellow storeys with ruled joints, blind windows, round-headed niches beside the gateway and globe lamps"""
    t = TownFront(52877818, 'Рождественка 19', house(points=[[41.2, -202.21], [38.99, -202.39], [39.56, -209.86], [54.54, -207.56], [55.5, -206.16], [54.2, -179.89], [48.08, -180.62], [39.49, -181.65]]), 14.1, 9.3, yellow, near=.2)
    f = edge(t, 4)
    m, half, low, top = f.width / 2, 6.6, .9, 9.3
    plain = [2, 3.9, 5.7]
    sides = plain + [f.width - u for u in plain]
    niches = [m - 3.7, m + 3.7]
    upper = [m + 1.75 * k for k in range(-3, 4)]
    dress(f, [(foot, .9, 'plinth', None, 0, f.width), (.9, top, 'wall', None, 0, m - half), (.9, top, 'wall', .42, m - half, m + half), (.9, top, 'wall', None, m + half, f.width)], [row(sides + [m - 5.7, m + 5.7], 1.3, 3.3, .85, 'two', dress='sill'), row(niches, 1.4, 3.6, 1.05, 'two', dress=None), row([m], low, 4.1, 3, 'gate', .55, dress=None), row(upper[::2] + sides[:1] + sides[3:4], 5.9, 7.9, 1.0, 'two', dress='sill')], reveal=.28)
    f.box(m - 1.5, m + 1.5, .1, .95, -.02, .03, 'plinth')
    for u in niches:
        f.surround([u, 1.05, 1, 4.1, None, .5], .42, .035, 'trim', foot=False)
        f.box(u - .52, u + .52, .95, 1.4, 0, .035, 'trim')
        for k in range(5): f.add('bar', path=[[u - .44 + k * .22, 1.4, .02], [u - .44 + k * .22, 3.6, .02]], radius=.012, sides=4, finish='iron')
    for u in upper[1::2] + plain[1:] + [f.width - v for v in plain[1:]]: f.box(u - .5, u + .5, 5.9, 7.9, 0, .03, 'trim'); f.sill([u, 1, 5.9], 'trim')
    for u in (m - 5, m - 2.3, m + 2.3, m + 5):
        f.add('bar', path=[[u, 3.2, 0], [u, 3.25, .35], [u, 3.5, .6]], radius=.035, sides=6, finish='iron')
        f.add('bar', path=[[u, 2.9, .02], [u, 3.6, .02]], radius=.04, sides=6, finish='iron')
        f.add('turned', at=[u, 3.5, .6], shape=[[.04, 0], [.07, .15], [.13, .3], [.1, .34]], sides=10, finish='iron')
        f.add('lamp', at=[u, 4.02, .6], size=[.44, .44, .44], height=3.9, colour='#fff3dc')
    f.ledge(0, f.width, belt(.95, .14, .14), 'trim'); f.ledge(0, f.width, belt(5.15, .28, .18), 'trim')
    cornice(f, 0, f.width, 8.5, .8, .65)
    f.add('prism', outline=[[m - half, 9.4], [m + half, 9.4], [m, 12]], d=[-5, .05], finish='wall')
    for s in (-1, 1): f.add('prism', outline=[[m + s * (half + .5), 9.25], [m + s * (half + .5), 9.7], [m, 12.55], [m, 12.05]][::s], d=[-5, .6], finish='trim')
    for u in (.3, m - half + .1, m + half - .1, f.width - .3): f.pipe(u, .2, 8.6, 'pipe', .2)
    # higher house in the yard with its gable over the eaves
    f.add('prism', outline=[[1, 8], [8.4, 8], [8.4, 13.4], [4.7, 15.3], [1, 13.4]], d=[-13, -6], finish='wall')
    for s in (-1, 1): f.add('prism', outline=[[4.7 + s * 4.3, 13.1], [4.7 + s * 4.3, 13.5], [4.7, 15.75], [4.7, 15.3]][::s], d=[-13.3, -5.6], finish='roof')
    f.surround([4.7, 2, 9.6, 12.4, None, 1], .25, .08, 'trim', -6, foot=False)
    f.add('window', rect=[3.7, 5.7, 9.6, 12.4], d=-5.97, style='arched', rise=1)
    t.close(dict(rows=[1.5, 5.9], pitch=2.7, w=1, h=2), slope=.45, cap=3)
    return t


def rozhdestvenka_17():
    """Rozhdestvenka 17, corner of Zvonarsky lane: yellow on a stone base, tall windows in white frames, panels under the upper ones"""
    ring = [[30.68, -157.34], [32.4, -167.09], [37.5, -166.25], [37.63, -167.22], [44.19, -166.5], [44.58, -169.99], [46.88, -169.71], [53.6, -168.89], [53.04, -156.62], [52.26, -154.99], [51.59, -154.49], [50.8, -154.38]]
    t = TownFront(52877816, 'Рождественка 17', house(points=ring), 14.1, 8.9, yellow, near=.2)
    for k, count in ((7, 5), (8, 0), (9, 0), (10, 0), (11, 8), (6, 3)):
        f = edge(t, k)
        at = spread(0, f.width, count) if count else []
        storeys(f, 0, f.width, 8.9, [row(at, 1.9, 4.3, 1.05, 'two', dress='flat', width=.2), row(at, 6, 8, 1.0, 'two', dress='flat', width=.18)], [5, 5.75], base=1.2, base_finish='plinth', out=.55)
        f.ledge(0, f.width, belt(1.15, .12, .14), 'trim')
        for u in at: f.box(u - .5, u + .5, 5.3, 5.65, 0, .05, 'trim')
        if count: f.pipe(.3, .1, 8.2, 'pipe', .2)
    t.close(dict(rows=[1.9, 6], pitch=2.8, w=1, h=2.1), slope=.4, cap=2.6)
    return t


def house(points):
    return dict(points=points, open=[1] * len(points))


def kuznetsky_22():
    """Kuznetsky Most 22: pink with white frames over broad shop windows"""
    t = TownFront(14137958, 'Кузнецкий Мост 22', read_house(14137958), 14.6, 14.2, dict(wall='#efbcae', trim='#f1ece5', base='#c9a294', plinth='#8c665a', roof='#788083', frame='#e7e2da', frameDark='#463832', yard='#dcc3b5', pipe='#c3beb8', grey='#c9c8c2'), near=.15)
    for k in (1, 3, 5, 7):
        f = edge(t, k)
        long = f.width
        rows = even(0, long, 2.6, (10.9, 12.8, 1.3, 'two', 0, 'flat', dict(width=.2))) if long > 6 else []
        if long > 6: rows += even(0, long, 5, (6.3, 9.1, 2.8, 'triple', 0, 'flat', dict(width=.2)), (.9, 3.7, 2.5, 'triple', 0, 'flat', dict(width=.2)))
        storeys(f, 0, long, 14.2, rows, [4.5, 5.5, 10], base=4.5, pitch=0)
        for u in [u for u in (.3, 11.5, 23, 35, 47) if u < long and long > 6]: f.pipe(u, .2, 13.5, 'pipe', .2)
    t.close(dict(rows=[1, 6.3, 10.6], pitch=3, w=1.1, h=2), slope=.4, cap=2.6)
    return t


def kuznetsky_16():
    """Kuznetsky Most 16/5: grey stone bank on a dark rock-faced base, giant columns, round arches under the attic; the lower rear is plain stucco and guessed"""
    t = TownFront(2669555, 'Кузнецкий Мост 16/5', read_house(2669555), 8.5, 14.6, dict(wall='#9d988b', shaft='#b8b3a6', trim='#b3aea2', base='#5b5955', plinth='#3f3e3d', roof='#788489', frame='#7a4636', frameDark='#5a372c', stucco='#cbbfa6', board='#8a8478', yard='#cbbfa6', pipe='#8f938f'), near=.15)
    f = edge(t, 0)
    bank_face(f, f.width)
    points = t.points
    raise_part(t, [points[k] for k in (0, 1, 2, 24)], 23.6, 'stucco')
    for k in (2, 3, 4, 16):
        g = edge(t, k)
        rows = even(0, g.width, 4, (1, 3.6, 1.5, 'two', 0, 'flat', dict(width=.12)), (6.2, 8.6, 1.5, 'two', 0, 'flat', dict(width=.12)), (10.6, 12.6, 1.5, 'two', 0, 'flat', dict(width=.12))) if g.width > 6 else []
        storeys(g, 0, g.width, 14.6, rows, [4.9], base=4.9, base_finish='stucco', wall='stucco', pitch=0, out=.4)
    t.close(dict(rows=[1, 6.2, 11], pitch=3.4, w=1.3, h=2.2), slope=.35, cap=2.6)
    return t


def bank_face(f, long):
    """Street front of the bank: a gateway between two wide bays, a pair of columns and a narrow end with a door"""
    bays, gate, last = [2.5, 14.75], 8.75, 22.3
    top = 21.5
    wide = [row(bays, y0, y1, 4.1, 'triple', dress=None) for y0, y1 in ((6.3, 8.5), (9.5, 12), (13, 15.3))]
    middle = [row([gate], y0, y1, 3.1, 'triple', dress=None) for y0, y1 in ((9.7, 12), (13, 15.3))]
    low = [row(bays, .9, 4.7, 3.9, 'shops', .6, dress=None), row([last], .2, 3.5, 1.3, 'door', .6, dress=None)]
    arches = [row([*bays, gate], 17.6, 20.2, 3.9, 'arched', 1.95, dress='flat', width=.55, out=.3, sill=False)]
    attic = [row([x + s * .95 for x in (*bays, gate) for s in (-1, 0, 1)], 21.9, 22.8, .6, 'one', dress=None)]
    dress(f, [(foot, 5.5, 'base', .55, 0, 7), (foot, 7.3, 'base', .55, 7, 10.5), (foot, 5.5, 'base', .55, 10.5, long), (5.5, 16, 'wall', None, 0, 7), (7.3, 16, 'wall', None, 7, 10.5), (5.5, 16, 'wall', None, 10.5, long), (16, top, 'wall', None, 0, long), (top, 23.6, 'wall', None, 0, long)], [*wide, *middle, *low, *arches, *attic, row([gate], 0, 6.5, 3.3, 'gate', 1.65, dress=None)], reveal=.45)
    for a, b in ((4.7, 7.1), (10.4, 12.7), (16.9, 21.2)):
        f.box(a, b, foot, 1.2, 0, 1.3, 'plinth')
        for k in range(8): f.box(a + .03, b - .03, 1.2 + k * .55, 1.7 + k * .55, 0, 1.18, 'base')
        f.box(a - .05, b + .05, 5.6, 5.85, 0, 1.35, 'trim')
    for u in (5.9, 11.55, 17.9, 20.1):
        column(f, u, 5.85, 15.9, .8, .3, 'shaft', sides=24)
        f.box(u - .85, u + .85, 15.2, 15.5, 0, 1.15, 'trim'); f.box(u - 1, u + 1, 15.6, 15.95, 0, 1.35, 'trim')
    for y in (5.5, 8.75, 12.3): f.ledge(0, 5, belt(y, .5, .12), 'trim'); f.ledge(12.5, 17, belt(y, .5, .12), 'trim')
    f.add('prism', outline=[[gate - .3, 6.35], [gate + .3, 6.35], [gate + .45, 7.3], [gate - .45, 7.3]], d=[0, .4], finish='trim')
    f.box(gate - 1.8, gate + 1.8, 7.75, 9, 0, .2, 'board'); f.ledge(gate - 1.9, gate + 1.9, belt(9, .2, .35), 'trim', wrap=.2)
    f.add_sign(gate, 8.38, [3.3, .9], .215, [['t', 'ФЕДЕРАЛЬНАЯ СЛУЖБА', .5, .58, .26, '#c9a24e', 'mont', 'c', .96], ['t', 'СУДЕБНЫХ ПРИСТАВОВ', .5, .16, .26, '#c9a24e', 'mont', 'c', .96]])
    f.ledge(0, long, crown(16, 1.1, 1.3), 'trim', wrap=.5)
    f.ledge(0, long, belt(21.3, .3, .3), 'trim', wrap=.2)
    for u in (5.7, 11.7, 18.5): f.pilaster(u, 1.1, 17.1, 21.3, .2, 'trim')
    for x in (*bays, gate):
        for s in (-1.45, -.48, .48, 1.45): column(f, x + s, 21.75, 22.85, .13, .08, 'trim', sides=10)
    cornice(f, 0, long, 22.9, .7, .8, pitch=.7)


def raise_part(t, ring, top, finish):
    """Front part higher than the rest of the house, with plain sides and its own roof; the first edge of the ring is the dressed front"""
    for k in range(1, len(ring)):
        left, right = ring[(k + 1) % len(ring)], ring[k]
        f = t.add_wall(left, right)
        f.holes([], finish, foot, top, 0, math.dist(left, right), .1, 'frame')
        f.ledge(0, math.dist(left, right), crown(top - .3, .3, .2), 'trim', wrap=.2)
    points, low = t.points, t.top
    t.points, t.top = list(ring), top
    t.roof(t.points, .3, .3, 1.6)
    t.points, t.top = points, low


def kuznetsky_14():
    """Kuznetsky Most 14, former fur house: green with white frames and great panes over a shop storey of brown granite, after photo 97124442"""
    t = TownFront(2669529, 'Кузнецкий Мост 14', read_house(2669529), 8.04, 16.3, dict(wall='#a6d3ac', trim='#f6f7f1', base='#35292a', plinth='#2a2223', roof='#6f8a78', frame='#e9eae2', frameDark='#2f2524', red='#7c3a33', ochre='#c8a45c', yard='#c9cfbf', pipe='#b7c0ba'), near=.75)
    f = t.wall((-45.48, 137.57), (-69.17, 143.64))
    long, cut, back = f.width, 5.75, -.5
    side, centre = [2.9, long - 2.9], [long / 2 + k * 4.33 for k in (-1, 0, 1)]
    for a, b in ((0, cut), (long - cut, long)):
        at = [u for u in side if a < u < b]
        pairs = [u + s * .95 for u in at for s in (-1, 1)]
        dress(f, [(foot, 5, 'base', None, a, b), (5, 12.7, 'wall', .5, a, b), (12.7, 16.3, 'wall', None, a, b)], [row(at, .2, 4.1, 3.6, 'shopDark', dress=None), row(at, 5.8, 8.6, 2.9, 'one', width=.25, sill=False), row(at, 9.5, 12, 2.9, 'one', .45, width=.25, sill=False), row(pairs, 13.35, 14.9, 1.3, 'one', width=.15)], reveal=.3)
        for u in at:
            f.box(u - 1.6, u + 1.6, 8.75, 9.4, .02, .1, 'trim'); f.box(u - 1, u + 1, 8.85, 9.3, .1, .13, 'ochre')
            f.box(u - 1.6, u + 1.6, 12.25, 12.6, .02, .1, 'trim')
            balcony(f, u, 4, 5.55, .8, 0, 'base', brackets=False)
            f.add('bar', path=[[u + .5 * math.cos(k * math.pi / 8), 6.05 + .5 * math.sin(k * math.pi / 8), .78] for k in range(17)], radius=.03, sides=5, finish='iron')
            for s in (-1, 1):
                column(f, u + s * 2.15, .1, 4.4, .22, .15, 'base', sides=14)
                f.pilaster(u + s * 2.3, .5, 13.1, 15.3, .12, 'trim')
    for u in (cut - .02, long - cut):
        f.box(u, u + .02, foot, 5, back, 0, 'base'); f.box(u, u + .02, 5, 16.3, back, 0, 'wall')
    a, b = cut, long - cut
    dress(f, [(foot, 5, 'base', .6, a, b), (5, 12.7, 'wall', None, a, b), (12.7, 16.3, 'trim', None, a, b)], [row(centre, .3, 4.1, 3.3, 'shopDark', dress=None), row(centre, 5.75, 8.6, 3.2, 'one', width=.2, sill=False), row(centre, 9.5, 12.1, 3.2, 'one', .5, width=.2, sill=False), row(even_places(a, b, 6), 13.3, 15, 1.85, 'one', dress=None)], d=back, reveal=.3)
    for u, name in zip(centre, ('FOURRURES', 'A.M. MICHAILOFF', 'PELZWAREN')):
        f.box(u - 1.7, u + 1.7, 8.72, 9.35, back, back + .1, 'ochre')
        f.add_sign(u, 9.04, [3.2, .5], back + .115, [['t', name, .5, .16, .68, '#54381f', 'mont', 'c', .96]])
        f.box(u - 1.7, u + 1.7, 12.25, 12.6, back, back + .1, 'trim')
    for u in (a + .35, (centre[0] + centre[1]) / 2, (centre[1] + centre[2]) / 2, b - .35):
        f.pilaster(u, .55, 5.5, 11.4, .15, 'wall', back); f.box(u - .4, u + .4, 11.4, 12.5, back, back + .28, 'trim')
    for k in range(7): f.box(a + (b - a) * k / 6 - .11, a + (b - a) * k / 6 + .11, 13.2, 15.1, back, back + .15, 'red')
    for y, tall, out, finish in ((4.6, .8, .7, 'base'), (12.7, .35, .25, 'trim')):
        f.ledge(0, cut, crown(y, tall, out), finish, wrap=out); f.ledge(long - cut, long, crown(y, tall, out), finish, wrap=out)
        f.ledge(cut, long - cut, crown(y, tall, out, back), finish, d=back)
    f.ledge(0, cut, crown(15.3, 1, 1.1), 'trim', wrap=1); f.ledge(long - cut, long, crown(15.3, 1, 1.1), 'trim', wrap=1); f.ledge(cut, long - cut, crown(15.3, 1, 1.1, back), 'trim', d=back)
    f.holes([[u, 1.5, 16.55, 17.1, 'one', 0] for u in even_places(.6, long - .6, 10)], 'wall', 16.3, 17.3, 0, long, .1, 'frameDark', d=-.7)
    f.box(0, long, 17.3, 17.42, -1.2, -.6, 'trim')
    for u in (.5, cut, long - cut, long - .5): f.box(u - .35, u + .35, 16.3, 17.9, -1.1, -.5, 'trim')
    f.pipe(.15, .2, 15.4, 'pipe', .2)
    t.close(dict(rows=[1, 6, 10], pitch=3.4, w=1.3, h=2), slope=.35, cap=2.4)
    return t


def even_places(a, b, n):
    return [round(a + u, 2) for u in spread(0, b - a, n)]


def kuznetsky_9():
    """Kuznetsky Most 9/10: two yellow storeys with tall dark windows, a small gable over the door"""
    t = TownFront(2669500, 'Кузнецкий Мост 9/10', read_house(2669500), 8.1, 11, dict(wall='#ecd9a6', trim='#f0e5c4', base='#e9d6a3', plinth='#8f8378', roof='#788083', frame='#54382c', yard='#e6d6ab', pipe='#a9a79f'), near=.1)
    f = edge(t, 1)
    at = [1.3, 3.8, 6.3, 9]
    storeys(f, 0, f.width, 11, [row(at[:3], 1.7, 4.5, 1.3, 'tee', dress=None), row([at[3]], .5, 4.3, 1.5, 'door', dress='flat', trim='plinth', width=.3), row(at, 6.1, 9, 1.3, 'tee', dress='flat', width=.15, apron=.3)], [5.2], base=5.2, joints=.45, pitch=.3)
    f.add('prism', outline=[[7.4, 11], [f.width + .1, 11], [9, 12.4]], d=[-.5, .5], finish='trim')
    for k, count in ((2, 1), (3, 12), (0, 9)):
        g = edge(t, k)
        places = spread(0, g.width, count)
        storeys(g, 0, g.width, 11, [row(places, 1.7, 4.5, 1.3, 'tee', dress=None), row(places, 6.1, 9, 1.3, 'tee', dress='flat', width=.15, apron=.3)], [5.2], base=5.2, pitch=.3)
        for a, b in zip(places, places[1:]): g.pilaster((a + b) / 2, .5, 5.5, 10, .1, 'trim')
    for front in (f, g): front.box(0, front.width, foot, 1.4, 0, .1, 'plinth')
    t.close(slope=.3, cap=2)
    return t


def neglinnaya_10():
    """Neglinnaya 10: pale cream corner house with a rounded corner, dark shop storey and arched dormers in the top line"""
    t = TownFront(2669502, 'Неглинная 10', read_house(2669502), 6.2, 16.6, dict(wall='#e9e3d0', trim='#f2eee2', base='#82807b', plinth='#5f5d5a', roof='#7b8385', frame='#e8e4db', frameDark='#3c3835', yard='#ded7c4', pipe='#b9b6ae'), near=.15)
    for k in (1, 2, 3, 4, 5, 6, 7, 8, 9, 11):
        f = edge(t, k)
        long = f.width
        rows = []
        if long > 2.4:
            rows = even(0, long, 2.75, (5.9, 7.6, 1.05, 'two', 0, 'flat', dict(width=.14)), (9.1, 11, 1.05, 'two', 0, 'ledge', dict(width=.16, lift=.08)), (12.7, 14.6, 1.0, 'arched', .5, 'flat', dict(width=.2)))
        if long > 6: rows += even(0, long, 4.2, (.5, 3.6, 3, 'shopsDark', 0, None, {}))
        storeys(f, 0, long, 16.6, rows, [4.6, 8.3, 12], base=4.6, out=.6)
        if long > 12:
            n = round(long / 11)
            for j in range(n + 1): f.pipe(min(max(long * j / n, .3), long - .3), .2, 15.8, 'pipe', .2)
            for u in spread(0, long, n): f.add('prism', outline=arch([u - 1.9, u + 1.9, 16.4, 18.5], 1.9), d=[-.5, .25], finish='trim')
    t.close(dict(rows=[1, 5.9, 9.1, 12.7], pitch=3, w=1.1, h=1.9), slope=.35, cap=2.4)
    return t


def pushechnaya_row():
    """Pushechnaya 7/5: beige row with a gateway, and the pale green corner of Rozhdestvenka"""
    t = TownFront(2669551, 'Пушечная 7/5', read_house(2669551), 9, 12.6, dict(wall='#c9d6c4', trim='#eceee5', base='#a9c2aa', beige='#d9c6bd', plinth='#77736e', roof='#788083', frame='#e9e6de', frameDark='#3b3330', yard='#d3cdbf', pipe='#b9b6b0', green='#3f6b4f'), near=.15)
    f = edge(t, 4)
    long, cut, gate = f.width, 65.5, 41.5
    at = [u for u in steps(1.8, 3, 21) if u < cut]
    low = [u for u in steps(3.2, 4.6, 14) if abs(u - gate) > 3 and u < cut - 1]
    storeys(f, 0, cut, 11.9, [row(at, 4.9, 6.7, 1.45, 'two', dress='sill'), row(at, 8.4, 10.3, 1.45, 'two', dress='sill'), row(low, .7, 3.2, 3.2, 'shopsDark', dress=None), row([gate], .05, 3.5, 2.9, 'arched', .9, dress=None)], [4, 7.9], base=4, base_finish='beige', wall='beige', out=.4, pitch=0)
    f.box(gate - 1.45, gate + 1.45, .05, 3.4, -.19, -.12, 'dark')
    for u in (38.8, 44.2, cut - .4): f.pilaster(u, .6, .5, 11.2, .12, 'trim')
    f.add('letters', text='ВкусВилл', rect=[24, 29.5, 3.4, 3.95], d=[.02, .1], colour='#1e9a4b')
    for u in (.3, 13, 26, 52, cut): f.pipe(u, .2, 11.2, 'pipe', .2)
    mint_front(f, cut, long)
    mint_front(edge(t, 3), 0, edge_width(t, 3))
    mint_front(edge(t, 2), 0, edge_width(t, 2))
    t.close(dict(rows=[1, 5, 8.5], pitch=3, w=1.2, h=1.8), slope=.4, cap=2.8)
    return t


def edge_width(t, k):
    points = t.house['points']
    return math.dist(points[k], points[(k + 1) % len(points)])


def mint_front(f, a, b):
    if b - a < 5: rows = []
    else: rows = even(a, b, 2.5, (5.8, 7.9, 1.15, 'two', 0, 'ledge', dict(width=.2, lift=.2, apron=.4)), (9.3, 11.2, 1.1, 'two', 0, 'flat', dict(width=.18))) + even(a, b, 4.2, (.5, 3.5, 2.9, 'shopsDark', 0, 'flat', dict(width=.15, trim='green')))
    storeys(f, a, b, 12.6, rows, [4.3, 4.9, 8.6], base=4.3, pitch=.4)
    if rows:
        for k in range(round((b - a) / 7.5) + 1): f.pilaster(min(max(a + k * 7.5, a + .4), b - .4), .6, 5.1, 11.8, .14, 'trim')


def savoy():
    """Hotel Savoy, Rozhdestvenka 3/6: grey-brown stucco, top storey behind a row of close pale piers, deep entrance canopy"""
    t = TownFront(6210567, 'Отель «Савой»', read_house(6210567), 5.5, 20.3, dict(wall='#877c70', trim='#aa9e90', base='#7d7267', plinth='#4d4743', roof='#565a5b', frame='#d9d3c8', frameDark='#3b302a', yard='#96897b', pier='#cfc6b8', awning='#6b2f33', gold='#c19a4a', pipe='#6a625a'), near=.15)
    f = edge(t, 3)
    savoy_wall(f, f.width, [3.6, f.width - 8], True)
    for k in (2, 1):
        g = edge(t, k)
        savoy_wall(g, g.width, [g.width / 2], False)
    # canopy over the entrance at the south end
    f.box(1.2, 13.2, 4.5, 4.75, 0, 2.6, 'iron'); f.box(1.1, 13.3, 4.35, 4.95, 2.55, 2.65, 'iron')
    f.add('prism', outline=[[6.5, 4.9], [11.5, 4.9], *[[9 + 2.5 * math.cos(k * math.pi / 8), 4.95 + .7 * math.sin(k * math.pi / 8)] for k in range(9)]], d=[2.5, 2.66], finish='iron')
    f.add('letters', text='САВОЙ', rect=[7.9, 10.1, 4.95, 5.35], d=[2.67, 2.72], colour='#d9b25c')
    t.close(dict(rows=[1, 5, 9, 13, 17], pitch=3, w=1.1, h=1.9), slope=.3, cap=2)
    return t


def savoy_wall(f, long, ends, hasShops):
    axes = [u for u in steps(2, 2.75, int(long / 2.75)) if u < long - 1]
    bays = [u for k, u in enumerate(axes) if k % 3 == 1] if hasShops else ends
    arched = [u for u in axes if u not in bays]
    rows = [row(axes, 5.6, 7.9, 1.2, 'arched', .6, dress='key', width=.15), row([u for u in axes if u not in bays], 9.6, 11.6, 1, 'two', dress='sill'), row(bays, 9.5, 12, 2.1, 'triple', dress='ledge', width=.28), row([u for u in axes if min(abs(u - e) for e in ends) > 1.6], 13.1, 15, .95, 'two', dress='sill'), row(ends, 13, 15.4, 1.7, 'arched', .85, dress='flat', width=.3), row(steps(1, .92, int((long - 1.2) / .92)), 17, 19, .55, 'one', dress=None)]
    if hasShops: rows.append(row(steps(2.9, 4.4, 10), .5, 3.7, 3, 'shopsDark', dress=None))
    storeys(f, 0, long, 20.3, rows, [4.6, 8.6, 16.3], base=4.6, out=.9)
    dress_line = steps(.55, .92, int((long - .4) / .92))
    for u in dress_line: f.box(u - .15, u + .15, 16.9, 19.1, 0, .14, 'pier')
    for u in arched: f.box(u - .45, u + .45, 11.9, 12.5, 0, .1, 'trim')
    for u in bays:
        f.box(u - 1.4, u + 1.4, 8.9, 9.35, 0, .45, 'trim')
        for s in (-1, 1): f.box(u + s * 1.1 - .15, u + s * 1.1 + .15, 8.3, 8.9, 0, .35, 'trim')
    if not hasShops: return
    for u in steps(2.9, 4.4, 10)[3:]: f.add('plane', points=[[u - 1.6, 3.5, 1.3], [u + 1.6, 3.5, 1.3], [u + 1.6, 4.4, .05], [u - 1.6, 4.4, .05]], finish='awning')
    for u in (.3, 14.8, 27, 39.5): f.pipe(u, .2, 19.5, 'pipe', .2)


bank = dict(wall='#efd9a4', trim='#f1eee6', base='#ecd6a2', plinth='#8d8b87', roof='#75807f', frame='#7c5a3e', frameDark='#4a3526', yard='#e9d7ad', pipe='#b5b3ab', stone='#eadfbe', rose='#dcc4a6', granite='#8f8f8d', plaster='#beb7a8')


def state_bank():
    """Bank of Russia, Neglinnaya 12: yellow with white half columns between an arched middle and side wings, behind a stone and iron fence"""
    t = TownFront(96935135, 'Банк России', read_house(96935135), 4.3, 16.6, bank, near=.2)
    for k, kind in ((6, 'wing'), (4, 'middle'), (2, 'wing')):
        bank_front(edge(t, k), kind)
    for k in (3, 5):
        f = edge(t, k)
        storeys(f, 0, f.width, 18.4, [], [8.2], base=8.2, out=.7)
    t.close(dict(rows=[2, 9.6], pitch=3.6, w=1.4, h=2.8), slope=.3, cap=2)
    bank_fence(t)
    return t


def bank_front(f, kind):
    """Ruled ground storey, tall storey with half columns, entablature with round shields"""
    long, isMiddle = f.width, kind == 'middle'
    top = 18.4 if isMiddle else 16.6
    n = 3 if isMiddle else round(long / 4.2)
    at = spread(0, long, n)
    upper = row(at, 9, 14.3, 2.6, 'arched', 1.3, dress='flat', width=.35, trim='trim') if isMiddle else row(at, 9.2, 12.9, 1.6, 'tee', dress='ledge', width=.22, trim='trim')
    dress(f, [(foot, 7.6, 'base', .55, 0, long), (7.6, top, 'wall', None, 0, long)], [row(at, 2.6, 5.8, 1.6, 'arched', .8, dress='key', width=.2, trim='base'), upper])
    f.box(0, long, foot, 1.4, 0, .15, 'granite')
    f.ledge(0, long, belt(7.5, .4, .3), 'trim', wrap=.3)
    order = top - 3
    for k in range(n + 1):
        u = min(max(long * k / n, .7), long - .7)
        column(f, u, 8.1, order, .42, .25, 'trim', sides=16)
        f.add('turned', at=[u, order + 1.05, .1], shape=[[.38, 0], [.38, .01]], sides=14, finish='trim')
    f.ledge(0, long, belt(order, .45, .45), 'trim', wrap=.4)
    for u in at:
        f.add('ball', at=[u, order + 1.05, .03], size=[.75, .75, .12], finish='trim')
    cornice(f, 0, long, top - 1.1, 1.1, .9, pitch=.5)
    f.box(0, long, top, top + .9, -.5, -.05, 'trim')
    for k in range(n + 1): f.box(max(long * k / n - .5, 0), min(long * k / n + .5, long), top, top + 1.25, -.6, .05, 'trim')


def bank_fence(t):
    """Granite base, iron rails and yellow piers with white caps along Neglinnaya; the base steps down with the street"""
    a, b = ((p[0] - t.origin[0], p[1] - t.origin[1]) for p in ((-149.4, -24.5), (-145.2, 55.5)))
    f = t.add_wall(a, b)
    long, gates = math.dist(a, b), (31, 49)
    ends = [0, gates[0] - 2.95, gates[0] + 2.95, gates[1] - 2.95, gates[1] + 2.95, long]
    for a, b in zip(ends[::2], ends[1::2]):
        count = round((b - a) / 4.6)
        for k in range(count):
            u0, u1 = a + (b - a) * k / count, a + (b - a) * (k + 1) / count
            y = fence_ground((u0 + u1) / 2, long) + 1.05
            f.box(u0, u1, y - 4, y, -.22, .22, 'granite')
            f.box(u0, u1, y, y + .1, -.26, .26, 'granite')
            f.add('railing', **{'from': [u0, y + .1, 0], 'to': [u1, y + .1, 0]}, height=1.75, count=round((u1 - u0) / .15), pattern='bars', finish='iron')
            f.box(u0 - .07, u0 + .07, y, y + 2.15, -.07, .07, 'iron')
    for m in gates:
        y = fence_ground(m, long)
        for s in (-1, 1):
            u = m + s * 2.5
            f.box(u - .45, u + .45, y - 3, y + 3.4, -.45, .45, 'wall')
            f.box(u - .2, u + .2, y + 1.1, y + 2.9, .45, .5, 'trim')
            f.box(u - .6, u + .6, y + 3.4, y + 3.6, -.6, .6, 'trim')
            f.add('prism', outline=arch([u - .55, u + .55, y + 3.6, y + 4], .38), d=[-.55, .55], finish='trim')
        f.add('railing', **{'from': [m - 2.05, y + .1, 0], 'to': [m + 2.05, y + .1, 0]}, height=2.9, count=26, pattern='bars', finish='iron')


def fence_ground(u, long):
    return -3.2 + 4.45 * u / long


def bank_block(t, edges, top):
    """Cream stone block of the 1930s: smooth ground storey, one tall storey, then twice two storeys with windows in pairs"""
    for k in edges:
        f = edge(t, k)
        long = f.width
        n = max(round(long / 5.6), 1)
        at = [round(u, 2) for u in spread(0, long, n)] if long > 4 else []
        pairs = [u + s * .9 for u in at for s in (-1, 1)]
        dress(f, [(foot - 3, 1.9, 'granite', None, 0, long), (1.9, 7, 'rose', None, 0, long), (7, top, 'stone', .62, 0, long)], [row(spread(0, long, n * 2) if at else [], 3.1, 5, 1.45, 'two', dress=None), row(at, 9.8, 13.2, 1.9, 'triple', dress=None), *[row(pairs, y, y + 2.7, 1.3, 'tee', dress=None) for y in (17.9, 21.5, 27.3, 30.6)]], reveal=.35)
        for y, tall, out in ((3, .2, .15), (6.9, .4, .3), (16.2, .5, .35)): f.ledge(0, long, belt(y, tall, out), 'stone', wrap=out)
        f.ledge(0, long, crown(25.5, .8, .6), 'stone', wrap=.6)
        cornice(f, 0, long, top - 1.1, 1.1, 1.2, finish='stone', pitch=.8)
        for j in range(n + 1):
            u = min(max(long * j / n, .6), long - .6)
            f.pilaster(u, .9, 7.3, 16.2, .1, 'stone'); f.pilaster(u, .9, 17, 25.4, .1, 'stone'); f.pilaster(u, .9, 26.4, top - 1.2, .1, 'stone')
        if long > 12:
            for u in spread(0, long, 3)[::2]: f.pipe(u + 2.8, 1.9, top - 1.2, 'pipe', .25)


def bank_south():
    t = TownFront(44642915, 'Банк России, южный корпус', read_house(44642915), 5.7, 35, bank, near=.2)
    bank_block(t, (2, 1, 3, 0, 4, 5), 35)
    f = t.add_wall(*((p[0] - t.origin[0], p[1] - t.origin[1]) for p in ((-143.91, 56.87), (-143.2, 89.11))))
    f.box(3.2, 7.2, 0, 4.9, .35, .7, 'granite'); f.box(4.1, 6.3, .1, 4, .7, .75, 'door')
    f.box(1.6, 8.8, 5, 5.5, 0, 2.6, 'stone')
    f.box(25.4, 31, 0, 6.3, .0, .4, 'granite'); f.box(26.4, 30, .1, 5.2, .4, .44, 'iron')
    t.close(slope=.1, eaves=.2, cap=1)
    return t


def bank_north():
    t = TownFront(31608129, 'Банк России, северный корпус', read_house(31608129), 1.6, 35, dict(bank, plaster='#c6b99e', deep='#9b917c', spandrel='#77808a', zinc=('metal', '#aeb3b4'), steel=('frame', '#4b4f55')), near=.2)
    t.mark.window('steel', 'steel', [[.3, 6, 1, 1, 'glass'], [.35, 6, 1, 1, 'glass'], [.35, 6, 1, 1, 'glass']], 'office', frame=.07, leaf=.04, transom=.06)
    t.mark.window('steelLow', 'steel', [[.5, 6, 1, 1, 'glass'], [.5, 6, 1, 1, 'glass']], 'office', frame=.07, leaf=.04, transom=.06)
    t.mark.window('six', 'frameDark', [[.34, 2, 1, 1, 'glass'], [.33, 2, 1, 1, 'glass'], [.33, 2, 1, 1, 'glass']], 'office', frame=.1, leaf=.05, transom=.09)
    bank_block(t, (1, 2, 4, 5, 6, 7), 35)
    lane_back(edge(t, 3))
    t.close(slope=.1, eaves=.2, cap=1)
    return t


def lane_back(f):
    """Side of the bank to Sandunovsky lane after photos of 2017 and 2021, from the institute's workshops down to Neglinnaya: plaster with two rows of small windows under high glazed bays, then ruled stone with one tall window to a bay under windows in pairs; the lower edge of the plaster climbs with the lane"""
    long, turn = f.width, 41.3
    lane_cellar(f, turn, long)
    lane_plaster(f, turn)
    lane_stone(f, turn, long)
    f.ledge(0, long, crown(18.6, .95, .75), 'plaster', wrap=.5)
    f.ledge(0, long, crown(27.4, 1.1, .75), 'plaster', wrap=.5)
    cornice(f, 0, long, 33.9, 1.1, 1.3, 'plaster', pitch=.8)
    for low, high in ((16.2, 15.5), (28.1, 27.7), (41.4, 40.9), (55.1, 55.1), (68.9, 68.9), (82.7, 82.7), (96.5, 96.5)): lane_pipe(f, low, high, 7.4 if low > turn else lane_edge(low))
    for u, y in ((10.7, 15.4), (20.4, 15.3), (26.6, 15.4), (32.7, 15.4), (35.2, 15.4), (38.9, 15.5), (29.4, 12), (33, 25.1), (35, 20), (35, 20.9), (38, 20), (42.7, 16.4), (47.9, 16.5), (49, 16.5), (50.1, 16.5), (86.2, 8.2), (86.2, 13.4), (87.4, 14.3), (93.4, 13.2)): cooler(f, u, y)


def lane_edge(u):
    """Height of the lower edge of the plaster part"""
    return 11 - .063 * u


def lane_cellar(f, turn, long):
    """Dark storey behind the fence, set back under the wall, with a gate at the end of the plaster part; the windows are seen only between the bars and partly guessed"""
    at = [u for u in spread(turn, long, 18)]
    high = [u for u in at if u > 72]
    rows = [[u, 2.3, 4.5, 6.9, 'twoDark', 0] for u in at] + [[u, 2.3, .8, 3, 'twoDark', 0] for u in high]
    f.holes(rows, 'deep', foot - 3, 7.4, turn, long, .25, 'deep', d=-.6)
    f.add('wall', outline=f.corners(0, turn, foot, 11), holes=[], reveal=.1, d=-.6, finish='deep')
    for k in range(1, 6):
        u = 7.5 + k * 4.6
        f.add('window', rect=[u - .9, u + .9, lane_edge(u) - 2.6, lane_edge(u) - .5], d=-.55, style='two')
    f.box(35.6, 40.6, 3, lane_edge(38) - .5, -.6, -.55, 'pipe')
    for u in [*spread(turn, long, 18), long]: f.box(max(u - 2.05, turn), max(u - 1.4, turn + .6), foot - 3, 7.3, -.6, -.1, 'plaster')
    for u in (34.9, 41): f.box(u - .4, u + .3, 2.5, lane_edge(u) + .1, -.6, -.05, 'plaster')
    f.ledge(turn, long, belt(7.1, .35, .3), 'plaster')


def lane_plaster(f, turn):
    """Part beside the workshops: small windows with air conditioners below, two storeys of steel glazing between pilasters above"""
    small = [[u, 1.65, y, y + 2.1, 'two', 0] for u in (13.4, 19.6, 25.9, 32, 38.2) for y in (11.1, 14.5)]
    single = [[37.5, 1.6, 20.1, 22.7, 'arched', .8], [37.5, 1.5, 24.3, 26.1, 'two', 0], [36.9, 1.4, 29.4, 30.7, 'two', 0], [36.9, 1.4, 31.9, 33.3, 'two', 0]]
    bays = [12.9, 19.1, 25.3, 31.4]
    glazed = [[u, 4.3, y0, y1, None, 0] for u in bays for y0, y1 in ((19.6, 26.7), (28.9, 33.5))]
    holes = [arch([m - w / 2, m + w / 2, y0, y1], rise) for m, w, y0, y1, _, rise in small + single + glazed]
    f.add('wall', outline=[[0, lane_edge(0)], [turn, lane_edge(turn)], [turn, 35], [0, 35]], holes=holes, reveal=.3, d=0, finish='plaster')
    f.glaze(small + single, -.3)
    for u in bays:
        for y0, mid, y1, style in ((19.6, 22.6, 26.7, 'steel'), (28.9, 30.3, 33.5, 'steel')):
            f.add('window', rect=[u - 2.15, u + 2.15, mid + .35, y1], d=-.3, style=style)
            f.add('window', rect=[u - 2.15, u + 2.15, y0, mid - .35], d=-.3, style='steelLow')
            f.box(u - 2.15, u + 2.15, mid - .35, mid + .35, -.3, -.2, 'spandrel')
    for u in (9.9, 16, 22.2, 28.35, 34.5):
        cap_block(f, u, 18.6)
        for y0, y1 in ((19.55, 27.4), (28.5, 33.9)):
            f.pilaster(u, 1.2, y0, y1, .16, 'plaster')
            f.box(u - .7, u + .7, y1 - .75, y1 - .5, 0, .24, 'plaster'); f.box(u - .78, u + .78, y1 - .25, y1, 0, .34, 'plaster')


def lane_stone(f, turn, long):
    """Ruled stone part: bays of 6.9 metres, each with one tall window and two storeys of window pairs above"""
    at = [round(u, 2) for u in spread(turn, long, 9)]
    pairs = [round(u + s * 1.15, 2) for u in at for s in (-1, 1)]
    dress(f, [(7.2, 18.6, 'plaster', .62, turn, long), (19.5, 27.4, 'plaster', .62, turn, long), (28.5, 35, 'plaster', .62, turn, long)], [row(at, 10.6, 15.4, 2.9, 'six', dress=None), *[row(pairs, y, y + tall, 1.7, 'tee', dress=None) for y, tall in ((20.1, 2.9), (23.8, 2.9), (29, 1.9), (31.6, 1.9))]], reveal=.4)
    f.box(turn, long, 18.6, 19.5, -.1, 0, 'plaster'); f.box(turn, long, 27.4, 28.5, -.1, 0, 'plaster')
    for u in at:
        for y0, y1 in ((19.6, 27), (28.6, 33.8)):
            f.pilaster(u, .5, y0, y1, .1, 'plaster')
            for s in (-1, 1): f.pilaster(u + s * 2.2, .28, y0, y1, .1, 'plaster')
        f.box(u - 2.05, u + 2.05, 23.15, 23.5, 0, .2, 'plaster')
    for k in range(10):
        u = min(max(turn + (long - turn) * k / 9, turn + .5), long - .5)
        cap_block(f, u, 18.6)
        f.pilaster(u, .8, 7.45, 18, .1, 'plaster')


def cap_block(f, u, y):
    """Stepped head of a pilaster under the main belt"""
    for half, low, out in ((.5, .95, .16), (.62, .65, .28), (.75, .3, .42)): f.box(u - half, u + half, y - low, y, 0, out, 'plaster')


def lane_pipe(f, low, high, foot_at):
    """Zinc downpipe that steps out around the main belt"""
    down = [[low, foot_at - .3, .5], [low, foot_at, .25], [low, 17.3, .25], [low, 17.6, .5], [high, 18.5, .9], [high, 19.8, .9], [high, 20.1, .3], [high, 27.1, .3], [high, 27.5, .9], [high, 28.7, .9], [high, 29, .3], [high, 33.7, .3]]
    for a, b in zip(down, down[1:]): f.add('bar', path=[a, b], radius=.1, sides=8, finish='zinc')
    for u, y in ((low, 10), (low, 13.5), (low, 17.2), (high, 22), (high, 26.9), (high, 31.5)): f.box(u - .13, u + .13, y, y + .08, 0, .38, 'zinc')


def cooler(f, u, y):
    """Air conditioner box on two brackets"""
    f.box(u - .42, u + .42, y, y + .6, .14, .46, 'trim')
    f.add('turned', at=[u - .1, y + .3, .465], shape=[[.24, 0], [.24, .005]], sides=14, finish='pipe')
    for s in (-1, 1): f.box(u + s * .3 - .025, u + s * .3 + .025, y - .05, y, 0, .46, 'pipe')


def bath_lane():
    """Side of the Sanduny baths on the lane: pale green, tall ground windows in heavy quoined frames over a sand coloured base with cellar windows; its east end is the red brick part with a carved gateway, up to the iron gate"""
    t = TownFront(6812723, 'Сандуны', read_house(6812723), 4.6, 11.2, dict(wall='#dbe2cf', trim='#f1f2ec', base='#cfc09a', plinth='#9b9382', roof='#77807f', frame='#5a3b33', yard='#dcdccb', pipe='#bfc2bd', cream='#e2d9b4', gold='#d9a441', **brick_lane), near=.2)
    for k in (0, 18, 1, 2):
        f = edge(t, k)
        long = 15.2 if k == 18 else f.width
        rows = even(0, long, 3.6, (2.7, 5.5, 1.55, 'arched', .32, 'key', dict(width=.28)), (7.4, 9.4, 1.35, 'two', 0, 'flat', dict(width=.2)))
        at = rows[0]['at']
        rows.append(row(at, .2, .75, 1.5, 'one', .16, dress=None))
        dress(f, [(foot, 1.5, 'base', None, 0, long), (1.5, 11.2, 'cream' if k == 18 else 'wall', None, 0, long)], rows)
        for u in at:
            for s in (-1, 1):
                for y in (2.95, 3.75, 4.55): f.box(u + s * 1.0 - .17, u + s * 1.0 + .17, y, y + .36, 0, .07, 'trim')
                f.box(u + s * .9 - .09, u + s * .9 + .09, 2.2, 2.45, 0, .1, 'trim')
            f.box(u - 1.1, u + 1.1, 2.45, 2.58, 0, .17, 'trim')
        f.ledge(0, long, belt(1.4, .15, .14), 'trim'); f.ledge(0, long, belt(6.3, .35, .2), 'trim')
        cornice(f, 0, long, 10.4, .8, .55, pitch=.45)
        if k == 18:
            carved_gate(f, long, long + 2.7, 1.68, 7.5, 11.2)
            red_bays(f, long + 2.7, f.width, 4, (3.37, 4.2), 7.5, 11.2)
        for j in range(round(long / 13) + 1): f.pipe(min(max(j * 13.2, .3), long - .3), .1, 10.9, 'pipe', .2)
    t.close(dict(rows=[3, 8], pitch=3.4, w=1.2, h=2), slope=.35, cap=2.6)
    return t


def department_store():
    """TSUM on the side of Kuznetsky Most: grey stone with flat ribbed piers, wide metal windows, upper storeys set back"""
    t = TownFront(2669485, 'ЦУМ', read_house(2669485), 6.6, 19.5, dict(wall='#a7a194', trim='#b4aea1', base='#8f897e', plinth='#5b5752', roof='#7d8281', frame='#4c5350', frameDark='#33302e', yard='#a39d90', gold='#d9b26a', light='#f0d9a5'), near=.2)
    for k in (1, 4, 5, 6, 7, 8, 9):
        f = edge(t, k)
        long = f.width
        n = max(round(long / 5.6), 1)
        at = spread(0, long, n) if long > 5 else []
        dress(f, [(foot, 6.2, 'base', None, 0, long), (6.2, 19.5, 'wall', None, 0, long)], [row(at, .4, 4.6, 3.6, 'shopsDark', dress=None), row(at, 7.5, 10.9, 3.9, 'triple', dress=None), row(at, 13, 16.3, 3.9, 'triple', dress=None)], reveal=.5)
        for j in range(n + 1):
            u = min(max(long * j / n, .6), long - .6)
            f.pilaster(u, 1.15, 0, 17.6, .3, 'trim')
            for s in (-.32, 0, .32): f.box(u + s - .07, u + s + .07, 6.6, 16.8, .3, .36, 'wall')
        for u in at: f.box(u - 1.5, u + 1.5, 11.4, 12.4, 0, .08, 'trim')
        f.ledge(0, long, belt(5.9, .4, .45), 'trim', wrap=.4)
        cornice(f, 0, long, 17.8, 1.7, 1.1, pitch=.7)
        set_back(f, 3, long - 3, 5, 19.5, 27.5)
    t.close(slope=.04, eaves=.1, cap=.5)
    return t


def set_back(f, a, b, back, y0, y1):
    """Two glazed storeys behind the cornice"""
    if b - a < 6: return
    at = [a + u for u in spread(0, b - a, round((b - a) / 5.6))]
    dress(f, [(y0, y1, 'wall', None, a, b)], [row(at, y, y + 2.2, 4, 'triple', dress=None) for y in (y0 + 1, y0 + 4.6)], d=-back)
    f.ledge(a, b, crown(y1 - .6, .6, .5, -back), 'trim', d=-back)
    f.box(a, b, y1, y1 + .15, -back - 9, -back, 'roof')


def insurance_house():
    """Kuznetsky Most 21/5, 1907: grey stone, two dark glazed shop storeys and five storeys with bay windows and balconies"""
    t = TownFront(530605, 'Кузнецкий Мост 21/5', read_house(530605), 13.6, 27, dict(wall='#b9b6ac', trim='#c9c6bb', base='#57534f', plinth='#3f3c3a', roof='#6d7477', frame='#4b4640', frameDark='#2f2c2a', yard='#c4beae'), near=.15)
    for k in range(len(t.house['points'])):
        long = edge_width(t, k)
        if long < 9 or not t.house['open'][k]: continue
        f = edge(t, k)
        n = max(round(long / 4.4), 1)
        at = [round(u, 2) for u in spread(0, long, n)]
        rows = [row(at, .2, 3.6, 3.4, 'shopsDark', dress=None), row(at, 4.6, 7.4, 3.4, 'tripleDark', dress=None)]
        rows += [row([u + s * .95 for u in at for s in (-1, 1)], y, y + 2.1, 1.15, 'tee', dress='flat', width=.12) for y in (9.2, 12.7, 16.2, 19.7, 23)]
        dress(f, [(foot - 2, 8, 'base', None, 0, long), (8, 27, 'wall', None, 0, long)], rows, reveal=.3)
        f.box(0, long, 3.68, 4.52, 0, .05, 'plinth'); f.box(0, long, 7.5, 8, 0, .08, 'trim')
        f.ledge(0, long, belt(18.9, .35, .35), 'trim', wrap=.3)
        cornice(f, 0, long, 25.9, 1.1, 1.1, pitch=.8)
        for u in at[1::3]:
            f.box(u - 1.75, u + 1.75, 12.2, 18.9, 0, .9, 'wall')
            for y in (12.9, 16.3): f.add('window', rect=[u - 1.35, u + 1.35, y, y + 2], d=.93, style='triple')
            balcony(f, u, 3.3, 19.4, .9)
    t.close(dict(rows=[1, 5, 9.2, 12.7, 16.2, 19.7, 23], pitch=3.4, w=1.3, h=2), slope=.3, cap=2)
    return t
