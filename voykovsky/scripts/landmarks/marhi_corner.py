"""Corner house of the Stroganov school, Rozhdestvenka 11 building 3: street front and lane front measured in straightened street photos 371724541006206, 1004460413626027 and 1372827726432246; yard sides by eye"""
import math
from kit import Landmark
from marhi_frame import steel_railing
from marhi_kit import arched_surround, bands, blocks, capital, console, downpipe, finish_all, gaps, pediment, quoins, relief, sheet_roof, sunk

long, deep = 45.26, 15.64
edge_a, edge_b = 10.15, 32.75
middle = 21.4
south, north = [2.95, 5.9, 8.9], [34.5, 37.25, 40.0, 42.75]
arches = [12.95, 17.7, 21.4, 25.1, 29.95]
doors = [12.95, 29.95]
pilasters = [10.83, 15.17, 27.63, 31.97]
courses = [14.18 + 0.462 * i for i in range(9)]
looks = dict(mint=('plaster', '#b0c9c0'), pale=('plaster', '#b7d1cd'), cream=('plaster', '#dedad0'), carved=('plaster', '#e2ded4'), foot=('smoothStone', '#a09a98'), brown=('frame', '#4f2b24'), wood=('frame', '#5d3225'), sheet=('roofMetal', '#8b9194'), zinc=('metal', '#8f999f'), iron=('metal', '#2b2c2c'), rust=('metal', '#6d3a30'), inside=('limePlaster', '#8d8678'))


def marhi_corner():
    t = Landmark('marhi-corner', 'МАРХИ, Рождественка 11 строение 3', [47.17, -23.58], 0, [0.004, -1], [14619261])
    finish_all(t, looks)
    t.window('sash', 'brown', [[1.75, 2, 1, 1, 'glass'], [0.8, 1, 1, 1, 'glass']], 'office', frame=0.06, leaf=0.055, transom=0.08)
    t.window('arched', 'brown', [[0.3, 2, 1, 1, 'glass'], [1.35, 2, 1, 1, 'glass'], [0.35, 2, 1, 1, 'glass']], 'office', frame=0.065, leaf=0.05, transom=0.08)
    t.window('cellar', 'iron', [[1, 3, 2, 3, 'glass']], 'empty', frame=0.03, leaf=0.02, bar=0.02)
    t.window('door', 'wood', [[0.75, 2, 1, 1, 'panel'], [1.15, 2, 1, 1, 'panel'], [0.55, 2, 1, 1, 'glass'], [0.95, 1, 1, 1, 'glass']], 'empty', frame=0.1, leaf=0.09, transom=0.1)
    add_wing(t, 0, edge_a, south, 11.3, 12.1, [10.15])
    add_wing(t, edge_b, long, north, 12.1, 12.75, [long])
    add_centre(t)
    add_lane(t)
    add_yard(t)
    add_roofs(t)
    return t


def add_wing(t, a, b, windows, ground, plinth, pipes):
    f = t.front([0, 0], [long, 0])
    f.a, f.b = [0, 0], [long, 0]
    cellars = [[m - 0.55 if m > middle else m, 0.86, min(plinth, 12.6), 13.36, 'cellar', 0] for m in windows]
    f.holes(cellars, 'pale', plinth - 0.35, 13.55, a, b, 0.3, 'pale')
    f.box(a, b, ground - 0.8, plinth - 0.35, -0.3, 0.06, 'foot')
    for left, right in gaps(a, b, cellars, 0.0):
        f.box(left, right, plinth - 0.36, 12.25 if plinth < 12.5 else 13.2, -0.3, 0.06, 'foot')
    for item in cellars:
        f.surround(item, 0.17, 0.04, 'cream', foot=False)
    add_low_floor(f, [[m, 1.1, 15.02, 17.25, 'sash', 0] for m in windows], a, b)
    add_high_floor(f, [[m, 1.06, 19.85, 22.05, 'sash', 0] for m in windows], a, b)
    if a == 0:
        quoins(f, 0, 1, 19.0, 23.45, 'cream')
    else:
        quoins(f, long, -1, 19.0, 23.45, 'cream')
    add_wing_cornice(f, a, b)
    for place in pipes:
        bent_pipe(f, place + (0.0 if place == long else -0.18), ground)


