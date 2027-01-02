"""Kazan church of the Nativity monastery, 1906: red and white, a square church with five dark domes, a round altar and a long wing with seven arched windows; after photos 59846607 and 70330986, rear and west end guessed"""
import math
from kit import belt, spread
from town_front import TownFront, cornice, dress, foot, read_house, row
from moscow_churches import cross, onion, ring

corner, west, south = (151.69, -354.39), (-.99728, -.07364), (-.07364, .99728)
side, wide, long = 15.1, 14.7, 47.3
belt_low, belt_mid, eaves, attic, altar = 8.3, 11.3, 15.3, 18.2, 13.7
colours = dict(wall='#b8443a', trim='#ece7dd', base='#b8443a', niche='#c2604f', plinth='#8d857b', roof='#5a6163', dome='#2c3a38', frame='#e8e6de', yard='#b8443a', gold=('metal', '#e0b04a'), pipe='#3a3330', chimney='#7c3a2e')
glazed = (1, 3, 5)
great, arched = (4.1, 7.25, 10.5), (16.9, 21.2, 25.6, 30.2, 34.6, 39, 43.4)


def moscow_kazan():
    t = TownFront(49578624, 'Церковь Казанской иконы Божией Матери', read_house(49578624), 12.5, eaves, colours, near=.3)
    street_side(t)
    altar_side(t)
    yard_sides(t)
    t.roof([spot(t, side - .3, 0), spot(t, long, 0), spot(t, long, wide), spot(t, side - .3, wide)], .2, .3, 1.5)
    t.mark.masses[-1]['ring'] = [list(spot(t, *p)) for p in ((0, 0), (long, 0), (long, wide), (0, wide))]
    upper_church(t)
    for k, w in enumerate((18.5, 22.5, 27, 31.5, 36, 40.5, 45)): chimney(t, w, 1.7, 1.5 if k else 2)
    return t


def spot(t, w, s):
    """Local point, metres west and south of the north-east corner"""
    return tuple(corner[i] + west[i] * w + south[i] * s - t.origin[i] for i in (0, 1))


def front(t, left, right):
    return t.add_wall(spot(t, *left), spot(t, *right))


def street_side(t):
    f = t.wall((151.69, -354.39), (104.43, -357.88))
    low = [*great, *arched]
    rows = [row(low, 6.2, 7.5, 1.3, 'pair', width=.18), row(great, 9.3, 12.9, 1.5, 'tee', dress='flat', width=.34), row(arched, 9.5, 12.3, 1.7, 'arched', .85, dress='flat', width=.14)]
    dress(f, [(foot, belt_low, 'base', None, 0, f.width), (belt_low, eaves, 'wall', None, 0, f.width)], rows, reveal=.3)
    f.box(0, f.width, foot, 1, 0, .12, 'plinth')
    f.ledge(0, f.width, belt(belt_low - .2, .3, .22), 'trim', wrap=.2)
    for u in low: panel_row(f, u, 8.7, 9.1)
    for u in arched: arch_label(f, u, 11.45, 1.12)
    brick_piers(f, [2.5, 5.65, 8.9, 12.1], 8.7, belt_mid, .7)
    brick_piers(f, [14.75, *[(a + b) / 2 for a, b in zip(arched, arched[1:])], 46.9], 8.7, belt_mid, 1)
    posts = [.35, 2.5, 5.65, 8.9, 12.1, 14.75, *[(a + b) / 2 + s for a, b in zip(arched, arched[1:]) for s in (-.3, .3)], 46.6]
    for u in posts: melon_post(f, u, 12, 14)
    for a, b in ((0, 3), (11.7, 15.5)): f.ledge(a, b, belt(belt_mid, .7, .2), 'trim', wrap=.15)
    for u in (5.65, 8.9, *[(a + b) / 2 for a, b in zip(arched, arched[1:])], 46.8): f.ledge(max(u - .62, 0), min(u + .62, f.width), belt(belt_mid, .7, .24), 'trim', wrap=.2)
    for u in (1.4, 13.4): f.box(u - .6, u + .6, 12.35, 13.65, 0, .1, 'trim'); f.box(u - .33, u + .33, 12.65, 13.35, .1, .13, 'niche')
    frieze(f, 0, f.width)
    for u in (15.5, 23.4, 32.4, 41.2): f.pipe(u, 1, 14.6, 'pipe', .25)


def frieze(f, a, b):
    """White strings, a row of small panels between them and the main cornice"""
    f.ledge(a, b, belt(13.95, .14, .16), 'trim', wrap=.15)
    count = round((b - a) / .62)
    for k in range(count):
        u = a + (b - a) * (k + .5) / count
        f.box(u - .2, u + .2, 14.2, 14.5, 0, .05, 'niche')
    cornice(f, a, b, 14.65, .65, .55)


def panel_row(f, u, y0, y1):
    for k in range(4): f.box(u - .95 + k * .5, u - .55 + k * .5, y0, y1, 0, .06, 'niche')


