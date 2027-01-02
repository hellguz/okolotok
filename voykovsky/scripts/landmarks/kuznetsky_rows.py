"""Street rows of Kuznetsky Most and lower Rozhdestvenka: 11, 17, 18, 19 and the pink house 6/9/20 with the arches of the metro, after photos of 2008 to 2026"""
import math
from kit import arch, belt, crown, spread
from town_front import TownFront, balcony, column, cornice, dress, foot, read_house, row, step_out


def kuznetsky_rows():
    return [make().mark for make in (trading_passage, pink_corner, metro_house, lower_rozhdestvenka, rozhdestvenka_5, mint_house, samara_house, golden_house)]


def storeys(f, a, b, top, rows, belts, base=4, base_finish='base', joints=None, pitch=.4, d=0, out=.5, wall='wall'):
    """Plain wall with rows of windows, belts at the given heights and a cornice with small blocks"""
    dress(f, [(foot, base, base_finish, joints, a, b), (base, top, wall, None, a, b)], rows, d=d)
    f.box(a, b, foot, .5, d, d + .07, 'plinth')
    for y in belts: f.ledge(a, b, belt(y, .2, .17, d), 'trim', wrap=.15, d=d)
    cornice(f, a, b, top - .75, .75, out, pitch=pitch, d=d)


def steps(first, pitch, count):
    return [round(first + pitch * k, 2) for k in range(count)]


def trading_passage():
    """Kuznetsky Most 11, trading passage of 1896: low wings with wide shop windows and a three-arched portal under a round gable"""
    colours = dict(wall='#cdc799', olive='#b5ab6a', trim='#e6e3d4', base='#cdc799', plinth='#6f6c66', roof='#7e8688', frame='#5b2f25', yard='#d5d0b8')
    t = TownFront(2669510, 'Кузнецкий Мост 11', read_house(2669510), 8.7, 6.2, colours, near=.2)
    f = t.wall((-52.82, 120.06), (5.36, 105.01))
    m, half = 29.6, 8.8
    passage_wing(f, 0, m - half, [3, 10, 17], [6.45, 13.4, 19.9])
    passage_wing(f, m + half, f.width, [42, 49, 56], [45.5, 52.5, 59.3])
    passage_portal(f, m, half, .6)
    t.close(dict(rows=[1], pitch=4, w=1.4, h=2.4), slope=.3, cap=2.4)
    return t


def passage_wing(f, a, b, wide, doors):
    """Shop windows and narrow doors in turn, over them framed name fields on an olive band"""
    dress(f, [(foot, 3.75, 'wall', None, a, b), (3.75, 6.2, 'olive', None, a, b)], [row(wide, .5, 3.2, 3.5, 'shops', dress='flat', width=.12, sill=False), row(doors, .1, 3.2, 1.05, 'glassDoor', dress='flat', width=.1, sill=False)], reveal=.35)
    f.box(a, b, foot, .4, 0, .07, 'plinth')
    for y in (3.55, 4.75): f.ledge(a, b, belt(y, .16, .14), 'trim')
    for u in wide:
        f.box(u - 1.6, u + 1.6, 3.95, 4.55, 0, .05, 'trim')
        f.box(u - 1.48, u + 1.48, 4.05, 4.45, .05, .06, 'wall')
    for u in sorted([x + s * 2.2 for x in wide for s in (-1, 1)]):
        if not a + .3 < u < b - .3: continue
        f.pilaster(u, .55, .4, 5.2, .12, 'wall')
        f.box(u - .15, u + .15, 1, 3.2, .12, .16, 'trim')
    cornice(f, a, b, 5.45, .75, .5, pitch=.35)


