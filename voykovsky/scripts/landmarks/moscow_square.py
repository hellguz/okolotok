"""Houses across Teatralny proezd that close the view down Rozhdestvenka: the cream corner house on its terrace, the low red and the green house, the red house with the clock tower and the gate of Tretyakovsky proezd; after street photos 3033391510240393 and 816137325663659 of summer 2021, outlines and terrace walls from OpenStreetMap. They stand beyond the edge of the place and are seen from 60 to 200 m"""
import math
from kit import belt, spread
from town_front import TownFront, cornice, dress, foot, row

cream = dict(wall='#ece3bd', trim='#f3efdd', base='#ece3bd', yard='#ddd5b6', roof='#8f9598', frame='#ecebe4', frameDark='#4a3a30', stone='#85858a', paving='#a7a39c', grass='#4a5c31', bronze='#3d4a44', pipe='#9b9d9c')
red_brick = ('redBrick', '#b65a4f')


def moscow_square():
    return [make().mark for make in (corner_house, corner_wing, low_red_house, green_house, clock_house, gate)]


def beyond(ident, number, name, points, base, top, colours):
    """House outside the mapped area; number: its number in the map, points run clockwise in the plan"""
    t = TownFront(ident, name, dict(points=points, open=[1] * len(points)), base, top, colours, near=.3)
    t.mark.buildings = [number]
    t.mark.data['beyond'] = True
    return t


def corner_house():
    """Tretyakovsky proezd 1/3: cream, broad arched windows over the shops, two storeys of paired windows; it stands on a terrace with shops in its wall"""
    a, b, c, d, e = (53.12, 465.28), (70.35, 457.48), (72.27, 461.69), (82.15, 457.28), (84.83, 462.81)
    end = (45.97, 468.52)
    t = beyond(9302993, 9302993, 'Третьяковский проезд 1/3', [end, a, b, c, d, e, (81.54, 464.23), (84.19, 468.36), (66.54, 476.95), (63.7, 474), (52.7, 479)], 8.4, 14, cream)
    main, step, side, flank = t.wall(b, end), t.wall(c, b), t.wall(d, c), t.wall(e, d)
    cream_front(main, [3.3, 8.6, 13.4], [3.3, 8.6, 13.4, 18, 22.6], 2.9)
    cream_front(step, [2.3], [2.3], 1.2)
    cream_front(side, [3, 7.9], [3, 7.9], 2.9)
    cream_front(flank, [1.6, 4.5], [1.6, 4.5], 1.2)
    terrace(t)
    t.close(dict(rows=[1, 3.4, 7.2, 10.9], pitch=3.2, w=1.1, h=1.8), slope=.3, eaves=.5, cap=1.5)
    return t


def cream_front(f, wide, at, w):
    """Wall of the corner house; wide: middles of the arched windows, at: middles of the pairs above"""
    long, pairs = f.width, [u + s * .75 for u in at for s in (-1, 1)] if w > 2 else at
    dress(f, [(foot, 2.75, 'wall', None, 0, long), (2.75, 6.5, 'wall', None, 0, long), (6.5, 14, 'wall', None, 0, long)], [row(wide, .15, 2.3, w, 'shopsDark' if w > 2 else 'shopDark', dress=None), row(wide, 3.2, 5.4, w, 'tripleDark' if w > 2 else 'oneDark', min(w / 2 - .02, 1.2), dress='key', width=.28, sill=False), row(pairs, 7.1, 8.95, 1.05, 'one', dress='sill', width=.05), row(pairs, 10.85, 12.7, 1.05, 'one', dress='sill', width=.05)], reveal=.25)
    for y, tall, out in ((2.65, .25, .14), (6.3, .3, .22), (9.55, .2, .14), (10.35, .2, .14)): f.ledge(0, long, belt(y, tall, out), 'trim', wrap=out)
    cornice(f, 0, long, 13.3, .7, .6)
    for u in {.3, long - .3, *((m + n) / 2 for m, n in zip(at, at[1:]))}:
        for y0, y1 in ((2.95, 6.3), (6.65, 9.55), (10.6, 13.3)): f.pilaster(u, .5, y0, y1, .1, 'trim')