def arch_label(f, u, y, radius):
    """Round label of two courses over an arched window"""
    for inner, outer, d, finish in ((radius, radius + .24, .22, 'trim'), (radius + .24, radius + .44, .14, 'wall')):
        turn = [(math.cos(math.pi * k / 14), math.sin(math.pi * k / 14)) for k in range(15)]
        f.add('prism', outline=[*[[u + c * outer, y + s * outer] for c, s in turn], *[[u + c * inner, y + s * inner] for c, s in turn[::-1]]], d=[0, d], finish=finish)


def brick_piers(f, places, y0, y1, width):
    """Red piers of rounded courses with white ones between"""
    count = round((y1 - y0) / .32)
    for u in places:
        for k in range(count):
            y = y0 + (y1 - y0) * k / count
            f.box(max(u - width / 2, 0), min(u + width / 2, f.width), y + .04, y + .28, 0, .16 if k % 2 else .11, 'wall')
            if k % 2 == 0:
                for s in (-1, 1): f.box(max(u + s * (width / 2 - .12) - .1, 0), min(u + s * (width / 2 - .12) + .1, f.width), y + .05, y + .27, .11, .17, 'trim')


def melon_post(f, u, y0, y1):
    """White turned half column with swellings"""
    tall = y1 - y0
    shape = [[.2, 0], [.2, .08], [.12, .12], [.12, .22], [.2, .3], [.2, .38], [.12, .46], [.12, .56], [.2, .64], [.2, .72], [.12, .8], [.14, .9], [.22, .95], [.22, 1]]
    f.add('turned', at=[u, y0, .1], shape=[[r, h * tall] for r, h in shape], sides=10, finish='trim')


def altar_side(t):
    points = [(150.65, -340.36), (153.24, -340.67), (155.51, -341.96), (157.11, -344.01), (157.8, -346.53), (157.48, -349.11), (156.2, -351.37), (154.15, -352.97), (151.63, -353.67)]
    for k, (left, right) in enumerate(zip(points, points[1:])):
        f = t.wall(left, right); w = f.width; m = w / 2
        rows = [row([m], 9.5, 12.7, 1.4, 'arched', .7, dress='flat', width=.14)] if k in glazed else []
        dress(f, [(foot, belt_low, 'base', None, 0, w), (belt_low, altar, 'wall', None, 0, w)], rows, reveal=.3)
        f.box(0, w, foot, 2.6, 0, .1, 'plinth')
        sides = ((0, m - .85), (m + .85, w)) if k in glazed else ((0, w),)
        for a, b in sides: f.ledge(a, b, belt(11.45, .3, .12), 'trim'); f.ledge(a, b, belt(11.95, .16, .16), 'trim')
        if k not in glazed:
            f.box(m - .75, m + .75, 8.9, 11, 0, .05, 'niche')
            for j in range(3): f.box(m - .7 + j * .5, m - .3 + j * .5, 12.4, 12.8, 0, .06, 'niche')
        cornice(f, 0, w, 13.15, .55, .4)
        if k in (1, 5): f.pipe(.1, 2, 13.1, 'pipe', .2)
        f.add('plane', points=[[-.15, altar, .45], [w + .15, altar, .45], [w / 2, 14.9, -6.2]], finish='roof')
    for left, right in (((151.63, -353.67), (151.69, -354.39)), ((150.6, -339.65), (150.65, -340.36))):
        f = t.wall(left, right); f.box(0, f.width, foot, eaves, -.4, 0, 'wall'); cornice(f, 0, f.width, 14.65, .65, .55)
    f = front(t, (0, wide), (0, 0)); f.box(0, f.width, 13, eaves, -.3, 0, 'wall'); cornice(f, 0, f.width, 14.65, .65, .55)
    t.body([(x - t.origin[0], z - t.origin[1]) for x, z in points], altar)


def yard_sides(t):
    """South and west side, not seen in any photo: the same storeys, plainly dressed"""
    f = t.wall((109.06, -342.72), (150.6, -339.65))
    at = spread(0, f.width, 10)
    dress(f, [(foot, belt_low, 'base', None, 0, f.width), (belt_low, eaves, 'wall', None, 0, f.width)], [row(at, 4, 6.4, 1.3, 'two'), row(at, 9.5, 12.3, 1.6, 'arched', .8, width=.16)], reveal=.3)
    f.ledge(0, f.width, belt(belt_low - .2, .3, .22), 'trim'); cornice(f, 0, f.width, 14.65, .65, .55)
    for left, right in (((104.43, -357.88), (103.34, -343.14)), ((103.34, -343.14), (105.04, -343.01)), ((105.04, -343.01), (104.84, -340.28)), ((104.84, -340.28), (108.86, -339.98)), ((108.86, -339.98), (109.06, -342.72))):
        f = t.wall(left, right); w = f.width
        at = spread(0, w, 3) if w > 9 else []
        dress(f, [(foot, belt_low, 'base', None, 0, w), (belt_low, eaves, 'wall', None, 0, w)], [row(at, 4, 6.4, 1.3, 'two'), row(at, 9.5, 12.3, 1.6, 'arched', .8, width=.16)] if at else [], reveal=.3)
        f.ledge(0, w, belt(belt_low - .2, .3, .22), 'trim'); cornice(f, 0, w, 14.65, .65, .55)