def passage_portal(f, m, half, d):
    """Three arches under concentric mouldings with the name of the house, above them a raised block with the year"""
    a, b, low = m - half, m + half, -3.4
    openings = [(m, 4.4, 6.1), (m - 3.9, 1.7, 5), (m + 3.9, 1.7, 5)]
    rows = [row([u], 0, y, w, 'arched', w / 2, dress=None) for u, w, y in openings] + [row([m - 7], .9, 3.5, 1.2, 'two', width=.14), row([m + 6.9], .1, 3.3, 1.3, 'glassDoor', width=.14, sill=False)]
    dress(f, [(foot, 6.4, 'wall', None, a, b)], rows, d=d, reveal=.5)
    step_out(f, a, b, foot, 6.4, d, 'wall')
    for u, w, y in openings: f.surround([u, w, 0, y, None, w / 2], .4, .16, 'trim', d, foot=False)
    for k in range(9):
        c, s = math.cos(k * math.pi / 8), math.sin(k * math.pi / 8)
        f.add('bar', path=[[m + c * .6, 3.9 + s * .6, d - .42], [m + c * 2.1, 3.9 + s * 2.1, d - .42]], radius=.03, sides=4, finish='frame')
    spots = [a + (b - a) * k / 72 for k in range(73)]
    over = [[u, min(bow_height(u - m, 11.4, low), 99)] for u in spots]
    under = [[u, max([4.9] + [y - w / 2 + math.sqrt((w / 2 + .38) ** 2 - (u - x) ** 2) for x, w, y in openings if abs(u - x) < w / 2 + .38])] for u in spots]
    line = [[u, max(y, 6.5)] for u, y in over]
    f.add('prism', outline=[*under, *reversed(line)], d=[-.3, d + .03], finish='olive')
    f.ledge(a, m - 5, belt(4.75, .2, .17, d), 'trim', d=d); f.ledge(m + 5, b, belt(4.75, .2, .17, d), 'trim', d=d)
    for s in (-1, 1):
        for grow, out, finish in ((0, .08, 'trim'), (.14, .1, 'wall')):
            corners = [(-4.3 + grow * 1.3, 5.72 - grow * .1), (-2.78, 5.0 + grow * 1.6), (-2.05 - grow * .8, 6.3 - grow * .9)]
            f.add('prism', outline=[[m - s * u * -1, y] for u, y in corners][::s], d=[d, d + out], finish=finish)
    edge = [u for u in spots if abs(u - m) < 6.9]
    for r0, r1, out in ((10.25, 10.4, .1), (11.35, 11.6, .22), (11.6, 11.85, .4), (11.85, 12, .55)):
        part = [u for u in edge if r0 < 11 or bow_height(u - m, r0, low) > 6.4] if r0 > 11 else [u for u in spots if abs(u - m) < 5.3]
        f.add('prism', outline=[*[[u, bow_height(u - m, r0, low)] for u in part], *[[u, bow_height(u - m, r1, low)] for u in reversed(part)]], d=[-.6, d + out], finish='trim')
    for left, right in ((a, m - 6), (m + 6, b)): f.ledge(left, right, crown(6.4, .7, .5, d), 'trim', wrap=.2, d=d)
    top = [[u, max(bow_height(u - m, 12, low), 7.1)] for u in spots]
    f.add('prism', outline=[*top, *[[u, y + .05] for u, y in reversed(top)]], d=[-.8, d + .58], finish='roof')
    f.box(a, b, 5, 7.1, -.6, -.5, 'wall')
    block = [[m - 3.8 + 7.6 * k / 16, 10.35 + .55 * (1 - (k / 8 - 1) ** 2)] for k in range(17)]
    f.add('prism', outline=[[m - 3.8, 7.4], [m + 3.8, 7.4], *reversed(block)], d=[-.6, d + .05], finish='wall')
    f.box(m - 2.9, m + 2.9, 8.95, 9.05, d + .05, d + .1, 'trim'); f.box(m - 2.9, m + 2.9, 10.15, 10.25, d + .05, d + .1, 'trim')
    for lift, tall, out in ((0, .18, .15), (.18, .18, .32), (.36, .1, .45)):
        f.add('prism', outline=[*[[m + (u - m) * (1 + out / 4), y + lift] for u, y in block], *[[m + (u - m) * (1 + out / 4), y + lift + tall] for u, y in reversed(block)]], d=[-.8, d + out], finish='trim')
    f.add('letters', text='1896', rect=[m - 1.05, m + 1.05, 9.25, 9.95], d=[d + .05, d + .12], colour='#7c4a30')
    f.add_sign(m, 6.9, [12, 3], d + .05, arc_words('МОСКОВСКИЙ ДОМ ХУДОЖНИКА', 5.0, 10.62, low - 5.4, .46, '#6b4a2c', [12, 3]))


def bow_height(u, radius, low):
    return low + math.sqrt(max(radius ** 2 - u ** 2, 0))


def arc_words(text, reach, radius, low, tall, colour, size):
    """Letters along an arc; reach: half of its chord; low: centre of the circle above the foot of the board"""
    from sign_art import open_font, slanted
    font = open_font('montserrat', 700)
    names, widths = font.getBestCmap(), font.getGlyphSet()
    scale = tall / font['OS/2'].sCapHeight
    long = [widths[names[ord(letter)]].width * scale for letter in text]
    whole = 2 * math.asin(reach / radius) * radius
    gap, at, found = (whole - sum(long)) / (len(text) - 1), -whole / 2, []
    for letter, wide in zip(text, long):
        turn = (at + wide / 2) / radius
        at += wide + gap
        if letter == ' ': continue
        for kind, paint, flat in slanted(letter, -wide * .46, wide * .46, -tall / 2, tall, colour, size, 'montserrat', 700, 0):
            points = [(x * math.cos(turn) + (y + radius) * math.sin(turn), (y + radius) * math.cos(turn) - x * math.sin(turn) + low) for x, y in zip(flat[::2], flat[1::2])]
            found.append([kind, paint, [round(v, 4) for x, y in points for v in (x / size[0] + .5, y / size[1])]])
    return found


pink = dict(shops='#d3a08a', wall='#ecc6ae', trim='#f3eee8', base='#e8bda2', pale='#ecd9d0', plinth='#77716c', roof='#7c8384', frame='#e9e4dc', frameDark='#4f4038', yard='#e2c8b6', pipe='#c9c6c1')