def bent_pipe(f, place, ground):
    """Downpipe that bends out under the cornice to a funnel at the gutter"""
    downpipe(f, place, ground, 23.3, 'zinc', head=False)
    u = f.u(place)
    f.add('bar', path=[[u, 23.2, 0.14], [u, 23.45, 0.17], [u, 24.3, 0.68], [u, 24.5, 0.72]], radius=0.07, sides=8, finish='zinc')
    f.add('turned', at=[u, 24.45, 0.74], shape=[[0.07, 0], [0.17, 0.2], [0.17, 0.36], [0.01, 0.36]], sides=10, finish='zinc')


def add_dormer(t, f, m):
    """Round dormer of sheet metal with a brown window, photo 200603927"""
    u, base = f.u(m), 25.8
    arc = lambda r: [[u + r * math.cos(k / 14 * math.pi), base + r * math.sin(k / 14 * math.pi)] for k in range(15)]
    t.window('dormer', 'brown', [[1, 3, 1, 2, 'glass']], 'empty', frame=0.08, leaf=0.05)
    f.add('prism', outline=[*arc(1.38), *arc(1.14)[::-1]], d=[-6.5, -1.1], finish='zinc')
    f.add('prism', outline=[*arc(1.52), *arc(1.38)[::-1]], d=[-6.5, -0.75], finish='sheet')
    f.box(m - 1.38, m + 1.38, base - 0.9, base + 0.06, -2.2, -1.05, 'zinc')
    f.glaze([[m, 2.28, base + 0.02, base + 1.16, 'dormer', 1.14]], -1.3)


def add_low_floor(f, items, a, b, d=0):
    """Banded ground floor with fanned lintels and sunk fields below the sills"""
    f.holes(items, 'cream', 13.55, 19.0, a, b, 0.22, 'cream', d=d)
    f.ledge(a, b, [[d, 13.55], [d + 0.07, 13.58], [d + 0.1, 13.68], [d + 0.1, 13.74], [d + 0.03, 13.8], [d + 0.03, 14.02], [d, 14.06]], 'cream')
    edges = [0.1 if a in (0,) else 0.12, 0.12]
    spans = [(left + edges[0] * (left == a), right - edges[1] * (right == b)) for left, right in gaps(a, b, items, 0.16)]
    bands(f, spans, courses[:7], 0.33, 'mint', 'cream', d)
    high = [(left + (0.34 if left != a else 0.1), right - (0.34 if right != b else 0.12)) for left, right in gaps(a, b, items, 0.16)]
    bands(f, high, courses[7:], 0.33, 'mint', 'cream', d)
    for item in items:
        m, w, s, h = item[:4]
        for x0, x1, k in ((-0.55, -0.28, -1), (-0.15, 0.15, 0), (0.28, 0.55, 1)):
            u = f.u(m)
            foot, head = 0.1 * k, 0.26 * k
            f.add('prism', outline=[[u + x0 + foot, h + 0.1], [u + x1 + foot, h + 0.1], [u + x1 + head + 0.04, h + 1.12], [u + x0 + head - 0.04, h + 1.12]], d=[d - 0.01, d + (0.09 if k == 0 else 0.06)], finish='mint')
        f.sill(item, 'cream', 0.16, 0.16, 0.1, d)
        sunk(f, m - w / 2 + 0.05, m + w / 2 - 0.05, s - 0.68, s - 0.25, d, 'cream')
        f.box(m - w / 2 + 0.14, m + w / 2 - 0.14, s - 0.6, s - 0.33, d - 0.01, d + 0.02, 'mint')
    f.ledge(a, b, [[d, 18.38], [d + 0.05, 18.42], [d + 0.05, 18.6], [d + 0.12, 18.66], [d + 0.16, 18.78], [d + 0.2, 18.8], [d + 0.2, 18.92], [d, 19.02]], 'cream')


