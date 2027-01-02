"""Parts that baroque and town houses share: roofs in levels, dormers, painted window surrounds, wall lanterns"""
import math
from kit import arch
from theatre import t_plane


def roof_levels(t, levels, finish, skip=()):
    """Roof over a rectangle: levels hold [u0, u1, d0, d1, height] from the eaves up, d1 being the front; the last may shrink to a line"""
    f = t.front([-20, 0], [20, 0])
    for low, high in zip(levels, levels[1:]):
        for side, (a, b) in dict(front=((0, 3), (1, 3)), right=((1, 3), (1, 2)), back=((1, 2), (0, 2)), left=((0, 2), (0, 3))).items():
            if side in skip:
                continue
            points = []
            for level, i, j in ((low, *a), (low, *b), (high, *b), (high, *a)):
                spot = [level[i], level[4], level[j]]
                if spot not in points:
                    points.append(spot)
            if len(points) > 2:
                t_plane(f, points, finish)


def roof_pieces(levels, skip=()):
    """The same roof as flat pieces for the body that throws the shadow"""
    keep = []

    class Catch:
        def front(self, a, b):
            return self

        def u(self, place):
            return place

        def add(self, kind, points, finish):
            keep.append([[u, d, y] for u, y, d in points])
    roof_levels(Catch(), levels, '', skip)
    return keep


def hang_ridge(t, a, b, y, finish):
    """Row of ridge tiles between two places [right, out]"""
    f = t.front([-20, 0], [20, 0])
    f.add('bar', path=[[f.u(a[0]), y, a[1]], [f.u(b[0]), y, b[1]]], radius=0.1, sides=8, finish=finish)


def add_dormer(f, m, y0, y1, width, face, depth, style, wall, cheek, cap, rise=0.12):
    """Upright dormer with a bowed cap; face is how far out of the front it stands, depth how far it runs into the roof"""
    u = f.u(m)
    half, jamb = width / 2, width * 0.17
    head = y1 - 0.24
    for side in (-1, 1):
        a, b = sorted((u + side * half, u + side * (half - jamb)))
        f.add('box', min=[a, y0, face - 0.12], max=[b, head, face], finish=wall)
        a, b = sorted((u + side * (half - 0.02), u + side * (half - 0.06)))
        f.add('box', min=[a, y0, face - depth], max=[b, head, face - 0.1], finish=cheek)
    bow = lambda r, low, up: [[u + r * x / 6, low + up * (1 - (x / 6) ** 2)] for x in range(6, -7, -1)]
    f.add('prism', outline=[[u - half, head - 0.14], [u + half, head - 0.14], *bow(half, head + 0.02, rise)], d=[face - 0.12, face], finish=wall)
    f.add('prism', outline=[[u - half - 0.09, head], [u + half + 0.09, head], *bow(half + 0.09, head + 0.08, rise + 0.02)], d=[face - 0.1, face + 0.1], finish=wall)
    f.add('prism', outline=[*bow(half + 0.13, head + 0.08, rise + 0.02)[::-1], *bow(half + 0.13, head + 0.12, rise + 0.03)][::-1], d=[face - depth - 0.5, face + 0.15], finish=cap)
    f.add('box', min=[u - half - 0.03, y0 - 0.07, face - 0.12], max=[u + half + 0.03, y0, face + 0.07], finish=cap)
    f.add('window', rect=[u - half + jamb, u + half - jamb, y0, head - 0.1], d=face - 0.09, style=style)


def dress_window(f, item, width, finish, key=True, sill=True, lintel=False):
    """Painted stone surround with a keystone and a sill"""
    m, w, s, h, _, rise = item
    f.surround(item, width, 0.05, finish, foot=False)
    if key:
        f.add('prism', outline=[[f.u(m) - 0.12, h], [f.u(m) + 0.12, h], [f.u(m) + 0.16, h + width + 0.05], [f.u(m) - 0.16, h + width + 0.05]], d=[0, 0.08], finish=finish)
    if sill:
        f.box(m - w / 2 - width - 0.04, m + w / 2 + width + 0.04, s - 0.17, s, -0.1, 0.11, finish)
    if lintel:
        a, b = m - w / 2 - width - 0.12, m + w / 2 + width + 0.12
        f.ledge(a, b, [[0, h + width], [0.08, h + width + 0.02], [0.1, h + width + 0.1], [0.2, h + width + 0.17], [0.2, h + width + 0.23], [0, h + width + 0.27]], finish, wrap=0.2)


def add_bracket_lamp(f, m, y, finish, side=1):
    """White cylinder under a dark cap on a wall arm"""
    u, d = f.u(m), 0.62
    f.add('bar', path=[[u, y + 0.12, 0], [u, y + 0.12, d - 0.2]], radius=0.03, sides=6, finish=finish)
    f.add('box', min=[u - 0.05, y - 0.08, 0], max=[u + 0.05, y + 0.26, 0.04], finish=finish)
    f.add('lamp', at=[u, y - 0.05, d], size=[0.25, 0.42, 0.25], height=y, colour='#fff1d8')
    f.add('turned', at=[u, y - 0.26, d], shape=[[0.02, 0], [0.13, 0], [0.13, 0.42], [0.02, 0.42]], sides=14, finish='opal')
    f.add('turned', at=[u, y + 0.15, d], shape=[[0.2, 0], [0.21, 0.04], [0.18, 0.13], [0.1, 0.2], [0.07, 0.22], [0.07, 0.29], [0.02, 0.33]], sides=14, finish=finish)


def add_stack(t, u, d, y0, y1, wide, deep, wall, cap):
    f = t.front([-20, 0], [20, 0])
    f.box(u - wide / 2, u + wide / 2, y0, y1, d - deep / 2, d + deep / 2, wall)
    f.box(u - wide / 2 - 0.07, u + wide / 2 + 0.07, y1, y1 + 0.12, d - deep / 2 - 0.07, d + deep / 2 + 0.07, cap)


def add_urn(f, u, y, d, scale, finish):
    shape = [[0.2, 0], [0.2, 0.08], [0.1, 0.14], [0.08, 0.24], [0.2, 0.34], [0.33, 0.52], [0.36, 0.7], [0.3, 0.8], [0.34, 0.84], [0.34, 0.92], [0.24, 0.96], [0.16, 1.06], [0.06, 1.12], [0.1, 1.2], [0.06, 1.3], [0, 1.32]]
    f.add('turned', at=[u, y, d], shape=[[r * scale, h * scale] for r, h in shape], sides=16, finish=finish)