def pink_corner():
    """Kuznetsky Most 20 with the corner of Rozhdestvenka: pink, shops below, two storeys of closely set white windows"""
    t = TownFront(2669503, 'Кузнецкий Мост 20 / Рождественка 6/9/20', read_house(2669503), 10.1, 13.9, pink, near=.1)
    f = t.wall((65.6, 118.79), (66.46, 136.7))
    at = [2.9, 6.5, 8.9, 11.3, 13.7, 16.1]
    rows = close_rows(at[1:]) + [row(at[:1], 5, 7, 2.9, 'triple', dress='flat', width=.18, apron=.4), row(at[:1], 8.5, 10.4, 1.3, 'two', dress='ledge', lift=.05), row(at[:1], 11.4, 12.8, 1.2, 'two')]
    storeys(f, 0, 17.93, 13.9, rows + [row([2.9, 7, 11, 15], .4, 3.3, 2.3, 'shopDark', dress=None)], [4.1, 7.9, 10.95], base=4.1)
    f.pipe(.3, .2, 13.3, 'pipe', .2); f.pipe(4.8, .2, 13.3, 'pipe', .2)
    for left, right in (((65.78, 118.07), (65.6, 118.79)), ((66.73, 117.0), (65.78, 118.07)), ((67.98, 116.66), (66.73, 117.0))):
        g = t.wall(left, right)
        storeys(g, 0, g.width, 13.9, [], [4.1, 7.9, 10.95], base=4.1, out=.3)
    g = t.wall((96.86, 119.26), (67.98, 116.66))
    spots = steps(1.35, 2.18, 13)
    storeys(g, 0, 29, 13.9, climb_rows(spots) + [row(steps(2.6, 4.75, 6), 1, 4.5, 3, 'shop', dress='flat', width=.15)], [5.9, 10.2], base=5.9, base_finish='shops')
    for u in (.3, 7.0, 15.7, 24.4): g.pipe(u, .5, 13.3, 'pipe', .2)
    h = t.wall((135.09, 124.85), (97.14, 117.18))
    garland_part(h, 0, 38.7)
    step = t.wall((97.14, 117.18), (96.86, 119.26))
    storeys(step, 0, step.width, 15, [], [5.8, 10, 10.75], base=5.8, base_finish='shops', wall='pale', pitch=0, out=.8)
    t.close(dict(rows=[1, 5, 8.5], pitch=3, w=1.1, h=1.9), slope=.35, cap=2.5)
    return t


def close_rows(at):
    return [row(at, 5, 7, 1.05, 'two', dress='flat', width=.16, apron=.4), row(at, 8.5, 10.4, 1.05, 'two', dress='ledge', width=.14, lift=.05), row(at, 11.4, 12.8, 1.0, 'two', dress='flat', width=.13)]


def garland_part(f, a, b):
    """The richer pale part at Kuznetsky Most 20: two storeys of closely set windows over brown-pink shops; the street climbs along it"""
    top = 15
    at = steps(1.35, 2.15, 17)
    rows = [row(at, 6.5, 8.5, 1.05, 'tee', dress='ledge', width=.18, lift=.3, apron=.35), row(at, 11.2, 12.65, 1.0, 'two', dress='flat', width=.16)]
    for u in steps(4.5, 4.7, 7): rows.append(row([u], 4.1 - 2.9 * u / b + .5, 4.9, 2.6, 'shops', dress='flat', width=.2, sill=False))
    storeys(f, a, b, top, rows, [5.8, 10, 10.75], base=5.8, base_finish='shops', wall='pale', pitch=0, out=.8)
    for u in (a + .3, 8.9, 19.6, 30.3): f.pilaster(u, .45, 6.1, top - .8, .12, 'trim')
    for u in (8.6, 17.4, 30): f.pipe(u, 2, 14.3, 'pipe', .2)
    for u in at: f.box(u - .2, u + .2, 8.85, 9.5, 0, .14, 'trim')


def climb_rows(at):
    """Kuznetsky Most side of the pink house: shops with a high sign band, then only two storeys"""
    return [row(at, 6.35, 8.25, 1.05, 'tee', dress='ledge', width=.18, lift=.3, apron=.3), row(at, 10.75, 12.3, 1.05, 'two', dress='flat', width=.16)]


def white_rows(at):
    return [row(at, 7, 10, 1.25, 'tee', dress='ledge', width=.22, lift=.3), row(at, 12.95, 14.75, 1.15, 'two', dress='flat', width=.18)]