def add_high_floor(f, items, a, b, d=0):
    """Windows with a straight cornice and a field on two small brackets below the sill"""
    f.holes(items, 'mint', 19.0, 24.0, a, b, 0.22, 'cream', d=d)
    for item in items:
        m, w, s, h = item[:4]
        f.surround(item, 0.3, 0.07, 'cream', d, foot=False)
        f.box(m - w / 2 - 0.3, m + w / 2 + 0.3, h + 0.3, h + 0.5, d, d + 0.05, 'cream')
        f.ledge(m - w / 2 - 0.34, m + w / 2 + 0.34, [[d, h + 0.48], [d + 0.07, h + 0.5], [d + 0.1, h + 0.6], [d + 0.24, h + 0.68], [d + 0.24, h + 0.78], [d + 0.27, h + 0.82], [d, h + 0.9]], 'cream', wrap=0.2, d=0)
        f.sill(item, 'cream', 0.42, 0.17, 0.12, d)
        f.box(m - w / 2 - 0.1, m + w / 2 + 0.1, 19.02, s - 0.1, d, d + 0.04, 'cream')
        sunk(f, m - w / 2 + 0.06, m + w / 2 - 0.06, 19.18, s - 0.25, d + 0.04, 'cream')
        f.box(m - w / 2 + 0.14, m + w / 2 - 0.14, 19.26, s - 0.33, d, d + 0.05, 'mint')
        for side in (-1, 1):
            console(f, m + side * (w / 2 + 0.16), 0.2, 19.1, s - 0.11, d, 0.13, 'cream')


def add_wing_cornice(f, a, b, d=0):
    f.ledge(a, b, [[d, 23.62], [d + 0.05, 23.64], [d + 0.06, 23.7], [d, 23.73]], 'cream')
    f.box(a, b, 23.9, 24.25, d - 0.1, d + 0.03, 'cream')
    blocks(f, a, b, 0.165, 0.09, 24.02, 24.15, d, d + 0.12, 'cream')
    f.ledge(a, b, [[d, 24.14], [d + 0.14, 24.16], [d + 0.18, 24.28], [d + 0.5, 24.34], [d + 0.5, 24.52], [d + 0.56, 24.56], [d + 0.62, 24.7], [d + 0.62, 24.74], [d, 24.9]], 'cream', wrap=0)
    f.ledge(a, b, [[d + 0.55, 24.74], [d + 0.68, 24.72], [d + 0.68, 24.77], [d - 0.3, 25.02]], 'sheet')


def add_centre(t):
    """Five bays with pilasters: the outer bays with the doors stand a little before the middle ones"""
    f = t.front([0, 0], [long, 0])
    step, rim = 0.14, 15.72
    other = middle * 2 - rim
    for a, b, d in ((edge_a, rim, step + 0.12), (rim, other, 0.12), (other, edge_b, step + 0.12)):
        inner = [m for m in arches if a < m < b]
        add_arched_floor(f, inner, a, b, d)
        if len(inner) == 1:
            add_door_bay(f, inner[0], a, b, d)
        else:
            add_low_centre(f, inner, a, b, d)
        add_main_cornice(f, a, b, d)
    for a, d in ((edge_a, 0), (rim, 0), (other, 0), (edge_b, 0)):
        f.box(a - 0.02, a + 0.02, 11, 26.2, -0.2, 0.13, 'cream')
    for m in pilasters:
        add_giant_pilaster(f, m, step + 0.12)
    for m in (19.55, 23.25):
        u = f.u(m)
        f.add('turned', at=[u, 23.35, 0.12], shape=[[0.3, 0], [0.3, 0.01]], sides=20, finish='cream')
        f.wreath(m, 23.35, 0.25, 0.045, 0.15, 'carved')
        f.add('ball', at=[u, 23.35, 0.14], size=[0.16, 0.2, 0.06], finish='carved')
    add_parapet(f)
    for y, side in ((0, 1),):
        for place in (edge_a, edge_b):
            f.box(place - 0.05, place + 0.05, 25.1, 26.6, -3, 0.25, 'cream')


def add_arched_floor(f, inner, a, b, d):
    items = [[m, 1.33, 19.78, 22.85, 'arched', 0.665] for m in inner]
    f.holes(items, 'mint', 19.0, 24.4, a, b, 0.45, 'cream', d=d)
    for item in items:
        m = item[0]
        arched_surround(f, item, 0.5, 0.12, 'cream', d)
        for side in (-1, 1):
            p = m + side * 0.95
            f.pilaster(p, 0.42, 19.78, 22.0, 0.07, 'cream', d)
            relief(f, p, 0.26, 19.9, 21.9, d + 0.075, 'carved')
            capital(f, p, 0.42, 21.98, 22.28, d + 0.05, 'carved')
            f.pilaster(p, 0.46, 19.02, 19.66, 0.1, 'cream', d)
            f.wreath(p, 19.34, 0.11, 0.04, d + 0.11, 'carved')
        f.ledge(m - 1.28, m + 1.28, [[d, 19.6], [d + 0.14, 19.63], [d + 0.2, 19.7], [d + 0.2, 19.75], [d, 19.8]], 'cream', wrap=0.15)
        f.box(m - 0.72, m + 0.72, 19.04, 19.6, d, d + 0.04, 'cream')
        f.box(m - 0.6, m + 0.6, 19.14, 19.5, d, d + 0.055, 'mint')
        f.wreath(m, 19.32, 0.15, 0.04, d + 0.07, 'carved')
        f.add('ball', at=[f.u(m), 19.32, d + 0.05], size=[0.09, 0.09, 0.05], finish='carved')
        add_palmette(f, m, 23.35, d + 0.08)