def upper_church(t):
    """Attic with three round fields on each side, tent roof, four corner turrets and the middle drum"""
    a, b, c, d = .5, side - .5, .5, wide - .5
    cube = [spot(t, *p) for p in ((a, c), (b, c), (b, d), (a, d))]
    for k, right in enumerate([(b, c), (b, d), (a, d), (a, c)]):
        left = [(a, c), (b, c), (b, d), (a, d)][k]
        f = front(t, left, right); w = f.width
        f.add('wall', outline=f.corners(0, w, eaves - .6, attic), holes=[], reveal=.1, d=0, finish='wall')
        f.add('plane', points=[[0, eaves + .02, 0], [0, eaves + .02, .7], [w, eaves + .02, .7]], finish='roof')
        f.add('plane', points=[[0, eaves + .02, 0], [w, eaves + .02, .7], [w, eaves + .02, 0]], finish='roof')
        for u in (w / 2 - 3.2, w / 2, w / 2 + 3.2): round_field(f, u, 16.55, .72, 1.1)
        for u in (w / 2 - 4.8, w / 2 - 1.6, w / 2 + 1.6, w / 2 + 4.8):
            for j in range(6): f.box(u - .3, u + .3, eaves + .05 + j * .36, eaves + .35 + j * .36, 0, .14, 'wall')
        cornice(f, 0, w, attic - .5, .5, .45)
    kept, t.top = t.top, attic
    t.roof(cube, .8, .5, 4.4)
    t.top = kept
    t.mark.masses[-1]['ring'] = [list(p) for p in cube]
    for p in ((.9, .9), (side - .9, .9), (side - .9, wide - .9), (.9, wide - .9)): turret(t, spot(t, *p), eaves, .68, 1.05, (1.1, 2.9), 2.8, 1.6)
    turret(t, spot(t, side / 2, wide / 2), 22.3, 1.2, 1.62, (1.9, 4.2), 4.3, 2.9)


def round_field(f, u, y, inner, outer):
    turn = [(math.cos(math.tau * k / 24), math.sin(math.tau * k / 24)) for k in range(25)]
    for r0, r1, d in ((outer - .16, outer, .24), (inner, outer - .16, .14)): f.add('prism', outline=[*[[u + p * r1, y + q * r1] for p, q in turn], *[[u + p * r0, y + q * r0] for p, q in turn[::-1]]], d=[0, d], finish='trim')
    f.add('prism', outline=[[u + p * inner, y + q * inner] for p, q in turn[:-1]], d=[0, .04], finish='niche')


def turret(t, at, y, radius, swell, steps, tall, sign):
    """Eight sided drum on small round gables, white fields, an onion dome and a gilded cross; steps: top of the gables and of the drum"""
    low, top = y + steps[0], y + steps[1]
    f = t.add_wall([0, 0], [1, 0])
    f.add('turned', at=[at[0], y - .6, at[1]], shape=[[radius * 1.3, 0], [radius * 1.3, .6 + steps[0] * .5], [radius, .6 + steps[0]]], sides=8, finish='wall')
    f.add('turned', at=[at[0], low - .05, at[1]], shape=[[radius, 0], [radius, top - low], [radius * 1.15, top - low + .05], [radius * 1.15, top - low + .2]], sides=8, finish='wall')
    for share in (.0, .55, .97): f.add('turned', at=[at[0], low + (top - low) * share, at[1]], shape=[[radius * 1.02, 0], [radius * 1.14, .03], [radius * 1.14, .12], [radius * 1.02, .15]], sides=8, finish='trim')
    for k in range(8):
        inside, outside = ring(at, radius * 1.01, 8), ring(at, radius * 1.31, 8)
        g = t.add_wall(inside[(k + 1) % 8], inside[k]); w = g.width
        g.box(w * .22, w * .78, low + .2, top - .1, -.05, .03, 'trim')
        h = t.add_wall(outside[(k + 1) % 8], outside[k]); half = h.width / 2
        turn = [(math.cos(math.pi * j / 8), math.sin(math.pi * j / 8)) for j in range(9)]
        base = y + steps[0] * .45
        h.add('prism', outline=[*[[half + p * half * .95, base + q * half * 1.1] for p, q in turn], *[[half + p * half * .55, base + q * half * .65] for p, q in turn[::-1]]], d=[-.12, .06], finish='trim')
    f.add('turned', at=[at[0], top + .12, at[1]], shape=[[r * swell / .95, h * tall / 2.5] for r, h in onion], sides=24, finish='dome')
    cross(f, at, top + tall + .05, sign)


def chimney(t, w, s, tall):
    a = spot(t, w, s); b = spot(t, w + 1.3, s)
    f = t.add_wall(a, b)
    f.box(0, 1.3, eaves, eaves + tall, -.8, 0, 'chimney'); f.box(-.1, 1.4, eaves + tall, eaves + tall + .12, -.9, .1, 'pipe')