def metro_house():
    """Rozhdestvenka 6: pink with white frames; a small and a large round arch lead to the metro"""
    ring = [[68.66, 182.72], [66.46, 136.7], [79.61, 138.06], [80.04, 152.84], [90.18, 152.8], [91.16, 181.61]]
    t = TownFront(2669532, 'Рождественка 6, арки метро', dict(points=ring, open=[1, 0, 0, 0, 1, 0]), 10, 16.2, pink)
    t.mark.buildings = [2669532, 2669539, 2669537, 2669546, 2669525, 2669527]
    f = t.wall((66.46, 136.7), (68.66, 182.72))
    long = f.width
    small, large = 37.4, 42.7
    at = steps(1.9, 2.66, 17)
    low = [u for u in at if u < 34]
    arches = [row([small], 0, 4.3, 2.9, 'arched', 1.45, dress=None), row([large], 0, 5.5, 4.9, 'arched', 2.45, dress=None)]
    storeys(f, 0, 35.2, 16.2, white_rows(low) + [row(low[::2], .8, 3.6, 1.9, 'shopDark', dress='flat', width=.16), row(low[1::2], .8, 3.6, 1.2, 'two', dress='flat', width=.16)], [6, 6.5, 11.7], base=6)
    dress(f, [(5.9, 11.1, 'wall', None, 35.2, long), (11.1, 16.2, 'wall', None, 35.2, long)], white_rows([u for u in at if u > 35.2]))
    for y in (6, 6.5, 11.7): f.ledge(35.2, long, belt(y, .2, .17), 'trim')
    cornice(f, 35.2, long, 15.45, .75, .5, pitch=.4)
    # deep passage behind the arches, with a dark stone base
    for (m, w, y) in ((small, 2.9, 4.3), (large, 4.9, 5.5)):
        f.surround([m, w, 0, y, None, w / 2], .55, .14, 'trim', foot=False)
        f.box(m - w / 2 - .5, m - w / 2, foot, 2, -.9, .17, 'plinth'); f.box(m + w / 2, m + w / 2 + .5, foot, 2, -.9, .17, 'plinth')
    f.add('wall', outline=[[35.2, foot], [long, foot], [long, 5.9], [35.2, 5.9]], holes=[arch([m - w / 2, m + w / 2, 0, y], w / 2) for m, w, y in ((small, 2.9, 4.3), (large, 4.9, 5.5))], d=0, reveal=1, finish='base')
    f.box(35.3, long, 0, 5.9, -6.2, -6, 'trim'); f.box(35.3, long, 5.7, 5.9, -6.2, -.9, 'trim'); f.box(35.3, long, -.1, .05, -6.2, .1, 'plinth')
    f.box(35.2, 35.4, 0, 5.9, -6.2, -.9, 'trim'); f.box(long - .2, long, 0, 5.9, -6.2, -.9, 'trim')
    f.box(36, long - .6, .05, 2.6, -6, -5.9, 'plinth')
    for u in (.3, 12.5, 24.4, 35.2): f.pipe(u, .2, 15.5, 'pipe', .2)
    t.close(dict(rows=[1, 5, 9], pitch=3, w=1.1, h=1.9), slope=.4, cap=3)
    return t


def lower_rozhdestvenka():
    """Rozhdestvenka 6 to the south: the same pink row, then a low hall with arched windows between white columns"""
    t = TownFront(2669509, 'Рождественка 6, южная часть', read_house(2669509), 8.5, 16.2, pink)
    f = t.wall((68.66, 182.72), (70.85, 256.15))
    long, cut = f.width, 55.4
    at = steps(1.9, 3.35, 16)
    grilled = [u for u in at if u < 30]
    rows = white_rows(at) + [row(grilled, .6, 3.3, 1.7, 'two', dress=None), row([32, 35.3], .6, 3.3, 1.7, 'two', dress=None), row([42.3, 49.7, 53.3], .5, 3.9, 1.1, 'arched', .55, dress='flat', width=.18), row([38.7, 45.8], .1, 3.3, 1.3, 'door', dress=None)]
    storeys(f, 0, cut, 16.2, rows, [5.6, 6.1, 11.7], base=5.6)
    for m in (14.3,):
        f.add('prism', outline=[[m - 2.2, 10.6], [m + 2.2, 10.6], [m, 11.6]], d=[0, .25], finish='trim')
    for m, w in ((37.7, 4.4), (44.6, 5.4)):
        f.add('prism', outline=[[m - w / 2, 4.1], [m + w / 2, 4.1], *[[m + w / 2 * math.cos(k * math.pi / 8), 4.14 + .7 * math.sin(k * math.pi / 8)] for k in range(9)]], d=[0, 1.1], finish='roof')
    for u in (.3, 15.2, 29.6, 47.6, cut): f.pipe(u, .2, 15.5, 'pipe', .2)
    halls = steps(cut + 3.2, 5.6, 3)
    storeys(f, cut, long, 13.4, [row(halls, .7, 3.4, 3.2, 'shops', dress='flat', width=.2), row(halls, 7.2, 11.6, 2.3, 'arched', 1.15, dress='flat', width=.3, trim='trim')], [5.6, 6.3], base=5.6)
    for u in (cut + .45, cut + 5.6, cut + 6.4, cut + 11.2, cut + 12, long - .45): f.pilaster(u, .5, 6.5, 12.6, .2, 'trim')
    f.box(cut, long, 13.4, 16.2, -.5, -.1, 'wall')
    temple_front(t.wall((70.85, 256.15), (142.3, 266.03)))
    t.close(dict(rows=[1, 5, 9], pitch=3, w=1.1, h=1.9), slope=.4, cap=3)
    return t


def temple_front(f):
    """South end towards Pushechnaya: four Ionic half columns on the ground storey, tall arched window, pediment"""
    wide, m = 14.2, 7.1
    sides = [2.95, 11.25]
    dress(f, [(foot, 6, 'base', .5, 0, wide), (6, 15.9, 'wall', None, 0, wide)], [row([2.95, m, 11.25], .9, 3.6, 1.5, 'two', dress='flat', width=.15), row([m], 7.1, 12, 2.4, 'arched', 1.2, dress='flat', width=.35), row(sides, 7.2, 9.9, 1.3, 'two', dress='ledge', width=.18), row(sides, 11.6, 13, 1.25, 'two', dress='flat', width=.15)])
    f.ledge(0, wide, belt(5.8, .45, .4), 'trim', wrap=.3)
    for u in (.9, 4.9, 9.3, 13.3): column(f, u, 6.3, 14, .42, .2, 'trim')
    f.ledge(0, wide, belt(14, .7, .5), 'trim', wrap=.3)
    cornice(f, 0, wide, 15, .9, .9, pitch=.6)
    f.add('prism', outline=[[.2, 15.9], [wide - .2, 15.9], [m, 18.1]], d=[-6, .2], finish='wall')
    for s in (-1, 1): f.add('prism', outline=[[m + s * (m + .7), 15.85], [m + s * (m + .7), 16.25], [m, 18.75], [m, 18.3]][::s], d=[-6, .9], finish='trim')
    f.add('turned', at=[m, 16.75, .15], shape=[[.5, 0], [.5, .02]], sides=16, finish='trim')
    f.holes([], 'wall', foot, 16.2, wide, f.width, .2, 'trim')