def add_palmette(f, m, y, d):
    u = f.u(m)
    for x, up, wide, tall in ((0, 0.34, 0.11, 0.26), (-0.17, 0.2, 0.1, 0.17), (0.17, 0.2, 0.1, 0.17), (-0.33, 0.07, 0.1, 0.1), (0.33, 0.07, 0.1, 0.1), (0, 0.1, 0.13, 0.13)):
        f.add('ball', at=[u + x, y + up, d], size=[wide, tall, 0.06], finish='carved')


def add_giant_pilaster(f, m, d):
    f.pilaster(m, 0.78, 19.0, 19.22, 0.16, 'cream', d)
    f.pilaster(m, 0.72, 19.22, 19.34, 0.13, 'cream', d)
    f.pilaster(m, 0.62, 19.34, 24.0, 0.1, 'cream', d)
    relief(f, m, 0.36, 19.45, 23.55, d + 0.105, 'carved')
    capital(f, m, 0.64, 23.72, 24.38, d + 0.1, 'carved')
    f.pilaster(m, 0.62, 24.78, 25.36, 0.07, 'cream', d)
    f.pilaster(m, 0.42, 24.86, 25.28, 0.09, 'mint', d)


def add_main_cornice(f, a, b, d):
    f.ledge(a, b, [[d, 24.3], [d + 0.05, 24.32], [d + 0.05, 24.46], [d + 0.09, 24.48], [d + 0.09, 24.62], [d + 0.17, 24.7], [d + 0.17, 24.76], [d, 24.8]], 'cream')
    f.add('wall', outline=f.corners(a, b, 24.35, 26.1), reveal=0, d=d, finish='mint')
    f.ledge(a, b, [[d, 25.3], [d + 0.06, 25.34], [d + 0.1, 25.42], [d + 0.1, 25.58], [d, 25.6]], 'cream')
    blocks(f, a, b, 0.15, 0.085, 25.42, 25.54, d + 0.08, d + 0.18, 'cream')
    f.ledge(a, b, [[d + 0.1, 25.54], [d + 0.2, 25.56], [d + 0.2, 25.8], [d, 25.82]], 'cream')
    blocks(f, a, b, 0.52, 0.2, 25.6, 25.78, d + 0.18, d + 0.66, 'cream')
    f.ledge(a, b, [[d + 0.2, 25.78], [d + 0.74, 25.8], [d + 0.74, 25.98], [d + 0.8, 26.02], [d + 0.88, 26.18], [d + 0.88, 26.22], [d, 26.3]], 'cream', wrap=0.9)
    f.ledge(a, b, [[d + 0.8, 26.22], [d + 0.94, 26.2], [d + 0.94, 26.25], [d - 0.4, 26.5]], 'sheet', wrap=1)