def terrace(t):
    """Retaining wall of grey stone with two shop windows and a door, the paved place above it, the grass bank to the east and a statue of a printer on its pedestal"""
    f = t.wall((70.7, 439.3), (46.1, 444.7))
    along = lambda x, z: [round(((x - 70.7) * -24.6 + (z - 439.3) * 5.4) / f.width, 2), round(((x - 70.7) * -5.4 + (z - 439.3) * -24.6) / f.width, 2)]
    f.holes([[6.5, 3.6, -4, -1.5, 'shops', 0], [12, 3.6, -4, -1.5, 'shops', 0], [17.4, 2.8, -4, -1.2, 'shops', 0]], 'stone', -5, 0, 0, f.width, .3, 'stone')
    for m, w in ((6.5, 3.6), (12, 3.6), (17.4, 2.8)): f.box(m - w / 2 - .3, m + w / 2 + .3, -1.4, -1.1, 0, .25, 'trim')
    f.box(0, f.width, 0, .18, -.5, .08, 'stone')
    f.add('railing', **{'from': [0, .18, -.2], 'to': [f.width, .18, -.2]}, height=.85, count=70, pattern='bars', finish='iron')
    f.add('slab', outline=[along(*p) for p in ((70.7, 439.3), (46.1, 444.7), (49.5, 450.9), (37.8, 455.9), (52.7, 479), (84.8, 463), (83.8, 463), (72.2, 444.3))], y=[-.3, 0], finish='paving')
    for p, q in (((46.1, 444.7), (49.5, 450.9)), ((49.5, 450.9), (37.8, 455.9)), ((72.2, 444.3), (70.7, 439.3)), ((83.8, 463.7), (72.2, 444.3))):
        g = t.wall(q, p) if p[0] > 72 else t.wall(p, q)
        g.add('prism', outline=[[0, -5], [g.width, -5], [g.width, 0], [0, 0]], d=[-.4, 0], finish='stone')
    # stairs down to the gate
    for k in range(11): f.add('slab', outline=[along(*p) for p in stair(k)], y=[-5, -.38 * (k + 1)], finish='stone')
    u, d = along(57.5, 446)
    f.box(u - .75, u + .75, 0, 1.7, d - .75, d + .75, 'stone'); f.box(u - .9, u + .9, 1.7, 1.9, d - .9, d + .9, 'stone')
    f.add('turned', at=[u, 1.9, d], shape=[[.55, 0], [.5, .5], [.42, 1.3], [.48, 1.9], [.4, 2.25], [.14, 2.4], [.2, 2.55], [.2, 2.8], [.05, 2.95]], sides=10, finish='bronze')


def stair(k):
    """Tread k of the stairs, counted from the top"""
    (ax, az), (bx, bz) = (49.3, 450.9), (45.9, 444.8)
    near, far = ((ax + (bx - ax) * s / 11, az + (bz - az) * s / 11) for s in (k, k + 1))
    return [near, far, (far[0] - 2.6, far[1] + 1.3), (near[0] - 2.6, near[1] + 1.3)]


def corner_wing():
    """Lower wing of the corner house with a dark metal mansard and white dormers"""
    a, b, c, d = (37.81, 455.76), (46.64, 452.08), (53.12, 465.28), (45.97, 468.52)
    t = beyond('9302993-wing', 9302993, 'Третьяковский проезд 1/3, крыло', [a, b, c, d], 8.4, 7.3, dict(cream, roof='#46544f'))
    east, north = t.wall(c, b), t.wall(b, a)
    for f, wide, w, dormers in ((east, [2.7, 7.4, 12.1], 2.4, [2.7, 6, 8.6, 11, 13.2]), (north, [3.9, 5.7], .9, [3.8, 5.8])):
        long = f.width
        dress(f, [(foot, 2.75, 'wall', None, 0, long), (2.75, 7.3, 'wall', None, 0, long)], [row(wide if w > 2 else [], .15, 2.3, w, 'shopsDark', dress=None), row(wide, 3.3, 5.6, w, 'tripleDark' if w > 2 else 'oneDark', w / 2 - .02, dress='key', width=.25, sill=False)], reveal=.25)
        f.ledge(0, long, belt(2.65, .25, .14), 'trim', wrap=.14)
        cornice(f, 0, long, 6.6, .7, .5)
        for u in (.3, long - .3): f.pilaster(u, .5, 2.95, 6.6, .1, 'trim')
        for u in dormers:
            f.box(u - .7, u + .7, 7.3, 9.3, -2, -.3, 'trim')
            f.add('window', rect=[u - .45, u + .45, 7.6, 8.95], d=-.27, style='one')
            f.add('prism', outline=[[u - .9, 9.3], [u + .9, 9.3], [u, 9.85]], d=[-2.3, -.15], finish='trim')
    t.close(None, slope=1.9, eaves=.1, cap=3.5)
    return t