def rozhdestvenka_5():
    """Rozhdestvenka 5/7: pale green, three storeys, wide ground windows behind iron grilles"""
    t = TownFront(2669552, 'Рождественка 5/7', read_house(2669552), 9.7, 12.4, dict(wall='#c5d0bf', trim='#e6e8df', base='#c1ccbb', plinth='#918e87', roof='#788083', frame='#eceae3', yard='#ccd2c4', pipe='#b9bfba'))
    f = t.wall((49.77, 188.71), (48.71, 147.54))
    at = steps(1.2, 2.04, 20)
    low = [u for u in steps(1.9, 2.65, 15) if abs(u - 37) > 1.4]
    storeys(f, 0, 41.18, 12.4, [row(at, 5.6, 7.4, 1, 'two', dress='flat', width=.12), row(at, 8.8, 10.7, 1, 'two', dress='ledge', width=.12, lift=.05), row(low, 1, 3.2, 1.75, 'tee', dress='flat', width=.1), row([37.1], .2, 3.1, 1.2, 'door', dress='flat')], [4.5, 8.1], base=4.5)
    for u in low:
        for k in range(8): f.add('bar', path=[[u - .84 + k * .24, .95, .03], [u - .84 + k * .24, 3.25, .03]], radius=.011, sides=4, finish='iron')
        for y in (1.05, 1.6, 2.15, 2.7, 3.2): f.add('bar', path=[[u - .88, y, .03], [u + .88, y, .03]], radius=.011, sides=4, finish='iron')
    for u in (.3, 15.3, 24.9, 40.9): f.pipe(u, .2, 11.8, 'pipe', .2)
    t.close(dict(rows=[1, 5.6, 8.8], pitch=3, w=1.1, h=1.8), slope=.4, cap=2.6)
    return t


def mint_house():
    """Kuznetsky Most 18: pale mint and white, wide segment windows over the shops, paired small ones above, a green dome over the entrance"""
    t = TownFront(2669556, 'Кузнецкий Мост 18', read_house(2669556), 9, 14, dict(wall='#b7cdb9', trim='#e9ece2', base='#92a998', plinth='#8b8c84', roof='#4f7a61', frame='#54483f', frameDark='#3a312c', yard='#d6dacb'), near=.2)
    f = t.wall((15.56, 123.06), (-22.51, 132.28))
    long = f.width
    at = [2.3, 5.6, 9.5, 12.9, 20.9, 24.7, 29.6, 33.8]
    m, d = 17, .3
    pairs = [u + s * .78 for u in at for s in (-1, 1)]
    rows = [row(at, 6.5, 9.4, 2.1, 'arched', .4, dress='flat', width=.15), row(pairs, 10.6, 12.4, .95, 'two', dress='flat', width=.1), row([3.9, 11.2], .3, 4.9, 5.6, 'shopsDark', dress=None), row([22.9], .3, 4.9, 6.2, 'shopsDark', dress=None), row([32], .5, 4.9, 6.6, 'shopsDark', dress=None)]
    for a, b in ((0, m - 2), (m + 2, long)): storeys(f, a, b, 14, [dict(r, at=[u for u in r['at'] if a < u < b]) for r in rows], [6, 10.1], base=6, joints=.5, pitch=.5, out=.6)
    for u in (.5, 7.5, 27.4, long - 1):
        f.pilaster(u, .75, 6.3, 13.1, .18, 'trim')
        f.box(u - .5, u + .5, 12.2, 13.1, .18, .3, 'trim')
        f.box(u - .25, u + .25, 7.3, 8.9, .18, .24, 'wall')
    for u in (3.95, 11.2, 22.8, 31.7):
        f.box(u - .3, u + .3, 10.6, 12.4, 0, .1, 'trim')
        f.box(u - .38, u + .38, 6.8, 8.9, 0, .08, 'trim')
    storeys(f, m - 2, m + 2, 14, [row([m], .1, 3.4, 1.7, 'door'), row([m], 6.6, 8.8, 1.3, 'two', dress='gable', width=.2, tall=.7), row([m], 10.6, 12.4, 1.2, 'two')], [6, 10.1], base=6, joints=.5, pitch=.5, d=d, out=.6)
    step_out(f, m - 2, m + 2, foot, 14, d, 'wall')
    for u in (7.5, 27.4, 36.9):
        for k in range(10): f.box(u - .7, u + .7, .6 + k * .5, 1.04 + k * .5, 0, .16, 'base')
    f.add_sign(32.2, 5.55, [7.9, .75], .05, [['t', 'КНИЖНАЯ ЛАВКА ПИСАТЕЛЕЙ', .5, .12, .74, '#f1f2ec', 'sans', 'c', .98]])
    balcony(f, m, 2.6, 6.35, .9, d)
    f.add('turned', at=[m, 14, -2], shape=[[2.3, 0], [2.3, .5], [2.15, 1.2], [1.8, 2.1], [1.2, 2.9], [.5, 3.4], [.22, 3.7], [.16, 4.3], [.02, 6]], sides=16, finish='roof')
    f.add('prism', outline=arch([m - .7, m + .7, 14, 15.9], .7), d=[-1, .3], finish='roof')
    f.add('railing', **{'from': [0, 14, .3], 'to': [long, 14, .3]}, height=.45, count=round(long / .35), pattern='curls', finish='iron')
    t.close(dict(rows=[1, 5.4, 9.5], pitch=3.2, w=1.2, h=2), slope=.35, cap=2.4)
    return t