def add_low_centre(f, inner, a, b, d):
    cellars = [[m + 0.1, 0.9, 11.75, 12.85, 'cellar', 0] for m in inner]
    f.holes(cellars, 'pale', 11.72, 13.55, a, b, 0.3, 'pale', d=d)
    f.box(a, b, 10.9, 11.72, -0.3, d + 0.06, 'foot')
    for left, right in gaps(a, b, cellars):
        f.box(left, right, 11.7, 12.0, -0.3, d + 0.06, 'foot')
        f.ledge(left, right, [[d, 12.0], [d + 0.045, 12.02], [d + 0.045, 12.1], [d, 12.12]], 'cream')
    for item in cellars:
        f.surround(item, 0.17, 0.04, 'cream', d, foot=False)
    items = [[m - 0.12 * (m - middle) / 3.7, 1.12, 14.92, 17.2, 'sash', 0] for m in inner]
    f.holes(items, 'cream', 13.55, 19.0, a, b, 0.45, 'cream', d=d)
    add_centre_belts(f, a, b, d)
    bands(f, [(l + 0.08, r - 0.08) for l, r in gaps(a, b, items, 0.54)], courses, 0.33, 'mint', 'cream', d)
    for item in items:
        m, w, s, h = item[:4]
        for side in (-1, 1):
            for k in range(11):
                y = s + k * (h + 0.14 - s) / 11
                deep = k % 2 == 0
                f.box(m + side * w / 2, m + side * (w / 2 + (0.37 if deep else 0.3)), y, y + (0.27 if deep else 0.16), d - 0.01, d + (0.1 if deep else 0.05), 'cream')
            grotesque(f, m + side * 0.86, 14.1, s - 0.13, d)
        f.box(m - w / 2 - 0.34, m + w / 2 + 0.34, h + 0.14, h + 0.5, d, d + 0.05, 'cream')
        f.ledge(m - w / 2 - 0.3, m + w / 2 + 0.3, [[d, h + 0.36], [d + 0.08, h + 0.38], [d + 0.1, h + 0.44], [d, h + 0.48]], 'cream', wrap=0.08)
        f.ledge(m - w / 2 - 0.4, m + w / 2 + 0.4, [[d, h + 0.6], [d + 0.08, h + 0.64], [d + 0.12, h + 0.72], [d + 0.27, h + 0.78], [d + 0.27, h + 0.86], [d, h + 0.9]], 'cream', wrap=0.22)
        f.ledge(m - w / 2 - 0.42, m + w / 2 + 0.42, [[d + 0.24, h + 0.86], [d + 0.31, h + 0.855], [d + 0.31, h + 0.88], [d, h + 0.95]], 'sheet', wrap=0.28)
        mask(f, m, h + 0.3, d)
        f.ledge(m - 1.16, m + 1.16, [[d, s - 0.2], [d + 0.1, s - 0.17], [d + 0.2, s - 0.1], [d + 0.24, s - 0.03], [d, s - 0.01]], 'cream', wrap=0.2)
        f.ledge(m - 1.2, m + 1.2, [[d + 0.2, s - 0.025], [d + 0.3, s - 0.035], [d + 0.3, s - 0.01], [d - 0.1, s + 0.015]], 'sheet', wrap=0.26)
        sunk(f, m - 0.58, m + 0.58, 14.2, s - 0.25, d, 'cream', 0.06, 0.05)
        sunk(f, m - 0.5, m + 0.5, 14.27, s - 0.32, d, 'cream', 0.08, 0.025)
        f.box(m - 0.41, m + 0.41, 14.34, s - 0.38, d - 0.01, d + 0.03, 'mint')


def grotesque(f, m, y0, y1, d):
    """Bracket with a winged figure below a scroll, photo 81789546"""
    u, top = f.u(m), y1 - 0.1
    ball = lambda x, y, out, size: f.add('ball', at=[u + x, y, d + out], size=size, finish='carved')
    f.box(m - 0.19, m + 0.19, top, y1, d, d + 0.2, 'cream')
    f.box(m - 0.19, m + 0.19, y0 - 0.05, y0 + 0.05, d, d + 0.1, 'cream')
    f.add('bar', path=[[u - 0.16, top - 0.09, d + 0.09], [u + 0.16, top - 0.09, d + 0.09]], radius=0.09, sides=10, finish='carved')
    f.add('bar', path=[[u - 0.17, y0 + 0.09, d + 0.05], [u + 0.17, y0 + 0.09, d + 0.05]], radius=0.045, sides=8, finish='carved')
    f.add('prism', outline=[[u - 0.14, y0 + 0.11], [u + 0.14, y0 + 0.11], [u + 0.06, top - 0.34], [u - 0.06, top - 0.34]], d=[d, d + 0.06], finish='carved')
    ball(0, top - 0.22, 0.13, [0.055, 0.06, 0.05])
    ball(0, top - 0.235, 0.175, [0.018, 0.02, 0.02])
    ball(0, top - 0.33, 0.08, [0.07, 0.09, 0.05])
    for side in (-1, 1):
        ball(side * 0.075, top - 0.21, 0.11, [0.03, 0.02, 0.02])
        ball(side * 0.1, top - 0.31, 0.05, [0.035, 0.1, 0.03])
        ball(side * 0.075, top - 0.37, 0.1, [0.02, 0.05, 0.025])
        ball(side * 0.05, y0 + 0.17, 0.06, [0.018, 0.1, 0.02])


