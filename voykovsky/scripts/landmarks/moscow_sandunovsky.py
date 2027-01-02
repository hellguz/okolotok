"""North side of Sandunovsky Lane, seen from Rozhdestvenka: the plain ochre corner house, the house with the gateway beside it and the long beige house with white frames, the grey house with the covered bridge and the red brick house with the iron gate; after street photos of 2017 and 2021, heights from photos laid flat on the walls of the map"""
import math
from kit import belt, spread
from town_front import TownFront, cornice, dress, foot, lantern, read_house, row

lane = dict(trim='#efece5', frame='#f1eee8', plinth='#8a8782', roof='#565c5f', pipe='#a5a8a8', stone='#8f8c88')


def moscow_sandunovsky():
    return [make().mark for make in (corner_house, gateway_house, long_house, grey_house, red_house)]


def corner_house():
    """Sandunovsky 5/13: three plain storeys in ochre, white windows with lattices below, thin white cornice; the side to Rozhdestvenka is guessed"""
    t = TownFront(6812721, 'Сандуновский переулок 5/13', read_house(6812721), 13.6, 11.3, dict(lane, wall='#deb96f', base='#deb96f', yard='#d8b574'), near=.2)
    south, east = t.wall((28.11, -82.39), (49.16, -82.4)), t.wall((49.16, -82.4), (49.16, -94.89))
    for f, at in ((south, [8.25, 10.45, 12.65, 14.85, 17.05, 19.25]), (east, [1.5, 3.8, 6.1, 8.4, 10.7])):
        w = f.width
        low = [u for u in at if f is south or u != 6.1]
        rows = [row(at, 4.2, 6.1, .98, 'tee', dress='sill', width=.05), row(at, 7.8, 9.6, .98, 'tee', dress='sill', width=.05), row(low, .95, 2.6, .98, 'tee', dress='sill', width=.05)]
        if f is east: rows.append(row([6.1], .1, 2.6, 1.2, 'door', dress=None))
        dress(f, [(foot, 11.3, 'wall', None, 0, w)], rows, reveal=.16)
        for u in low: lattice(f, u, .95, 2.6, .98)
        for a, b in ((0, w),) if f is south else ((0, 5.4), (6.8, w)):
            f.box(a, b, foot, .5, 0, .07, 'stone')
        f.ledge(0, w, belt(.5, .07, .1), 'stone')
        cornice(f, 0, w, 10.75, .55, .5, pitch=.34, deep=.5)
        f.add('railing', **{'from': [.1, 11.4, .1], 'to': [w - .1, 11.4, .1]}, height=.55, count=round(w / 1.6), pattern='rail', finish='roof')
    t.mark.data['patterns']['rail'] = [dict(path=[[0, 0], [0, 1]], radius=.016), dict(path=[[0, 1], [1, 1]], radius=.016), dict(path=[[0, .5], [1, .5]], radius=.012)]
    for u in (6.05, 13.75, 20.8): south.pipe(u, .2, 10.8, 'pipe', .18)
    east.pipe(12.2, .2, 10.8, 'pipe', .18)
    east.box(5.2, 7, 2.95, 3.03, 0, 1.1, 'roof')
    for u in (5.3, 6.9): east.add('bar', path=[[u, 3.7, 0], [u, 3.03, 1]], radius=.018, sides=5, finish='iron')
    t.close(dict(rows=[1, 4.2, 7.8], pitch=3, w=1, h=1.8), slope=.35, cap=2.4)
    return t


def lattice(f, u, y0, y1, w, finish='frame'):
    """Window grille of slanted bars"""
    a, b, tall = u - w / 2, u + w / 2, y1 - y0
    for k in range(-3, 4):
        for s in (-1, 1):
            path = [(a + w * (v - .5 if s > 0 else 1.5 - v) + k * w / 2.5, y0 + tall * v) for v in (0, 1)]
            line = clip(path, a, b)
            if line: f.add('bar', path=[[x, y, -.03] for x, y in line], radius=.009, sides=4, finish=finish)
    for y in (y0 + .03, y1 - .03): f.add('bar', path=[[a, y, -.03], [b, y, -.03]], radius=.012, sides=4, finish=finish)