def samara_house():
    """Kuznetsky Most 17: coral with white frames in two storeys, a white portal of three arches under a loggia with a gable, yellow part behind"""
    t = TownFront(15353130, 'Кузнецкий Мост 17', read_house(15353130), 12.8, 9, dict(wall='#dba397', trim='#f1ece4', base='#dba397', plinth='#7b5147', yellow='#e6cf9c', grey='#d8d9cf', roof='#6f7577', frame='#d9d5cb', frameDark='#4b3b33', yard='#e0c08c'), near=.2)
    f = t.wall((100.74, 98.45), (125.95, 102.5))
    at = steps(1.1, 1.78, 14)
    dress(f, [(foot, .9, 'plinth', .3, 0, 25.53), (.9, 9, 'wall', None, 0, 25.53)], [row(at, 6.1, 7.9, .85, 'two', dress='flat', width=.24), row(steps(2, 3.56, 7), 1.5, 4, 2.1, 'shops', dress='flat', width=.24)])
    coral_trim(f, 0, 25.53)
    g = t.wall((125.95, 102.5), (147.12, 107.1))
    white_portal(g, 0, 10.8)
    dress(g, [(foot, 9.6, 'wall', None, 10.8, 21.66)], [row(steps(12, 1.78, 6), 6.9, 8.6, .85, 'two', dress='flat', width=.24), row(steps(12.9, 3.5, 3), 1.9, 4.5, 2.2, 'shops', dress='flat', width=.24)])
    coral_trim(g, 10.8, 21.66, .6)
    h = t.wall((147.12, 107.1), (167.33, 111.92))
    dress(h, [(foot, 10.5, 'wall', None, 0, 12.4)], [row(steps(1.2, 1.85, 6), 7.6, 9.3, .9, 'two', dress='flat', width=.24), row([2.2, 9.9], 2.6, 5.1, 2.2, 'shops', dress='flat', width=.24), row([6], 2.3, 5.3, 2.3, 'gate', dress='flat', width=.3)])
    coral_trim(h, 0, 12.4, 1.4)
    h.add('prism', outline=arch([9, 12.2, 10.4, 12.6], 1.6), d=[-.5, .1], finish='trim')
    yellow_end(h, 12.4, 20.77)
    # yellow part behind with round windows, and the grey storeys over it
    for front, a, b in ((f, 1, 25), (g, 11, 21.66), (h, 0, 12)):
        spots = spread(0, b - a, max(round((b - a) / 4.4), 1))
        dress(front, [(8.8, 13.6, 'yellow', None, a, b)], [row([a + u for u in spots], 10.4, 12.6, 2.4, 'arched', 1.2, dress='flat', width=.25, sill=False)], d=-4)
        front.ledge(a, b, crown(13.3, .5, .4, -4), 'trim', wrap=.3, d=-4)
        front.box(a, b, 8.9, 9.1, -4, 0, 'roof')
        front.add('railing', **{'from': [a, 9.3, -.1], 'to': [b, 9.3, -.1]}, height=.7, count=round((b - a) / .35), pattern='curls', finish='iron')
    t.close(dict(rows=[1, 5], pitch=3.2, w=1.2, h=1.8), slope=.25, eaves=.1, cap=1.5)
    grey_block(t)
    return t


def grey_block(t):
    """Tall plain office storeys in the middle of the block, set back from the street"""
    ring = [[103, 82], [109.5, 31], [119.5, 32.5], [112.5, 60.5], [124, 63], [132.5, 71], [131, 84], [148, 87], [151.5, 79.5], [163, 82], [162, 97], [104.5, 90.5]]
    points = [(x - t.origin[0], z - t.origin[1]) for x, z in ring]
    for i, right in enumerate(points):
        left = points[(i + 1) % len(points)]
        front = t.add_wall(left, right)
        long = math.dist(left, right)
        n = max(round(long / 3.2), 1)
        front.holes([[u, 1.3, y, y + 1.7, 'one', 0] for y in (10.6, 13.9, 17.2) for u in spread(0, long, n)], 'grey', 2, 20.4, 0, long, .18, 'frameDark')
        front.ledge(0, long, crown(20, .5, .4), 'grey', wrap=.4)
    t.roof(points, .3, .2, 1.4)