def mask(f, m, y, d):
    """Horned head with grapes on the keystone, photo 81789545"""
    u = f.u(m)
    f.box(m - 0.09, m + 0.09, y - 0.1, y + 0.45, d, d + 0.14, 'cream')
    for x, up, out, size in ((0, 0.26, 0.17, [0.08, 0.11, 0.08]), (0, 0.24, 0.245, [0.02, 0.035, 0.03]), (-0.035, 0.28, 0.23, [0.018, 0.012, 0.015]), (0.035, 0.28, 0.23, [0.018, 0.012, 0.015]), (-0.09, 0.34, 0.16, [0.05, 0.03, 0.05]), (0.09, 0.34, 0.16, [0.05, 0.03, 0.05]), (0, 0.12, 0.17, [0.055, 0.08, 0.05]), (-0.05, -0.02, 0.15, [0.04, 0.04, 0.04]), (0.05, -0.02, 0.15, [0.04, 0.04, 0.04]), (0, -0.01, 0.18, [0.04, 0.04, 0.04]), (-0.025, -0.08, 0.16, [0.035, 0.035, 0.035]), (0.025, -0.08, 0.16, [0.035, 0.035, 0.035]), (0, -0.14, 0.15, [0.03, 0.035, 0.03])):
        f.add('ball', at=[u + x, y + up, d + out], size=size, finish='carved')


def add_centre_belts(f, a, b, d):
    f.ledge(a, b, [[d, 13.5], [d + 0.07, 13.53], [d + 0.1, 13.63], [d + 0.1, 13.7], [d + 0.03, 13.76], [d + 0.03, 14.0], [d, 14.04]], 'cream')
    f.ledge(a, b, [[d, 18.38], [d + 0.05, 18.42], [d + 0.05, 18.58], [d + 0.13, 18.66], [d + 0.18, 18.78], [d + 0.24, 18.8], [d + 0.24, 18.94], [d, 19.04]], 'cream', wrap=0.1)


def add_door_bay(f, m, a, b, d):
    ground = 11.45 if m < middle else 12.0
    door = [m, 1.62, ground, 14.86, 'door', 0]
    for left, right in ((a, m - 0.81), (m + 0.81, b)):
        f.box(left, right, ground - 0.6, 13.55, d - 0.55, d, 'pale')
        f.box(left, right, 13.55, 14.86, d - 0.55, d, 'cream')
    f.box(a, b, 14.86, 19.0, d - 0.55, d, 'cream')
    f.box(m - 0.81, m + 0.81, ground - 0.6, ground, d - 0.6, d + 0.05, 'foot')
    f.glaze([door], d - 0.5)
    for left, right in ((a, m - 1.6), (m + 1.6, b)):
        f.box(left, right, ground - 0.8, 12.0, -0.3, d + 0.06, 'foot')
        f.ledge(left, right, [[d, 12.0], [d + 0.045, 12.02], [d + 0.045, 12.1], [d, 12.12]], 'cream')
        f.ledge(left, right, [[d, 13.5], [d + 0.07, 13.53], [d + 0.1, 13.63], [d + 0.1, 13.7], [d + 0.03, 13.76], [d + 0.03, 14.0], [d, 14.04]], 'cream')
    f.ledge(a, b, [[d, 18.38], [d + 0.05, 18.42], [d + 0.05, 18.58], [d + 0.13, 18.66], [d + 0.18, 18.78], [d + 0.24, 18.8], [d + 0.24, 18.94], [d, 19.04]], 'cream', wrap=0.1)
    bands(f, [(a + 0.1, m - 1.64), (m + 1.64, b - 0.1)], courses[:5], 0.33, 'mint', 'cream', d)
    bands(f, [(a + 0.1, m - 1.95), (m + 1.95, b - 0.1)], courses[5:6], 0.33, 'mint', 'cream', d)
    bands(f, [(a + 0.1, m - 0.95), (m + 0.95, b - 0.1)], courses[6:7], 0.33, 'mint', 'cream', d)
    bands(f, [(a + 0.1, b - 0.1)], courses[7:], 0.33, 'mint', 'cream', d)
    for side in (-1, 1):
        f.box(m + side * 0.81, m + side * 1.06, ground, 14.86, d - 0.05, d + 0.07, 'cream')
        f.box(m + side * 1.06, m + side * 1.55, ground, 16.05, d - 0.05, d + 0.13, 'cream')
        f.box(m + side * 1.02, m + side * 1.6, ground, ground + 0.45, d - 0.05, d + 0.18, 'foot')
        console(f, m + side * 1.38, 0.26, 14.75, 16.0, d + 0.13, 0.3, 'carved')
    f.box(m - 1.06, m + 1.06, 14.86, 15.1, d - 0.05, d + 0.07, 'cream')
    f.box(m - 1.06, m + 1.06, 15.1, 15.9, d - 0.05, d + 0.1, 'mint')
    f.ledge(m - 1.72, m + 1.72, [[d, 15.9], [d + 0.3, 15.95], [d + 0.34, 16.08], [d + 0.52, 16.12], [d + 0.52, 16.26], [d + 0.56, 16.3], [d, 16.34]], 'cream', wrap=0.4)
    pediment(f, m, 2.0, 16.3, 1.02, d, 0.55, 'cream', 'cream', 'sheet')
    add_lantern_hook(f, m + 2.1, 14.35, d)