def clip(path, a, b):
    """Part of a slanted line between two uprights"""
    (x0, y0), (x1, y1) = path
    if x0 == x1: return path if a <= x0 <= b else None
    cuts = sorted(((x - x0) / (x1 - x0)) for x in (a, b))
    low, high = max(cuts[0], 0), min(cuts[1], 1)
    if high - low < .05: return None
    return [(x0 + (x1 - x0) * v, y0 + (y1 - y0) * v) for v in (low, high)]


def gateway_house():
    """House beside the corner house: four ochre storeys, white ledges, a wide middle window with a round gable and a gateway"""
    t = TownFront(6812720, 'Сандуновский переулок, дом с воротами', read_house(6812720), 12.5, 17.2, dict(lane, wall='#d9b385', base='#d9b385', yard='#d2b088', door='#3b3230', leaf='#4c3226'), near=.2)
    f = t.wall((13.43, -81.22), (28.11, -81.22)); w = f.width
    m, sides = 7.3, [1.6, 4.25, 10.5, 13.1]
    rows = [row([1.6, 4.25], 1.3, 3.1, 1, 'two', dress='flat', width=.1), row([m], .1, 3.3, 1.5, 'door', dress='flat', width=.35, sill=False), row([11.1], 0, 4.6, 2.7, None, 1.35, dress=None), row([9.05], .5, 2.6, .72, 'door', dress=None)]
    rows += [row(sides, 6.5, 8.75, 1.1, 'tee', dress='ledge', width=.14), row([m], 6.5, 8.75, 1.75, 'triple', dress='round', width=.2), row(sides, 10.5, 12.5, 1.1, 'tee', dress='ledge', width=.12), row([m], 10.5, 12.5, 1.75, 'triple', dress='ledge', width=.14), row(sides, 13.75, 15.25, 1.1, 'tee', dress='flat', width=.1), row([m], 13.75, 15.25, 1.75, 'triple', dress='flat', width=.1)]
    dress(f, [(foot, 5.7, 'base', None, 0, w), (5.7, 17.2, 'wall', None, 0, w)], rows)
    f.box(0, m - 1.1, foot, .7, 0, .08, 'stone')
    for a, b in ((m + 1.1, 8.6), (9.5, 9.75), (12.45, w)): f.box(a, b, foot, 1.6, 0, .1, 'stone')
    for k in range(2): f.box(8.6, 9.5, .25 * k, .25 * k + .25, 0, .6 - .3 * k, 'stone')
    f.ledge(8.5, 9.6, belt(2.95, .1, .22), 'trim'); lantern(f, 9.05, 3.5, 0, .4)
    for u in (9.75, 12.43):
        f.box(u, u + .02, foot, 1.6, -1, 0, 'stone'); f.box(u, u + .02, 1.6, 3.3, -1, 0, 'wall')
    f.box(9.75, 12.45, foot, 4.6, -1.05, -.9, 'leaf')
    for k in range(1, 6): f.box(9.75 + k * .45 - .015, 9.75 + k * .45 + .015, 0, 4.4, -.9, -.88, 'dark')
    for y in (.5, 2.3, 3.2): f.box(9.8, 12.4, y, y + .14, -.9, -.84, 'leaf')
    strips = [.35, 2.92, 5.75, 8.85, 11.8, w - .35]
    for u in strips: f.pilaster(u, .5, 6.1, 16.3, .1, 'wall')
    for y, tall, out in ((5.6, .36, .16), (9.75, .2, .12), (13.1, .2, .12)):
        f.ledge(0, w, belt(y, tall, out), 'trim', wrap=.2)
        for u in strips: f.box(u - .3, u + .3, y, y + tall, 0, out + .06, 'trim')
    for u in (*sides, m):
        for s in (-.45, .45): f.box(u + s - .07, u + s + .07, 6, 6.38, 0, .14, 'trim')
    cornice(f, 0, w, 16.4, .8, .75, pitch=.6)
    for u in (.1, w - .25): f.pipe(u, .2, 16.4, 'pipe', .18)
    side = t.wall((28.11, -81.22), (28.11, -82.39))
    dress(side, [(foot, 17.2, 'wall', None, 0, side.width)], [])
    cornice(side, 0, side.width, 16.4, .8, .75)
    t.close(dict(rows=[1.2, 6.5, 10.5, 13.7], pitch=3, w=1.1, h=1.8), slope=.35, cap=2.4)
    return t