def coral_trim(f, a, b, up=0):
    for y in (4.75, 5.35): f.ledge(a, b, belt(up + y, .2, .17), 'trim')
    f.box(a, b, up + 4.95, up + 5.35, 0, .05, 'trim')
    for k in range(int((b - a) / 1.78)): f.box(a + .6 + k * 1.78, a + 1.6 + k * 1.78, up + 5.03, up + 5.28, .05, .07, 'wall')
    cornice(f, a, b, up + 8.3, .8, .55, pitch=.35)
    for u in (a + .2, b - .2): f.pipe(u, .2, up + 8.3, 'frameDark', .2)


def white_portal(f, a, b):
    d, m = .35, (a + b) / 2
    low = [m - 3.5, m, m + 3.5]
    pairs = [u + s * .5 for u in low for s in (-1, 1)]
    dress(f, [(5.4, 10.3, 'trim', None, a, b)], [row(pairs, 6.5, 8.4, .62, 'arched', .31, dress=None)], d=d, reveal=.3)
    deep_arches(f, low, a, b, d)
    step_out(f, a, b, foot, 10.3, d, 'trim')
    for u in low:
        for s in (-1, 1): f.box(u + s * 1.08 - .1, u + s * 1.08 + .1, 6.25, 9.3, d - .01, d + .02, 'wall')
    for u in pairs: f.surround([u, .62, 6.5, 8.4, None, .31], .13, .07, 'trim', d, foot=False)
    for y in (5.2, 6.0): f.ledge(a, b, belt(y, .2, .17, d), 'trim', wrap=.15, d=d)
    for u in pairs: f.box(u - .36, u + .36, 5.55, 5.85, d, d + .05, 'wall')
    cornice(f, a, b, 9.4, .9, .6, pitch=.35, d=d)
    f.box(a + .6, b - .6, 10.3, 11.2, -2, d - .1, 'wall')
    f.box(a + .8, b - .8, 11.2, 14, -2, -1.2, 'wall')
    for k in range(6): column(f, a + 1.2 + k * (b - a - 2.4) / 5, 11.2, 13.6, .2, d - .35, 'trim', sides=12)
    cornice(f, a + .5, b - .5, 13.5, .9, .6, pitch=.5, d=d - .1, deep=2)
    f.add('prism', outline=[[m - 3.2, 14.4], [m + 3.2, 14.4], [m + 3.2, 15.2], [m, 17.2], [m - 3.2, 15.2]], d=[-2, d], finish='wall')
    for s in (-1, 1): f.add('prism', outline=[[m + s * 3.5, 15.1], [m + s * 3.5, 15.45], [m, 17.6], [m, 17.25]][::s], d=[-2.2, d + .35], finish='trim')
    f.add('window', rect=[m - .8, m + .8, 14.7, 16.1], arch=.8, d=d + .03, style='arched')
    f.surround([m, 1.6, 14.6, 16.1, None, .8], .3, .12, 'trim', d, foot=False)


def deep_arches(f, low, a, b, d):
    """Wide flat arches of the passage in coral fields between white piers, dark behind iron gates, photos 390980972293700 and 307106684247680"""
    wide, top, rise, deep = 2.3, 4.45, .6, 1.1
    f.holes([[u, wide, 0, top, None, rise] for u in low], 'wall', foot, 5.4, a, b, deep, 'trim', d=d)
    for u in low:
        f.surround([u, wide, 0, top, None, rise], .3, .07, 'trim', d, foot=False)
        line = arch([u - wide / 2, u + wide / 2, 0, top], rise)
        f.add('trim', path=[line[0], *reversed(line[1:])], shape=[[-.03, d - deep], [-.03, d + .03], [.02, d + .03], [.02, d]], isClosed=None, finish='trim')
        f.box(u - wide / 2 - .1, u + wide / 2 + .1, 0, top + .1, d - 3, d - 2.9, 'dark')
        f.box(u - wide / 2 - .1, u + wide / 2 + .1, foot, .04, d - 3, d + .02, 'plinth')
        for s in (-1, 1): f.box(u + s * (wide / 2 + .05) - .05, u + s * (wide / 2 + .05) + .05, 0, top + .1, d - 2.95, d - deep + .02, 'dark')
        f.box(u - wide / 2 - .1, u + wide / 2 + .1, top, top + .1, d - 2.95, d - deep + .02, 'dark')
        f.add('railing', **{'from': [u - wide / 2, .1, d - deep + .1], 'to': [u + wide / 2, .1, d - deep + .1]}, height=3.1, count=15, pattern='bars', finish='iron')
    for u0, u1 in ((a, low[0] - 1.53), (low[0] + 1.53, low[1] - 1.53), (low[1] + 1.53, low[2] - 1.53), (low[2] + 1.53, b)):
        f.box(u0, u1, 1, 5.2, d - .01, d + .12, 'trim')
        f.box(u0 - .05, u1 + .05, foot, 1, d - .01, d + .22, 'plinth')