def add_lantern_hook(f, m, y, d):
    u = f.u(m)
    f.add('bar', path=[[u, y, d], [u, y + 0.1, d + 0.1], [u, y - 0.1, d + 0.16], [u, y - 0.16, d + 0.05]], radius=0.02, sides=6, finish='iron')


def add_parapet(f):
    """White piers on a low wall with plain bars between them"""
    back = -0.35
    f.box(edge_a + 0.1, edge_b - 0.1, 26.3, 26.95, back - 0.3, back + 0.1, 'cream')
    f.box(edge_a + 0.1, edge_b - 0.1, 26.95, 27.0, back - 0.34, back + 0.14, 'sheet')
    at = [10.55, 12.3, 14.1, 15.5, 17.05, 18.5, 20.0, 21.4, 22.8, 24.3, 25.75, 27.3, 28.7, 30.5, 32.25]
    for m in at:
        f.box(m - 0.3, m + 0.3, 26.9, 27.72, back - 0.32, back + 0.13, 'cream')
        f.ledge(m - 0.32, m + 0.32, [[back + 0.1, 27.68], [back + 0.2, 27.74], [back + 0.22, 27.84], [back, 27.9]], 'cream', wrap=0.5, d=0)
        f.box(m - 0.42, m + 0.42, 27.84, 27.9, back - 0.5, back + 0.24, 'sheet')
    for a, b in zip(at, at[1:]):
        for y in (27.1, 27.62):
            f.box(a + 0.3, b - 0.3, y, y + 0.03, back - 0.1, back - 0.07, 'iron')
        count = max(round((b - a - 0.6) / 0.13), 1)
        u0, u1 = f.span(a + 0.3, b - 0.3)
        f.add('railing', **{'from': [u0, 27.1, back - 0.085], 'to': [u1, 27.1, back - 0.085]}, height=0.52, count=count, pattern='bars', finish='iron')


def add_lane(t):
    """Front to Sandunovsky lane: two windows a floor, the upper left part blank"""
    f = t.front([long, 0], [long, -deep])
    place = lambda u: -u
    cellars = [[place(u), 0.92, 12.7, 13.4, 'cellar', 0] for u in (5.95, 9.6, 13.2)]
    a, b = -deep, 0
    f.holes(cellars, 'pale', 12.45, 13.55, a, b, 0.3, 'pale')
    f.box(a, b, 11.4, 12.46, -0.3, 0.06, 'foot')
    for left, right in gaps(a, b, cellars):
        f.box(left, right, 12.45, 13.2, -0.3, 0.06, 'foot')
    blind = [place(2.28), 1.0, 12.88, 13.28, None, 0]
    for item in (*cellars, blind):
        f.surround(item, 0.17, 0.05, 'cream', foot=False)
    windows = [place(5.95), place(9.6)]
    low = [[m, 1.12, 15.02, 17.25, 'sash', 0] for m in windows]
    add_low_floor(f, low, a, b)
    for u in (0.72, 14.6):
        f.box(place(u) - 0.08, place(u) + 0.08, 14.1, 18.4, 0.0, 0.1, 'cream')
    add_high_floor(f, [[m, 1.06, 19.85, 22.05, 'sash', 0] for m in windows], a, b)
    quoins(f, 0, -1, 19.0, 23.45, 'cream')
    quoins(f, -deep, 1, 19.0, 23.45, 'cream')
    add_wing_cornice(f, a, b)
    bent_pipe(f, place(15.5), 12.2)
    add_dormer(t, f, place(8.45))