def low_red_house():
    """Nikolskaya 19-21 с3: low, red, white frames, dark metal roof; behind a bank of grass"""
    t = beyond(9302997, 9302997, 'Никольская 19-21 с3', [(83.83, 463.74), (93.02, 458.14), (98.6, 466.8), (97.9, 468.4), (103.3, 475), (99.06, 479.73), (93.68, 475.35), (92.1, 476.32)], 6.7, 6.8, dict(wall='#b2524f', trim='#f0ece4', base='#b2524f', roof='#55585b', frame='#f1eee8', yard='#a65450', pipe='#4a4b4d', grass='#4a5c31', stone='#85858a'))
    f = t.wall((93.02, 458.14), (83.83, 463.74))
    at = [1.7, 4.7, 6.7, 8.7]
    dress(f, [(foot, 6.8, 'wall', None, 0, f.width)], [row(at, 3.6, 5.3, .95, 'two', dress='flat', width=.16), row(at[1:], .45, 1.85, .95, 'two', dress='flat', width=.16), row(at[:1], .05, 2.3, 1.3, 'door', dress='flat', width=.14, sill=False)])
    f.ledge(0, f.width, belt(2.95, .12, .07), 'pipe')
    cornice(f, 0, f.width, 6.1, .7, .45)
    for u in (.25, f.width - .2): f.pipe(u, .2, 6.2, 'pipe', .25)
    for u in (3.2, 5.2): f.box(u - .45, u + .45, 7, 9.3, -4.6, -3.8, 'wall'); f.box(u - .6, u + .6, 9.3, 9.5, -4.75, -3.65, 'roof')
    t.close(dict(rows=[3.6], pitch=3, w=.95, h=1.7), slope=.5, eaves=.4, cap=3)
    # bank of grass from the pavement up to both houses
    g = t.wall((113, 440.5), (72.6, 445.6))
    # its edges are the kerb and the low wall of the map (OSM 669001187, 669001206); stone beside it
    g.add('plane', points=[[9.4, -2.55, 7.74], [35.74, -2.5, 6.73], [35, .05, 3], [8.07, .05, 1.52]], finish='grass')
    g.add('slab', outline=[[0, 3], [8.07, 1.5], [35, 3], [g.width, 0], [g.width, -18], [26, -19], [0, -10]], y=[-.3, 0], finish='stone')
    for ring in ([[0, 3], [8.07, 1.5], [8.07, -2], [0, -2]], [[35, 3], [g.width, 0], [g.width, -2], [35, -2]]): g.add('slab', outline=ring, y=[-3, -.3], finish='stone')
    g.add('railing', **{'from': [8.07, 0, 1.4], 'to': [35, 0, 2.9]}, height=.9, count=27, pattern='bars', finish='iron')
    return t