def yellow_end(f, a, b):
    """Four yellow storeys with heavy joints next to the golden house"""
    at = steps(a + 1.6, 2.6, 3)
    dress(f, [(foot, 7, 'yellow', .5, a, b), (7, 12, 'yellow', None, a, b), (12, 17.5, 'yellow', None, a, b)], [row(at, 2.6, 5.4, 1.7, 'shop', dress=None), row(at, 8, 10.4, 1.2, 'tee', dress='ledge', trim='yellow'), row(at, 12.8, 15, 1.2, 'tee', dress='ledge', trim='yellow')], trim='yellow')
    f.box(a, b, 8.9, 17.5, -9, -.02, 'yellow')
    for y in (6.9, 11.7): f.ledge(a, b, belt(y, .25, .2), 'yellow')
    cornice(f, a, b, 16.6, .9, .7, finish='yellow', pitch=.5)
    f.box(a - .1, b + .1, 17.5, 17.65, -9, .7, 'roof')


def golden_house():
    """Kuznetsky Most 19, trade house of the 1890s: golden stucco with a great arch on columns, then a grey house with a glazed shop storey"""
    gold = dict(wall='#e6d09d', trim='#ecdab0', base='#e2ca96', plinth='#6d665e', grey='#b9b8b0', greyDark='#5b5855', roof='#6d7577', frame='#5a3d2c', frameDark='#3a3633', yard='#d8cba6')
    t = TownFront(530606, 'Кузнецкий Мост 19', read_house(530606), 14.9, 19, gold, near=.2)
    f = t.wall((167.33, 111.92), (185.4, 116.28))
    golden_part(f, 0, f.width, 1.0)
    g = t.wall((185.4, 116.28), (220.02, 126.13))
    golden_part(g, 0, 21.5, -.5, True)
    grey_part(g, 21.5, g.width)
    t.close(dict(rows=[1, 5, 9, 13], pitch=3.2, w=1.2, h=2), slope=.3, cap=2.5)
    return t


def golden_part(f, a, b, up, hasArch=False):
    n = round((b - a) / 4.3)
    at = [a + u for u in spread(0, b - a, n)]
    rows = [row(at, up + .3, up + 4, 3, 'shopDark', dress=None), row(at, up + 5, up + 7.6, 2.6, 'arched', 1.1, dress='key', width=.25, sill=False), row([u + s * .85 for u in at for s in (-1, 1)], up + 9.2, up + 11.8, 1.15, 'tee', dress='ledge', width=.15), row([u + s * .85 for u in at for s in (-1, 1)], up + 13.4, up + 15.7, 1.1, 'tee', dress='flat', width=.15)]
    dress(f, [(foot, up + 8.3, 'base', .5, a, b), (up + 8.3, up + 12.8, 'wall', None, a, b), (up + 12.8, 19, 'wall', None, a, b)], rows)
    f.box(a, b, foot, up + .3, 0, .08, 'plinth')
    f.box(a, b, up + 4.35, up + 4.6, 0, .05, 'trim')
    for v in (8.3, 12.8): f.ledge(a, b, belt(up + v, .3, .28), 'trim', wrap=.2)
    for k in range(n + 1):
        u = min(max(a + (b - a) * k / n, a + .5), b - .5)
        column(f, u, up + 8.6, up + 16.4, .32, .2, 'trim', sides=14)
        f.box(u - .45, u + .45, up + 16.4, up + 17.2, 0, .55, 'trim')
        f.box(u - .45, u + .45, 19, 20.1, -.5, .1, 'trim')
    cornice(f, a, b, 18, 1, .9, pitch=.6)
    f.box(a, b, 19, 19.8, -.5, -.1, 'trim')
    if not hasArch: return
    m = (a + b) / 2
    f.surround([m, 5.4, up + 4.4, up + 12.2, None, 2.7], .8, .5, 'trim', foot=False)
    for s in (-1, 1): column(f, m + s * 3.6, up + 4.5, up + 12.6, .4, .5, 'trim', sides=14)
    f.add('prism', outline=[[m - .7, up + 11.6], [m + .7, up + 11.6], [m + .9, up + 13.4], [m, up + 14], [m - .9, up + 13.4]], d=[0, .8], finish='trim')
    f.add('ball', at=[m, up + 12.7, .8], size=[.5, .6, .2], finish='trim')
    f.add('prism', outline=arch([m - 2.4, m + 2.4, 19, 21.6], 2.4), d=[-.6, .1], finish='trim')


def grey_part(f, a, b):
    """Grey stone with two dark glazed shop storeys and bay windows"""
    at = [a + u for u in spread(0, b - a, 4)]
    dress(f, [(foot, 3.6, 'greyDark', None, a, b), (3.6, 8, 'greyDark', None, a, b), (8, 13.5, 'grey', .7, a, b), (13.5, 19, 'grey', .7, a, b)], [row(at, 0, 3, 2.9, 'shopsDark', dress=None), row(at, 4.2, 7.2, 3, 'triple', dress=None), *[row(at, y, y + 2, 1.6, 'triple', dress='flat', trim='grey') for y in (8.9, 12 - .6, 14.4)]])
    f.box(a, b, 3.1, 4.15, 0, .05, 'plinth')
    for y in (7.7, 16.9): f.ledge(a, b, belt(y, .3, .3), 'grey', wrap=.2)
    for u in (at[0], at[-1]):
        f.box(u - 1.3, u + 1.3, 8.6, 13.4, 0, .8, 'grey')
        for y in (9.2, 11.6): f.add('window', rect=[u - 1, u + 1, y, y + 1.7], d=.83, style='triple')
    cornice(f, a, b, 18, 1, 1, finish='grey', pitch=.8)