def long_house():
    """Sandunovsky 3: long beige house of four storeys with white pilasters, frames and belts, the lane falls along it; the order of the narrow white bays in its west half is guessed"""
    t = TownFront(52877767, 'Сандуновский переулок 3', read_house(52877767), 12, 15, dict(lane, wall='#cbb493', base='#cbb493', yard='#cdb99c', plinth='#77736e', panel='#d8c5a8'), near=.2)
    f = t.wall((-41.84, -80.63), (11.96, -81.09)); w = f.width
    narrow = [w - 9.6, w - 25.8, w - 42]
    plain = []
    edges = [0, *[v for u in narrow[::-1] for v in (u - 1.5, u + 1.5)], w]
    for a, b in zip(edges[::2], edges[1::2]): plain += spread(a + .25, b - .25, round((b - a - .5) / 2.45))
    every = sorted(plain + narrow)
    low = [row(every, 1.6, 3.25, 1.15, 'two', dress='flat', width=.14)]
    high = [row(every, 5, 7.55, 1.2, 'two', dress='flat', width=.13, apron=.55), row(every, 8.75, 10.8, 1.2, 'two', dress='ledge', width=.26, apron=.3), row(every, 12.25, 13.85, 1.15, 'two', dress='flat', width=.15)]
    for a, b in zip(edges[::2], edges[1::2]): dress(f, [(foot - 1, 3.8, 'base', .55, a, b), (3.8, 15, 'wall', None, a, b)], [dict(r, at=[u for u in r['at'] if a < u < b]) for r in low + high])
    for u in narrow:
        dress(f, [(foot - 1, 3.8, 'trim', .55, u - 1.5, u + 1.5), (3.8, 15, 'trim', .55, u - 1.5, u + 1.5)], [dict(r, at=[u]) for r in low + high], d=.15)
        step = .15
        for s in (-1.5, 1.48): f.box(u + s, u + s + .02, foot - 1, 15, 0, step, 'trim')
        for s in (-1.68, 1.68): f.pipe(u + s, -1.5, 14.3, 'pipe', .2)
    for u in every: bars(f, u, 1.6, 3.25, 1.15, .15 if u in narrow else 0)
    for a, b in zip(edges[::2], edges[1::2]):
        inside = [u for u in plain if a < u < b]
        posts = [a + .28, *[(p + q) / 2 for p, q in zip(inside, inside[1:])], b - .28]
        for u in posts: f.pilaster(u, .42, 4.35, 7.9, .12, 'trim')
        for k in range(round((b - a) / .6)):
            u = a + .3 + k * .6
            if u < b - .1: f.box(u - .07, u + .07, 3.55, 3.75, 0, .2, 'trim')
        for u in inside:
            f.box(u - .6, u + .6, 7.1, 7.5, -.08, .05, 'panel')
            f.box(u - .35, u + .35, 11, 11.3, 0, .12, 'trim')
    f.box(0, w, foot - 1, -.2, 0, .1, 'plinth')
    for y, tall, out in ((3.75, .5, .28), (7.95, .32, .25), (11.5, .4, .25)): f.ledge(0, w, belt(y, tall, out), 'trim', wrap=.2)
    cornice(f, 0, w, 14.35, .65, .6, pitch=.8)
    for u in (.25, w - .25): f.pipe(u, -1, 14.3, 'pipe', .2)
    t.close(dict(rows=[1.6, 5, 8.7, 12.2], pitch=2.8, w=1.15, h=1.9), slope=.33, cap=2.6)
    return t