def green_house():
    """Nikolskaya 23: three pale green storeys, white frames, small gables over the middle windows, down pipes between three parts"""
    t = beyond(85760, 85760, 'Никольская 23', [(93.02, 458.14), (111.56, 446.83), (132.84, 471.04), (118.62, 489.07), (103.35, 474.99), (97.9, 468.4), (98.6, 466.8)], 6.7, 12.2, dict(wall='#a9c6b0', trim='#eeebdd', base='#a9c6b0', roof='#5f6668', frame='#6b4638', yard='#b5c7b4', pipe='#4d443e', door='#55585c'))
    for f, at in ((t.wall((111.56, 446.83), (93.02, 458.14)), [1.9, 3.9, 5.9, 8.7, 10.7, 12.7, 15.4, 17.5, 19.6]), (t.wall((132.84, 471.04), (111.56, 446.83)), [*spread(1, 31.2, 14)])):
        long = f.width
        doors = [at[5], at[6]]
        dress(f, [(foot, 12.2, 'wall', None, 0, long)], [row([u for u in at if u not in doors], 1, 2.7, 1, 'two', dress='flat', width=.18), row(doors, .1, 2.7, 1.05, 'door', dress='flat', width=.18, sill=False), row(at, 4.6, 6.7, 1.05, 'two', dress='gable', width=.2, tall=.45, lift=.3), row(at, 8.8, 10.5, 1.05, 'two', dress='flat', width=.2)])
        f.box(0, long, foot, .6, 0, .06, 'trim')
        for y in (3.5, 8.05): f.ledge(0, long, belt(y, .35, .15), 'trim', wrap=.15)
        cornice(f, 0, long, 11.4, .8, .6)
        for u in (.3, at[2] + 1.35, at[5] + 1.35, long - .3): f.pipe(u, .2, 11.6, 'pipe', .25)
        f.add('railing', **{'from': [.2, 12.5, -.1], 'to': [long - .2, 12.5, -.1]}, height=.8, count=round(long / .5), pattern='bars', finish='iron')
    t.close(None, slope=.45, eaves=.5, cap=3.2)
    return t


def clock_house():
    """Nikolskaya 19-21/1 с2: tall house of red plaster like a castle, with pointed fields, battlements and a clock tower; the sides turned away are guessed"""
    a, b = (103.35, 474.99), (92.03, 486.21)
    t = beyond(31560527, 31560527, 'Никольская 19-21/1 с2', [b, a, (117.97, 488.58), (108.85, 500.7)], 8.4, 23, dict(wall='#b9807a', trim='#c08a83', base='#b9807a', roof='#5c5f61', frame='#eceae6', frameDark='#3c2f2c', yard='#b17a74', dark='#2a2423'))
    front, east = t.wall(a, b), t.wall((117.97, 488.58), a)
    fields, slim = [9.1, 11.5, 14], [4.1, 5.9]
    dress(front, [(foot, 23, 'wall', None, 0, front.width)], [row(slim, 18.9, 20.9, .8, 'archedDark', .4, dress=None), row([5.9], 11.8, 15.5, 1, 'twoDark', dress=None), *[row([11.5], y, y + 2.1, 1.5, 'two', .2, dress=None) for y in (15.1, 10.9, 7)], row([11.1, 11.9], 19, 21, .6, 'one', .3, dress=None)], reveal=.25)
    dress(east, [(foot, 23, 'wall', None, 0, east.width)], [row(spread(2, 19.5, 5), y, y + 2.1, 1.1, 'two', .2, dress=None) for y in (7, 11, 15, 19)], reveal=.25)
    for m in fields: front.add('trim', path=pointed(m, 1, 18.9, 22), shape=[[0, 0], [0, .14], [.18, .14], [.18, 0]], finish='trim')
    for m in slim: front.add('trim', path=pointed(m, .55, 19.9, 21.9), shape=[[0, 0], [0, .14], [.16, .14], [.16, 0]], finish='trim')
    for f in (front, east):
        for y, tall, out in ((9.9, .3, .15), (17.8, .55, .35), (22.5, .5, .35)):
            f.ledge(0, f.width, belt(y, tall, out), 'trim', wrap=out)
            for u in spread(0, f.width, round(f.width / .6)): f.box(u - .12, u + .12, y - .35, y, 0, .14, 'trim')
        f.box(0, f.width, 23, 23.7, -.3, .1, 'wall')
        for u in spread(0, f.width, round(f.width / 1.1)): f.box(u - .32, u + .32, 23.7, 24.3, -.3, .1, 'wall')
    for u in (7.5, front.width - .3): turret(front, u, .75, 20.5, 26)
    # clock tower at the corner
    front.box(.1, 3.1, 23, 27.8, -3, .1, 'wall'); front.box(-.15, 3.35, 27.8, 31.2, -3.25, .35, 'wall'); front.box(-.3, 3.5, 31.2, 31.6, -3.4, .5, 'trim')
    for u in (0, .85, 1.7, 2.55): front.box(u, u + .6, 31.6, 32.2, -3.3, .4, 'wall')
    for u in (.8, 1.6, 2.4): front.box(u - .18, u + .18, 24, 27, .09, .12, 'dark')
    front.add('prism', outline=[[1.6 + math.cos(k * math.pi / 10) * .75, 29.5 + math.sin(k * math.pi / 10) * .75] for k in range(20)], d=[.34, .38], finish='dark')
    t.close(dict(rows=[7, 11, 15, 19], pitch=3.6, w=1.1, h=2), slope=.15, eaves=0, cap=.8)
    return t


