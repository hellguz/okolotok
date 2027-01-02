"""Parts of the workshops of 1914: strip windows, fluted half columns with octagonal caps, steel railings; places along a face are metres from its left end"""
import math
from marhi_kit import octagon

looks = dict(
    lane=('plaster', '#ccb08a'), yard=('plaster', '#d3bf8b'), gold=('plaster', '#d9b763'), trimLane=('smoothStone', '#c3a884'), trimYard=('smoothStone', '#d1c08e'), trimGold=('smoothStone', '#d6b768'),
    foot=('smoothStone', '#a79a80'), brown=('frame', '#4c2a2b'), rust=('metal', '#6b3a34'), dark=('roofMetal', '#4a3c3a'), hood=('metal', '#49393a'), sheet=('roofMetal', '#858d92'), glassRoof=('metal', '#62727c'),
    zinc=('metal', '#a9afb1'), iron=('metal', '#2a2b2c'), black=('frame', '#1d1c1d'), cream=('plaster', '#ddd3b4'), concrete=('smoothStone', '#b0aea6'), slats=('frame', '#4b382c'),
    lampGreen=('metal', '#22302e'), white=('limePlaster', '#dedcd0'), court=('limePlaster', '#c9b685'), step=('smoothStone', '#9b978c'))


def face(t, a, b):
    """Front between any two points of the place whose pieces are placed by metres from a"""
    f = t.front(list(a), list(b))
    f.u = float
    return f


def strip_window(t, width, height, finish='brown', room='office', share=0.34, pane=0.5):
    """Name of the window kind that fills such an opening: narrow panes in groups of three, a transom over the lower third"""
    panes = max(round(width / pane), 1)
    leaves = max(round(panes / 3), 1)
    cols = max(round(panes / leaves), 1)
    name = f'strip-{leaves}-{cols}-{round(share * 100)}-{finish}-{room}'
    t.window(name, finish, [[share, leaves, cols, 1, 'glass'], [1 - share, leaves, cols, 1, 'glass']], room, frame=0.07, leaf=0.034, bar=0.036, transom=0.085)
    return name


def opening(t, a, b, sill, head, **kind):
    """One strip window; the rooms behind change from window to window"""
    rooms = ('home', 'office', 'home', 'empty')
    room = kind.pop('room', None) or rooms[round(a * 3 + sill * 2.3) % 4]
    return [(a + b) / 2, b - a, sill, head, strip_window(t, b - a, head - sill, room=room, **kind), 0]


def sheets(f, items, d=0.0, finish='dark'):
    """Narrow sheet-metal sills"""
    for m, w, sill, *_ in items:
        f.box(m - w / 2 - 0.04, m + w / 2 + 0.04, sill - 0.05, sill, d - 0.3, d + 0.06, finish)


def fluted(f, m, width, out, y0, y1, finish, d=0.0, flutes=6, drum=1.05):
    """Half column with shallow flutes, laid in drums with fine joints"""
    half = width / 2
    line = []
    for k in range(flutes):
        for part, depth in ((0, 1), (0.16, 0.945), (0.5, 0.9), (0.84, 0.945)):
            angle = math.pi * (k + part) / flutes
            line.append([m + math.cos(angle) * half * depth, d + math.sin(angle) * out * depth])
    outline = [[m - half, d - 0.25], [m + half, d - 0.25], *line, [m - half, d]]
    core = [[m + (u - m) * 0.955, d + (v - d) * 0.955] for u, v in outline]
    f.add('slab', outline=core, y=[y0, y1], finish=finish)
    count = max(round((y1 - y0) / drum), 1)
    step = (y1 - y0) / count
    for i in range(count):
        f.add('slab', outline=outline, y=[y0 + i * step, y0 + (i + 1) * step - 0.02], finish=finish)


def plate(m, d, half, out, cut):
    """Half octagon in front of a wall"""
    return [[m - half, d - 0.25], [m + half, d - 0.25], [m + half, d + out - cut], [m + half - cut, d + out], [m - half + cut, d + out], [m - half, d + out - cut]]


def column_cap(f, m, width, out, y0, finish, d=0.0, tall=0.75, top='dark'):
    """Spreading head of a half column with an octagonal plate under sheet metal"""
    half = width / 2
    rows = []
    for share, over in ((0, 0.0), (0.03, 0.03), (0.08, 0.02), (0.2, 0.03), (0.3, 0.07), (0.38, 0.13), (0.43, 0.2)):
        rows.append([[m - math.cos(k / 12 * math.pi) * (half + over), y0 + tall * share, d + math.sin(k / 12 * math.pi) * (out + over)] for k in range(13)])
    f.add('skin', rows=rows, finish=finish)
    f.add('slab', outline=plate(m, d, half + 0.2, out + 0.2, half * 0.42), y=[y0 + tall * 0.43, y0 + tall * 0.9], finish=finish)
    f.add('slab', outline=plate(m, d, half + 0.25, out + 0.25, half * 0.44), y=[y0 + tall * 0.9, y0 + tall], finish=top)


def steel_railing(f, a, b, y, d, tall=1.05, finish='rust', step=1.9, bars=2):
    u0, u1 = f.span(a, b)
    count = max(round((u1 - u0) / step), 1)
    for i in range(count + 1):
        u = u0 + (u1 - u0) * i / count
        f.add('bar', path=[[u, y, d], [u, y + tall, d]], radius=0.022, sides=5, finish=finish)
    for k in range(bars):
        h = y + tall * (k + 1) / bars
        f.add('bar', path=[[u0, h, d], [u1, h, d]], radius=0.02, sides=5, finish=finish)


def free_railing(g, points, tall=1.0, finish='rust', step=1.9):
    """Steel railing over points [u, d, height] of a ground plan front"""
    for (u0, d0, y0), (u1, d1, y1) in zip(points, points[1:]):
        count = max(round(math.hypot(u1 - u0, d1 - d0) / step), 1)
        for i in range(count + 1):
            s = i / count
            u, d, y = u0 + (u1 - u0) * s, d0 + (d1 - d0) * s, y0 + (y1 - y0) * s
            g.add('bar', path=[[u, y, d], [u, y + tall, d]], radius=0.022, sides=5, finish=finish)
        for share in (0.5, 1):
            g.add('bar', path=[[u0, y0 + tall * share, d0], [u1, y1 + tall * share, d1]], radius=0.02, sides=5, finish=finish)


def pedestal(f, m, width, out, y0, y1, finish, d=0.0, joints=()):
    """Block under a column with deep horizontal joints and a sheet-metal top"""
    f.add('slab', outline=plate(m, d, width / 2 - 0.03, out - 0.03, 0.05), y=[y0, y1], finish=finish)
    edges = [y0, *joints, y1]
    for low, high in zip(edges, edges[1:]):
        f.add('slab', outline=plate(m, d, width / 2, out, 0.05), y=[low + 0.03, high - 0.02], finish=finish)
    f.add('slab', outline=plate(m, d, width / 2 + 0.05, out + 0.05, 0.05), y=[y1, y1 + 0.07], finish='dark')


def block(g, x, z, half, y0, y1, finish):
    g.add('slab', outline=octagon(g.u(x), z, half, 0.03), y=[y0, y1], finish=finish)