def grey_house():
    """Neglinnaya 14 building 5: grey plain house with many rain pipes and air conditioners, dark stone shop storey and the covered bridge to the workshops; the order of its windows is guessed"""
    t = TownFront(52877769, 'Неглинная 14, строение 5', read_house(52877769), 8.9, 15.4, dict(lane, wall='#a9aaa6', base='#a9aaa6', trim='#c9c9c4', yard='#a3a39d', stone='#55565a', plinth='#55565a', frame='#dcdcd8', sheet=('metal', '#c3c6c6'), under='#74777a', glassy=('glass', '#b9c9d2'), door='#2c2d30'), near=.2)
    f = t.wall((-56.12, -80.51), (-41.84, -80.63)); w = f.width
    at = spread(.5, w - .3, 6)
    rows = [row(at[:2] + at[3:4], .7, 3.5, 1.9, 'shopsDark', dress=None), row([at[2], at[5]], .9, 3.4, 1.2, 'two', dress=None), row([at[4]], .6, 3.3, 1.2, 'door', dress=None)]
    rows += [row(at, y, y + tall, 1.2, 'two', dress='flat', width=.12) for y, tall in ((5, 2.1), (8.4, 2.1), (11.9, 1.9))]
    dress(f, [(foot, 4, 'stone', None, 0, w), (4, 15.4, 'wall', None, 0, w)], rows)
    f.ledge(0, w, belt(3.95, .3, .2), 'trim'); f.ledge(0, w, belt(11.1, .22, .14), 'trim')
    cornice(f, 0, w, 14.8, .6, .5, pitch=.8)
    for a, b in zip(at, at[1:]): f.pipe((a + b) / 2, .4, 14.7, 'pipe', .18)
    for u, y in ((at[1] + .9, 5.2), (at[2] - .9, 8.3), (at[3] + .85, 5.5), (at[4] + .85, 8.6)):
        f.box(u - .4, u + .4, y, y + .6, .06, .42, 'frame'); f.box(u - .27, u + .27, y + .07, y + .53, .42, .43, 'under')
    f.box(at[4] - .9, at[4] + .9, 3.5, 3.58, 0, 1.1, 'iron')
    f.box(at[4] - 1.24, at[4] - 1.16, 3.75, 4.45, .35, 1.05, 'frame')
    bridge(f, 2.8, 5.8, 12.1)
    t.close(dict(rows=[1.3, 5, 8.4, 11.9], pitch=3, w=1.1, h=1.8), slope=.3, cap=2.2)
    return t


def bridge(f, a, b, long, y0=9, tall=4.5):
    """Closed grey passage over the lane to the institute's workshops, after photos of 2017: one band of clear windows in white frames between rows of sheet panels, a dark underside and a rail on the roof"""
    low, high, top, n = y0 + 1.5, y0 + 2.85, y0 + tall, 13
    step = long / n
    f.box(a + .05, b - .05, y0 + .06, low, 0, long, 'sheet'); f.box(a + .05, b - .05, high, top, 0, long, 'sheet')
    f.box(a + .1, b - .1, y0, y0 + .06, 0, long, 'under')
    f.box(a + .12, a + .15, low, high, 0, long, 'glassy'); f.box(b - .15, b - .12, low, high, 0, long, 'glassy')
    for u, out in ((a, -1), (b, 1)):
        side = sorted((u, u - out * .18))
        for k in range(n + 1): f.box(*side, low, high, max(k * step - .09, 0), min(k * step + .09, long), 'frame')
        for y in (low, high - .1): f.box(*side, y, y + .1, 0, long, 'frame')
        edge = sorted((u + out * .1, u - out * .05))
        for y in (low - .14, top - .06): f.box(*edge, y, y + .1, 0, long, 'pipe')
        seam = sorted((u - out * .05, u - out * .035))
        for k in range(1, n): f.box(*seam, y0 + .1, low - .14, k * step - .012, k * step + .012, 'under'); f.box(*seam, high, top - .06, k * step - .012, k * step + .012, 'under')
        f.box(*seam, (high + top) / 2 - .012, (high + top) / 2 + .012, 0, long, 'under')
        rail = u - out * .25
        f.add('bar', path=[[rail, top + .75, 0], [rail, top + .75, long]], radius=.018, sides=5, finish='iron')
        for k in range(0, n + 1, 2): f.add('bar', path=[[rail, top, min(k * step, long)], [rail, top + .75, min(k * step, long)]], radius=.015, sides=4, finish='iron')


brick_lane = dict(brick=('brick', '#8a4638'), low='#7f4b3c', white='#e9e6de', tin='#5d7d68')