def pointed(m, half, foot_y, top):
    """Line of a pointed arch from the left foot over the tip to the right foot"""
    spring = top - half * 1.5
    left = [[m - half * math.cos(k / 5 * math.pi / 2) ** 1.3, spring + half * 1.5 * math.sin(k / 5 * math.pi / 2)] for k in range(6)]
    return [[m - half, foot_y], *left, *[[2 * m - u, y] for u, y in left[-2::-1]], [m + half, foot_y]]


def turret(f, u, radius, y0, y1, finish='wall'):
    """Eight-sided corner turret on a stepped foot"""
    f.add('turned', at=[u, y0, 0], shape=[[.1, 0], [radius * .7, .6], [radius, 1.3], [radius, y1 - y0 - 1], [radius * 1.25, y1 - y0 - .8], [radius * 1.25, y1 - y0], [.05, y1 - y0 + .15]], sides=8, finish=finish)


def gate():
    """Gate of Tretyakovsky proezd: pale stone in the old Russian manner, a deep archway, battlements, a steep green roof with a lantern and spire; the side wings with arched shop windows; heights from one slanted photo, about 1 m sure"""
    a, b, c, d, e, g = (32.35, 451.78), (19.67, 458.45), (19.48, 458.08), (10.67, 462.75), (10.85, 463.09), (-2.99, 470.38)
    t = beyond(3146439, 3146439, 'Третьяковские ворота', [g, e, d, c, b, a, (35.92, 456.6), (37.81, 455.76), (34.2, 471.5), (21.7, 478.5), (34.4, 489.3), (24.71, 500.9)], 5.2, 9.8, dict(wall='#d3cbb8', trim='#ddd6c5', base='#cbc2ae', blush='#cdb8a6', roof='#5b6063', frame='#e4dfd2', frameDark='#3c342e', yard='#d5cdbb', green='#2f7d62', slate='#4d5357', awning='#27345c', shade='#a7a5a1'))
    left, middle, right = t.wall(a, b), t.wall(c, d), t.wall(e, g)
    for f, at in ((left, spread(1.8, 13.6, 4)), (right, spread(.6, 15, 5))):
        long = f.width
        dress(f, [(foot, 4.6, 'wall', None, 0, long), (4.6, 9.8, 'wall', None, 0, long)], [row(at, .3, 3.7, 1.9, 'shopDark', .93, dress='flat', width=.25, sill=False), row(at, 5.5, 7.6, 1.05, 'two', dress='gable', width=.2, tall=.7)], reveal=.35)
        for u in at:
            f.add('prism', outline=[[u + math.cos(k * math.pi / 8) * .95, 2.75 + math.sin(k * math.pi / 8) * .95] for k in range(9)], d=[-.1, .25], finish='awning')
            f.box(u - .6, u + .6, 7.1, 7.6, 0, .3, 'awning')
        for u in {.25, long - .25, *((m + n) / 2 for m, n in zip(at, at[1:]))}: f.pilaster(u, .4, 4.9, 9, .18, 'trim')
        f.ledge(0, long, belt(4.5, .35, .25), 'trim', wrap=.25)
        cornice(f, 0, long, 9, .8, .5)
        battlements(f, 0, long, 9.8, 1.3, -.1)
    turret(left, .5, .7, 9, 13.2); spire(left, .5, 13.3, .75, 2.6)
    # middle part with the archway
    w, m = middle.width, middle.width / 2
    half, crown_y = 3.1, 8.9
    opening = [[m - half, 0], [m + half, 0], *[[m + math.cos(k * math.pi / 12) * half, crown_y - half + math.sin(k * math.pi / 12) * half] for k in range(13)]]
    middle.add('wall', outline=[[0, foot], [w, foot], [w, 14], [0, 14]], holes=[opening], reveal=3, d=.1, finish='blush')
    for u0, u1 in ((0, 1.1), (w - 1.1, w)): middle.box(u0, u1, 0, 4.7, .1, .3, 'trim')
    middle.box(m - half, m + half, 0, crown_y, -3.2, -3, 'shade')
    middle.add('prism', outline=[[m - 1.9, 0], [m + 1.9, 0], *[[m + math.cos(k * math.pi / 8) * 1.9, 3.6 + math.sin(k * math.pi / 8) * 1.9] for k in range(9)]], d=[-3, -2.95], finish='dark')
    middle.surround([m, half * 2, 4.8, crown_y, None, half], .75, .25, 'trim', .1, foot=False)
    middle.add('prism', outline=[[m - .8, crown_y + .5], [m + .8, crown_y + .5], [m + .35, crown_y + 1.4], [m, crown_y + 2.3], [m - .35, crown_y + 1.4]], d=[.1, .3], finish='trim')
    for u in (.7, w - .7): middle.box(u - .2, u + .2, 9, 10.8, .1, .2, 'trim')
    for s, u in ((0, 0), (1, w)): middle.box(u - .02, u + .02, 9.8, 14, -7, .1, 'wall')
    for u in spread(0, w, 13): middle.box(u - .14, u + .14, 12.4, 13.5, .1, .5, 'trim')
    middle.box(-.4, w + .4, 13.5, 14.2, -7.4, .6, 'trim')
    battlements(middle, .6, w - .6, 14.2, 1.5, .3)
    for s in (-.2, w - .1): middle.add('prism', outline=[[s, 14.2], [s + .3, 14.2], [s + .3, 15.5], [s, 15.5]], d=[-7.2, .4], finish='wall')
    for u in (.3, w - .3): turret(middle, u, .8, 13.2, 17.3); spire(middle, u, 17.4, .85, 2.7)
    low, high = (m - 4, m + 4, -7, -.5), (m - 1.3, m + 1.3, -4.9, -2.5)
    corners_low, corners_high = ([(k[0], k[3]), (k[1], k[3]), (k[1], k[2]), (k[0], k[2])] for k in (low, high))
    for k in range(4):
        p, q, r, s = corners_low[k], corners_low[(k + 1) % 4], corners_high[(k + 1) % 4], corners_high[k]
        middle.add('plane', points=[[p[0], 14.2, p[1]], [q[0], 14.2, q[1]], [r[0], 20, r[1]], [s[0], 20, s[1]]], finish='green')
    middle.box(m - .9, m + .9, 15.6, 18, -2.6, -.9, 'trim'); middle.add('prism', outline=[[m - 1.1, 18], [m + 1.1, 18], [m, 19]], d=[-3, -.8], finish='trim')
    middle.add('window', rect=[m - .5, m + .5, 15.9, 17.5], d=-.87, style='two')
    middle.add('turned', at=[m, 19.8, -3.7], shape=[[1.35, 0], [1.35, 2.9], [1.65, 3.1], [1.6, 3.3], [1.05, 4.2], [1, 4.9], [.1, 8], [.05, 8.1], [.04, 10]], sides=8, finish='slate')
    middle.add('turned', at=[m, 19.9, -3.7], shape=[[1.42, 0], [1.42, 2.7], [1.7, 3], [1.7, 3.1]], sides=8, finish='trim')
    t.body([[p[0] - t.origin[0], p[1] - t.origin[1]] for p in (d, c, (22.8, 464.7), (14, 469.3))], 15.5)
    t.close(dict(rows=[1, 5.5], pitch=3.4, w=1.1, h=1.9), slope=.3, eaves=.1, cap=1.6)
    return t


def battlements(f, a, b, y, tall, d):
    """Parapet with a row of square teeth"""
    f.box(a, b, y, y + tall * .55, d - .3, d, 'wall')
    for u in spread(a, b, round((b - a) / .9)): f.box(u - .28, u + .28, y + tall * .55, y + tall, d - .3, d, 'trim')


def spire(f, u, y, radius, tall):
    f.add('turned', at=[u, y, 0], shape=[[radius * 1.2, 0], [radius * .6, tall * .3], [.06, tall * .85], [.03, tall * 1.25]], sides=8, finish='slate')