def add_yard(t):
    """Plainer sides to the garden and the yard, guessed after the lane front"""
    for line, ground, count in (([[0, -deep], [0, 0]], 11.3, 4), ([[long, -deep], [0, -deep]], 11.3, 13)):
        f = t.front(*line)
        place = lambda share: line[0][f.axis] + (line[1][f.axis] - line[0][f.axis]) * share
        a, b = sorted((line[0][f.axis], line[1][f.axis]))
        windows = [place((i + 0.5) / count) for i in range(count)]
        f.holes([[m, 0.8, 12.5, 13.2, 'cellar', 0] for m in windows], 'pale', 12.2, 13.55, a, b, 0.3, 'pale')
        f.box(a, b, ground - 1, 12.2, -0.3, 0.06, 'foot')
        low, high = ([[m, 1.1, s, h, 'sash', 0] for m in windows] for s, h in ((15.02, 17.25), (19.85, 22.05)))
        f.holes(low, 'mint', 13.55, 19.0, a, b, 0.22, 'cream')
        f.holes(high, 'mint', 19.0, 24.0, a, b, 0.22, 'cream')
        for item in (*low, *high):
            f.surround(item, 0.2, 0.05, 'cream', foot=False)
            f.sill(item, 'cream', 0.2, 0.14)
        f.ledge(a, b, [[0, 13.55], [0.1, 13.65], [0.1, 13.74], [0, 13.8]], 'cream')
        f.ledge(a, b, [[0, 18.6], [0.16, 18.78], [0.2, 18.92], [0, 19.02]], 'cream')
        add_wing_cornice(f, a, b)


def add_roofs(t):
    t.data['patterns']['bars'] = [dict(path=[[0.5, 0], [0.5, 1]], radius=0.012)]
    ring = [[0, 0], [long, 0], [long, -deep], [0, -deep]]
    faces = sheet_roof(t, [-0.1, long + 0.1, -deep - 0.1, 0.1], 24.95, 27.6, 'sheet')
    t.mass(ring, 11, 24.9, faces)
    t.mass([[edge_a, 0.1], [edge_b, 0.1], [edge_b, -12], [edge_a, -12]], 24.9, 27.5, [[[edge_a, 0.1, 27.5], [edge_b, 0.1, 27.5], [edge_b, -12, 27.5], [edge_a, -12, 27.5]]])
    f = t.front([0, 0], [long, 0])
    f.add('slab', outline=[[edge_a, 0], [edge_b, 0], [edge_b, -1.2], [edge_a, -1.2]], y=[26.2, 26.42], finish='sheet')
    f.add('slab', outline=[[edge_a, -1.2], [edge_b, -1.2], [edge_b, -12], [edge_a, -12]], y=[24.8, 27.5], finish='cream')
    f.add('slab', outline=[[edge_a - 0.12, -1.1], [edge_b + 0.12, -1.1], [edge_b + 0.12, -12.1], [edge_a - 0.12, -12.1]], y=[27.5, 27.58], finish='sheet')
    for m in (edge_a, edge_b):
        f.box(m - 0.14, m + 0.14, 26.55, 27.1, -2.3, -1.8, 'iron')
    for place in (edge_a, edge_b):
        f.box(place - 0.1, place + 0.1, 24.8, 27.5, -1.3, 0, 'cream')
    steel_railing(f, 0.1, edge_a - 0.2, 24.95, 0.25, 0.6, 'rust', 1.0)
    steel_railing(f, edge_b + 0.2, long + 0.2, 24.95, 0.25, 0.6, 'rust', 1.0)
    n = t.front([long, 0], [long, -deep])
    steel_railing(n, -deep, 0.2, 24.95, 0.25, 0.6, 'rust', 1.0)
    for r, o in ((6, -9),):
        f.box(r - 0.45, r + 0.45, 26, 28.6, o - 0.3, o + 0.3, 'cream')
        f.box(r - 0.52, r + 0.52, 28.6, 28.72, o - 0.37, o + 0.37, 'sheet')