def red_house():
    """Neglinnaya 14 building 6: red brick with white painted frames, arched windows over a brown base, a gateway with an iron lattice gate, lanterns and a hanging board on a scroll arm; the two upper storeys are seen only from below"""
    t = TownFront(52877763, 'Неглинная 14, строение 6', read_house(52877763), 7.4, 12.6, dict(lane, **brick_lane, wall=('brick', '#8a4638'), base=('brick', '#8a4638'), yard=('brick', '#8a4638'), trim='#e9e6de', frame='#dfdcd3', frameDark='#3d4a42', gold='#d9a441'), near=.2)
    f = t.wall((-67.5, -80.41), (-56.12, -80.51)); w = f.width
    gate, wide, head = 2.6, 3.1, 4.7
    high = [1, 2.6, 4.2, 7, 9.35, 10.65]
    rows = [row([gate], foot, head, wide, None, wide / 2, dress=None)]
    rows += [row([6.5, 7.5], 2.95, 4.55, .68, 'archedDark', .34, dress='flat', width=.17, sill=False), row([9.35, 10.65], 2.95, 4.9, .68, 'archedDark', .34, dress='flat', width=.17, sill=False)]
    rows += [row(high, 6.9, 8.7, .8, 'archedDark', .4, dress='flat', width=.16), row(high, 9.6, 11.2, .8, 'archedDark', .4, dress='flat', width=.16)]
    dress(f, [(foot, 5.75, 'wall', None, 0, w), (5.75, 12.6, 'wall', None, 0, w)], rows, reveal=.3)
    for a, b in ((0, gate - wide / 2), (gate + wide / 2, w)):
        f.box(a, b, foot, 2.5, 0, .09, 'low'); f.box(a, b, 2.5, 2.6, 0, .12, 'white')
    for u in (6.5, 7.5, 9.35, 10.65): shelf(f, u, .45, 2.95)
    ring(f, 7, 5.2, .42)
    for u in (4.45, 5.55, 8.45, 10, w - .2): f.pilaster(u, .24, 2.6, 5.6, .1, 'white')
    parapet(f, 0, w, 5.75, 12.6, (gate - 1.95, 5.1, 8.3, w - .45))
    f.surround([gate, wide, foot, head, None, wide / 2], .3, .1, 'white', foot=False)
    gateway(f, gate, wide, head)
    for u in (gate - 2.1, gate + 2.05): lamp(f, u, 3.5)
    hanging_board(f, .75, 4.35)
    f.pipe(4.85, 1, 12, 'pipe', .2); f.pipe(w - .1, 1.2, 12, 'pipe', .2)
    t.close(dict(rows=[2.5, 6.9, 9.6], pitch=3, w=1, h=1.7), slope=.35, cap=2.2)
    return t


def red_bays(f, a, b, count, low, belt_at, top):
    """Lower red part west of the gate: tall arched windows with white brick frames and green sills between buttresses; low: height of the brown base at both ends"""
    at = [a + u for u in spread(0, b - a, count)]
    half = (b - a) / count / 2
    dress(f, [(foot, belt_at, 'brick', None, a, b), (belt_at, top, 'brick', None, a, b)], [row(at, low[1] + .6, belt_at - .55, 1.05, 'archedDark', .52, dress='flat', width=.3, sill=False, trim='white'), row(at, belt_at + .9, belt_at + 2.3, .85, 'twoDark', dress='flat', width=.16, trim='white')], reveal=.3)
    for k, u in enumerate(at):
        base = low[0] + (low[1] - low[0]) * k / (count - 1)
        f.box(u - half, u + half, foot, base, 0, .1, 'low')
        f.box(u - .8, u + .8, low[1] + .3, low[1] + .6, 0, .05, 'white')
        shelf(f, u, .68, low[1] + .6)
        f.box(u - half - .26 if k else a, u - half + .26, foot, belt_at - .1, 0, .22, 'brick'); f.box(u - half - .28 if k else a, u - half + .28, foot, base, 0, .3, 'low')
    parapet(f, a, b, belt_at, top, [a + .5, *[u + half for u in at[1:-1:2]], b - .5])


def carved_gate(f, a, b, ground, belt_at, top):
    """Dark gateway between the pale baths and the red brick: a hanging cream valance of carved boards, a framed panel, two lanterns and the hanging board; ground: height of the pavement"""
    m, wide, head = (a + b) / 2, 2.1, ground + 4
    dress(f, [(foot, belt_at, 'brick', None, a, b), (belt_at, top, 'brick', None, a, b)], [row([m], foot, head, wide, None, dress=None), row([m], belt_at + .9, belt_at + 2.3, .85, 'twoDark', dress='flat', width=.16, trim='white')], reveal=.3)
    for u in (m - wide / 2, m + wide / 2 - .02): f.box(u, u + .02, foot, head, -.7, -.28, 'low'); f.box(u, u + .02, foot, head, -3, -.7, 'dark')
    f.box(m - wide / 2, m + wide / 2, foot, head, -3.05, -3, 'dark'); f.box(m - wide / 2, m + wide / 2, head, head + .03, -3, -.28, 'dark')
    for u0, u1 in ((a, m - wide / 2), (m + wide / 2, b)): f.box(u0, u1, foot, ground + 1.1, 0, .1, 'low')
    for k in range(9):
        u, side = m + (k - 4) * .29, abs(k - 4) / 4
        low, lean = head - .3 - .75 * side ** 2, (k - 4) * .03
        f.add('prism', outline=[[u - .15, head + .3], [u - .15 + lean, low + .1], [u - .08 + lean, low], [u + .08 + lean, low], [u + .15 + lean, low + .1], [u + .15, head + .3]], d=[.06, .17 + .05 * (k % 2)], finish='cream')
    f.ledge(a, b, belt(head + .3, .22, .3), 'cream')
    f.box(a + .35, b - .35, head + .72, belt_at - .42, 0, .07, 'cream'); f.box(a + .5, b - .5, head + .86, belt_at - .56, .07, .09, 'brick'); f.box(a + .85, b - .85, head + 1.0, belt_at - .7, .09, .12, 'cream')
    parapet(f, a, b, belt_at, top, [])
    for u in (a + .05, m + .6): lamp(f, u, ground + 3.75)
    hanging_board(f, b + .05, ground + 4.9)


def parapet(f, a, b, y, top, turrets):
    """Brick belt with teeth at y, white cornice, and little red turrets with white battlements above it"""
    f.ledge(a, b, belt(y, .3, .2), 'roof')
    for k in range(round((b - a) / .36)): f.box(a + .1 + k * .36, a + .27 + k * .36, y - .3, y, 0, .14, 'white')
    cornice(f, a, b, top - .6, .6, .4, 'white', pitch=.5, wrap=False)
    for u in turrets:
        f.box(u - .48, u + .48, y + .3, top + .95, -.45, .26, 'brick'); f.box(u - .58, u + .58, top + .95, top + 1.12, -.55, .36, 'white')
        f.box(u - .16, u + .16, top - .1, top + .65, .26, .28, 'white')
        for s in (-.42, 0, .42):
            for d0, d1 in ((.1, .36), (-.55, -.29)): f.box(u + s - .14, u + s + .14, top + 1.12, top + 1.45, d0, d1, 'white')


def shelf(f, u, half, y):
    """Sloping green metal sill"""
    a, b = f.span(u - half, u + half)
    f.add('plane', points=[[a, y - .22, .2], [b, y - .22, .2], [b, y + .02, -.06], [a, y + .02, -.06]], finish='tin')
    f.box(u - half, u + half, y - .25, y - .215, .0, .2, 'tin')


def ring(f, u, y, radius):
    """Round blind window in a white brick rim"""
    f.add('prism', outline=[[u + math.cos(k / 20 * math.tau) * radius, y + math.sin(k / 20 * math.tau) * radius] for k in range(20)], d=[0, .1], finish='white')
    f.add('prism', outline=[[u + math.cos(k / 20 * math.tau) * radius * .62, y + math.sin(k / 20 * math.tau) * radius * .62] for k in range(20)], d=[.1, .11], finish='frameDark')


def gateway(f, m, wide, head):
    """Dark passage behind an iron gate of crossed bars"""
    a, b, back = m - wide / 2, m + wide / 2, -3
    for u in (a, b - .02): f.box(u, u + .02, foot, head, back, -.28, 'low')
    f.box(a, b, foot, head, back - .05, back, 'dark'); f.box(a, b, head, head + .03, back, -.28, 'dark')
    for u0, u1 in ((a + .05, m - .02), (m + .02, b - .05)):
        for k in range(8):
            u = u0 + (u1 - u0) * k / 7
            f.add('bar', path=[[u, .1, -.6], [u, 3.1, -.6]], radius=.014, sides=4, finish='iron')
        for y in (.15, 1.5, 3.05): f.box(u0, u1, y - .025, y + .025, -.63, -.57, 'iron')
        f.box(u0, u1, .15, 1.5, -.61, -.59, 'iron')
        for k in range(4):
            for s in (0, 1):
                v0, v1 = u0 + (u1 - u0) * (k + s) / 4, u0 + (u1 - u0) * (k + 1 - s) / 4
                f.add('bar', path=[[v0, 3.05, -.6], [(v0 + v1) / 2, 3.3, -.6]], radius=.012, sides=4, finish='iron')


def lamp(f, u, y):
    """White square wall lantern on a short arm"""
    f.box(u - .05, u + .05, y - .45, y - .1, 0, .06, 'white'); f.box(u - .03, u + .03, y - .3, y - .24, 0, .4, 'white')
    f.add('lamp', at=[u, y + .1, .36], size=[.17, .3, .17], height=y, colour='#e9d9b8')
    f.add('turned', at=[u, y + .26, .36], shape=[[.19, 0], [.17, .04], [.06, .15], [.02, .24]], sides=4, finish='white')
    f.add('turned', at=[u, y - .24, .36], shape=[[.04, 0], [.12, .1], [.12, .14]], sides=4, finish='white')


def hanging_board(f, u, y):
    """Dark board with gold words of 2017 that hangs across the pavement from a scrolled iron arm under a little roof"""
    f.add('bar', path=[[u, y + .75, 0], [u, y + .75, 1.75]], radius=.022, sides=5, finish='iron')
    f.add('bar', path=[[u, y - .9, .05], [u, y + 1.1, .05]], radius=.025, sides=5, finish='iron')
    for c, r, v in ((.32, .22, y + .42), (.3, .17, y - .1), (.24, .13, y - .5), (.5, .13, y + .92), (.95, .1, y + .88)): f.add('bar', path=[[u, v + math.sin(k / 9 * math.tau) * r * (1 - k / 22), c + math.cos(k / 9 * math.tau) * r * (1 - k / 22)] for k in range(14)], radius=.013, sides=4, finish='iron')
    f.box(u - .06, u + .06, y - .48, y + .42, .68, 1.62, 'iron'); f.box(u - .2, u + .2, y + .5, y + .57, .55, 1.75, 'iron'); f.box(u - .1, u + .1, y + .57, y + .66, .6, 1.7, 'iron')
    for words, v, tall, half in (('НОМЕРНЫЕ', y + .19, .2, .4), ('БАНИ', y - .03, .17, .2), ('ПРАЧЕЧНАЯ', y - .38, .2, .42)): hang_words(f, u, words, v, tall, half)
    for s in (-1, 1): f.box(*sorted((u + s * .06, u + s * .066)), y - .15, y - .125, .82, 1.5, 'gold')


def hang_words(f, u, words, y, tall, half):
    """Gold word on both faces of the hanging board"""
    for s in (-1, 1):
        at = [f.a[i] + (f.b[i] - f.a[i]) * (u + s * .066) / f.width for i in (0, 1)]
        out = (-(f.b[1] - f.a[1]) / f.width, (f.b[0] - f.a[0]) / f.width)
        ends = [[at[i] + out[i] * d for i in (0, 1)] for d in ((1.15 + half, 1.15 - half) if s > 0 else (1.15 - half, 1.15 + half))]
        side = type(f)(*ends); side.signs = f.signs
        side.add_sign(half, y, [half * 2, tall], 0, [["t", words, .5, .1, .8, "#d9a441", "serif", "c", .96]])


def bars(f, u, y0, y1, w, d=0):
    """Black window grille with upright bars"""
    for k in range(6): f.add('bar', path=[[u - w / 2 + .05 + k * (w - .1) / 5, y0, d + .03], [u - w / 2 + .05 + k * (w - .1) / 5, y1, d + .03]], radius=.011, sides=4, finish='iron')
    for y in (y0 + .1, (y0 + y1) / 2, y1 - .1): f.add('bar', path=[[u - w / 2, y, d + .03], [u + w / 2, y, d + .03]], radius=.011, sides=4, finish='iron')
