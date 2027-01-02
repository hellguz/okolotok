"""Bookshop house 11 building 4 with the majolica panel of 1898, its low annex and the low row at the back of the yard; measured in the open photo 175381268, places along the street front are metres from its left end"""
import math
from kit import Landmark
from marhi_art import glazed_brick, bookshop_figure, bookshop_panel, bookshop_plaque, bookshop_tiles
from marhi_frame import face, steel_railing
from marhi_kit import finish_all, sunk

street, south, north, back = 48.48, 47.33, 39.61, 24.44
wide, foot, eave, kink, low_eave = south - north, 9.6, 19.02, 19.18, 18.83
colours = dict(pink=('plaster', '#e6bfa2'), side=('limePlaster', '#e6b890'), cream=('plaster', '#ece4d6'), groove=('plaster', '#b98a70'), brick=('whiteBrick', '#cfc49d'), grey=('smoothStone', '#85858a'), brown=('frame', '#4f4541'),
               sheet=('roofMetal', '#767d80'), sill=('metal', '#85817b'), dark=('metal', '#2f3234'), zinc=('metal', '#a3a9ac'), iron=('metal', '#232426'), door=('frame', '#553f3a'), ochre=('limePlaster', '#c79a63'), yellow=('limePlaster', '#cdb583'), steel=('frame', '#5c5f5c'))
axes = ((0.57, 1.69, 1.16, (17.05, 18.0), (14.8, 15.8)), (3.92, 5.02, 4.46, (17.12, 18.1), (14.85, 15.84)), (5.9, 7.05, 6.45, (17.15, 18.1), (14.82, 15.8)))


def marhi_bookshop():
    return [add_house(), add_annex(), add_low_row()]


def add_house():
    t = Landmark('marhi-bookshop', 'Рождественка, 11, строение 4: «Книжная лавка архитектора»', [0, 0], 0, [1, 0], [6761758])
    finish_all(t, colours)
    t.window('house', 'brown', [[0.62, 2, 1, 1, 'glass'], [0.38, 2, 1, 1, 'glass']], 'home', frame=0.045, leaf=0.035, transom=0.05)
    t.window('shop-side', 'brown', [[0.66, 1, 1, 1, 'glass'], [0.34, 1, 1, 1, 'glass']], 'shop', frame=0.05, leaf=0.015, transom=0.06)
    t.window('shop-door', 'brown', [[0.55, 2, 1, 1, 'glass'], [0.14, 1, 1, 1, 'glass'], [0.31, 1, 1, 1, 'glass']], 'shop', frame=0.03, leaf=0.03, transom=0.05)
    t.window('planks', 'door', [[0.81, 1, 1, 1, 'panel'], [0.19, 1, 6, 1, 'panel']], 'empty', frame=0.06, leaf=0.05)
    f = face(t, [street, south], [street, north])
    add_upper_floors(f)
    add_panel(f)
    add_sign_band(f)
    add_shop_window(t, f)
    add_gate(f)
    add_eaves(f)
    add_other_sides(t)
    return t


def add_upper_floors(f):
    items = [[m, 0.68, *row, 'house', 0] for _, _, m, upper, lower in axes for row in (upper, lower)]
    f.holes(items, 'pink', 12.6, 18.9, 0, wide, 0.2, 'cream')
    for k in range(21):
        y = 14.12 + k * 0.205
        for a, b in ((0.02, 0.56), (1.7, 1.9), (3.72, 3.91), (5.03, 5.89), (7.06, 7.7)):
            f.box(a, b, y, y + 0.012, -0.02, 0.004, 'groove')
    for index, (a, b, m, upper, lower) in enumerate(axes):
        for place, lean in ((a, -0.05), (b - 0.2, 0.1)):
            for k in range(12):
                y = 14.2 + k * 0.345
                shift = lean * max(0, 2 - k) / 2 if index == 2 else 0
                f.box(place + shift, place + shift + 0.2, y, y + 0.333, -0.02, 0.07, 'cream')
        f.box(a + 0.18, b - 0.18, upper[1] + 0.06, 18.35, -0.02, 0.035, 'cream')
        f.ledge(a - 0.03, b + 0.03, [[0.06, 18.18], [0.1, 18.2], [0.13, 18.3], [0.13, 18.36], [0, 18.38]], 'cream', wrap=0.1)
        for sill, head in (upper, lower):
            f.ledge(a + 0.19, b - 0.19, [[0, sill - 0.11], [0.05, sill - 0.09], [0.1, sill - 0.04], [0.1, sill - 0.02], [0, sill]], 'cream')
            f.box(a + 0.19, b - 0.19, sill - 0.02, sill, -0.15, 0.13, 'sill')
            f.box(a + 0.27, b - 0.27, sill - 0.35, sill - 0.2, -0.02, 0.08, 'cream')
            for u in (a + 0.27, b - 0.4):
                f.box(u, u + 0.13, sill - 0.44, sill - 0.35, -0.02, 0.08, 'cream')
        f.box(a + 0.26, b - 0.26, lower[1] + 0.34, upper[0] - 0.52, -0.02, 0.05, 'cream')
        f.ledge(a + 0.19, b - 0.19, [[0, lower[1] + 0.05], [0.05, lower[1] + 0.07], [0.09, lower[1] + 0.17], [0.09, lower[1] + 0.22], [0, lower[1] + 0.25]], 'cream')
    f.box(7.35, 7.76, 13.8, 13.98, -0.02, 0.1, 'cream')
    f.ledge(5.65, wide, [[0, 13.05], [0.1, 13.07], [0.1, 13.1], [0, 13.16]], 'sheet')
    for a, b in ((0, 0.56), (1.7, 2.3), (3.3, 3.91), (5.03, 5.89), (7.06, wide)):
        f.ledge(a, b, [[0, 18.14], [0.04, 18.16], [0.06, 18.26], [0.1, 18.3], [0.1, 18.36], [0, 18.4]], 'cream')


def add_panel(f):
    """Majolica under a stepped frame with a bow above"""
    a, b, y0, y1, m = 2.03, 3.6, 14.7, 17.95, 2.815
    f.add_sign(m, (y0 + y1) / 2, [b - a, y1 - y0], 0.012, bookshop_panel())
    half = [(0.785, y0), (0.785, 17.5), (0.7, 17.5), (0.7, 17.55), (0.62, 17.6), (0.53, 17.7), (0.49, 17.82), (0.3, 17.85), (0.3, y1)]
    for side in (-1, 1):
        line = [[m + side * u, y] for u, y in half]
        cover = [*line[1:], [m + side * 0.82, y1], [m + side * 0.82, 17.5]]
        f.add('prism', outline=cover if side < 0 else cover[::-1], d=[-0.02, 0.03], finish='pink')
        for (u0, v0), (u1, v1) in zip(line, line[1:]):
            long = math.hypot(u1 - u0, v1 - v0)
            nx, ny = (v1 - v0) / long * side, -(u1 - u0) / long * side
            for inner, outer, out in ((0, 0.06, 0.06), (0.05, 0.13, 0.1)):
                ex, ey = (u1 - u0) / long * 0.03, (v1 - v0) / long * 0.03
                quad = [[u0 + nx * inner - ex, v0 + ny * inner - ey], [u1 + nx * inner + ex, v1 + ny * inner + ey], [u1 + nx * outer + ex, v1 + ny * outer + ey], [u0 + nx * outer - ex, v0 + ny * outer - ey]]
                f.add('prism', outline=quad[::-1] if side > 0 else quad, d=[-0.02, out], finish='cream')
    f.box(a - 0.13, b + 0.13, y0 - 0.11, y0 - 0.04, -0.02, 0.1, 'cream')
    f.box(a - 0.05, b + 0.05, y0 - 0.05, y0 + 0.01, -0.02, 0.06, 'cream')
    f.box(m - 0.42, m + 0.42, y1 - 0.02, y1 + 0.07, -0.02, 0.1, 'cream')
    bow = lambda r, y: [[m + r * math.cos(k / 12 * math.pi), y + 0.2 * math.sin(k / 12 * math.pi)] for k in range(13)]
    f.add('prism', outline=[[m - 0.45, y1 + 0.05], [m + 0.45, y1 + 0.05], *bow(0.45, 18.34)], d=[-0.02, 0.07], finish='cream')
    f.add('prism', outline=[*bow(0.52, 18.38), *bow(0.45, 18.32)[::-1]], d=[-0.02, 0.15], finish='cream')
    for u in (2.25, 3.4):
        f.box(u - 0.1, u + 0.1, 14.28, 14.44, 0.25, 0.37, 'iron')
        f.add('bar', path=[[u, 14.2, 0.02], [u, 14.3, 0.28]], radius=0.015, sides=5, finish='iron')


def add_sign_band(f):
    a, b = 0.35, 5.32
    f.box(a, b, 12.42, 13.95, -0.02, 0.1, 'cream')
    f.add_sign((0.95 + 4.7) / 2, 13.255, [3.75, 1.15], 0.112, bookshop_tiles())
    sunk(f, 0.93, 4.72, 12.66, 13.85, 0.1, 'cream', 0.04, 0.03)
    for side, m in ((-1, 0.67), (1, 5.0)):
        f.add_sign(m, 13.25, [0.5, 1.12], 0.112, bookshop_figure(side))
        sunk(f, m - 0.27, m + 0.27, 12.67, 13.83, 0.1, 'cream', 0.035, 0.035)
    f.box(a - 0.02, b + 0.02, 12.42, 12.66, 0, 0.14, 'cream')
    f.ledge(a - 0.05, b + 0.4, [[0.08, 13.88], [0.14, 13.9], [0.2, 13.98], [0.2, 14.06], [0, 14.1]], 'cream', wrap=0.2)
    f.add('prism', outline=[[-0.08, 14.14], [5.8, 14.14], [5.8, 14.19], [-0.08, 14.19]], d=[0, 0.78], finish='sheet')
    f.add('plane', points=[[-0.08, 14.2, 0.8], [5.8, 14.2, 0.8], [5.8, 14.3, 0], [-0.08, 14.3, 0]], finish='sheet')
    f.box(0, 0.34, 12.4, 12.64, -0.02, 0.05, 'cream')
    for u in (0.6, 5.08):
        f.box(u - 0.1, u + 0.1, 12.44, 12.53, 0.2, 0.36, 'iron')
        f.box(u - 0.015, u + 0.015, 12.5, 12.56, 0.1, 0.25, 'iron')


def add_shop_window(t, f):
    """Window of three parts that steps out of the wall between two piers of glazed brick"""
    f.holes([[2.85, 3.74, foot + 0.33, 12.42, None, 0], [6.53, 0.94, 9.68, 11.82, 'planks', 0.47]], 'brick', foot, 12.62, 0.33, wide, 0.3, 'brick')
    f.box(0, 0.34, foot, 12.42, -0.3, 0.0, 'pink')
    f.box(0, 0.34, 11.2, 11.4, -0.02, 0.04, 'cream')
    for a, b in ((0.33, 0.98), (4.72, 5.36)):
        f.box(a, b, foot + 0.24, 12.42, -0.02, 0.1, 'brick')
        f.box(a - 0.02, b + 0.02, foot - 0.3, foot + 0.25, -0.02, 0.14, 'grey')
    for a, b in ((0, 0.33), (5.36, 6.05), (7.01, wide)):
        f.box(a, b, foot - 0.3, foot + 0.2, -0.02, 0.05, 'grey')
    plan = [(0.98, -0.02), (1.8, 0.28), (3.88, 0.28), (4.72, -0.02)]
    for (u0, d0), (u1, d1) in zip(plan, plan[1:]):
        g = face(t, [street + d0, south - u0], [street + d1, south - u1])
        if d0 == d1:
            for a, b, style in ((0.07, 0.45, 'shop-side'), (0.49, 1.6, 'shop-door'), (1.64, 2.02, 'shop-side')):
                g.add('window', rect=[a, b, 9.95, 12.33], d=-0.02, style=style)
            for a in (0, 0.43, 1.58, 2.0):
                g.box(a + 0.01, a + 0.06, 9.93, 12.4, -0.08, 0.03, 'brown')
        else:
            g.add('window', rect=[0.02, g.width - 0.02, 9.95, 12.33], d=-0.02, style='shop-side')
        g.box(0, g.width, 11.5, 11.56, -0.06, 0.02, 'brown')
        g.box(0, g.width, 12.34, 12.42, -0.1, 0.05, 'brown')
        g.box(0, g.width, 9.88, 9.96, -0.1, 0.06, 'brown')
    outline = [[0.98, -0.3], [4.72, -0.3], *[[u, d + 0.03] for u, d in plan[::-1]]]
    f.add('slab', outline=outline, y=[foot - 0.3, 9.9], finish='grey')
    f.add('slab', outline=outline, y=[12.4, 12.43], finish='sill')
    for a, b, y0, y1, d in ((0.33, 0.98, 9.85, 12.42, 0.103), (4.72, 5.36, 9.85, 12.42, 0.103), (5.36, 6.05, 9.8, 11.1, 0.006), (7.01, wide, 9.8, 11.1, 0.006), (5.36, 6.05, 11.38, 12.4, 0.006), (7.01, wide, 11.38, 12.4, 0.006), (6.05, 7.01, 11.86, 12.4, 0.006)):
        f.add_sign((a + b) / 2, (y0 + y1) / 2, [b - a, y1 - y0], d, glazed_brick(b - a, y1 - y0))
    f.add_sign(5.03, 11.03, [0.4, 0.3], 0.115, bookshop_plaque())


def add_gate(f):
    """Arched door with a surround of wedge stones"""
    m, spring, inner, outer = 6.53, 11.35, 0.48, 0.76
    for k in range(9):
        a0, a1 = (k + 0.03) / 9 * math.pi, (k + 0.97) / 9 * math.pi
        far = outer + (0.07 if k == 4 else 0)
        quad = [[m + math.cos(a) * r, spring + math.sin(a) * r] for a, r in ((a0, inner), (a0, far), (a1, far), (a1, inner))]
        f.add('prism', outline=quad, d=[-0.25, 0.14 if k == 4 else 0.1], finish='cream')
    for a, b in ((5.5, m - inner + 0.03), (m + inner - 0.03, 7.5)):
        f.ledge(a, b, [[0, 11.1], [0.06, 11.1], [0.06, 11.28], [0.12, 11.32], [0.12, 11.37], [0, 11.39]], 'cream', wrap=0.06)
    f.ledge(5.4, wide, [[0, 12.4], [0.06, 12.42], [0.08, 12.55], [0.2, 12.62], [0.2, 12.66], [0, 12.7]], 'cream')
    f.ledge(5.38, wide, [[0.18, 12.65], [0.27, 12.64], [0.27, 12.69], [0, 12.78]], 'sill')
    half = [[m + math.cos(k / 12 * math.pi) * (inner + 0.01), spring + math.sin(k / 12 * math.pi) * (inner + 0.01)] for k in range(13)]
    f.add('prism', outline=[[m - inner, spring - 0.06], [m + inner, spring - 0.06], *half], d=[-0.3, -0.2], finish='door')
    for k in range(1, 9):
        u = m - inner + k * 2 * inner / 9
        f.box(u - 0.006, u + 0.006, spring - 0.06, spring + math.sqrt(inner ** 2 - (u - m) ** 2), -0.2, -0.194, 'dark')
    f.box(m - inner - 0.02, m + inner + 0.02, foot - 0.2, 9.68, -0.3, 0.12, 'grey')


def add_eaves(f):
    top = [[0, eave], [6.0, kink], [wide, low_eave]]
    for (u0, y0), (u1, y1) in zip(top, top[1:]):
        for low, high, out, finish in ((0.66, 0.2, 0.04, 'cream'), (0.24, 0.12, 0.12, 'cream'), (0.13, 0.02, 0.2, 'cream'), (0.03, -0.05, 0.34, 'dark')):
            f.add('prism', outline=[[u0, y0 - low], [u1, y1 - low], [u1, y1 - high], [u0, y0 - high]], d=[-0.1, out], finish=finish)
        f.add('plane', points=[[u0, y0 + 0.05, 0.34], [u1, y1 + 0.05, 0.34], [u1, y1 + 0.9, -12], [u0, y0 + 0.9, -12]], finish='sheet')
        f.add('plane', points=[[u1, y1 + 0.05, back - street], [u0, y0 + 0.05, back - street], [u0, y0 + 0.9, -12], [u1, y1 + 0.9, -12]], finish='sheet')
    f.box(-0.05, 0, 18.3, eave, -0.1, 0.3, 'dark')
    steel_railing(f, 0.3, 5.1, 19.1, -0.5, 0.45, 'dark', 1.0, 1)
    f.pipe(-0.1, 9.9, 19.0, 'dark', 0.16)
    f.pipe(wide + 0.06, 9.9, 18.0, 'zinc', 0.1)
    f.add('bar', path=[[wide + 0.06, 18.0, 0.1], [wide + 0.08, 18.25, 0.2], [wide + 0.16, 18.55, 0.3], [wide + 0.12, 18.75, 0.3]], radius=0.07, sides=8, finish='zinc')


def add_other_sides(t):
    """North side with its rows of small windows after photo 509140296798351 as far as 8 m from the street, the rest by eye"""
    n = face(t, [street, north], [back, north])
    rows = [[m, 0.95, s, s + 1.0, 'house', 0] for m in (2.7, 4.75, 6.8, 9.9, 13.0, 16.1, 19.2, 22.3) for s in (13.1, 14.85, 17.05)]
    n.holes(rows, 'side', foot - 0.4, low_eave, 0, n.width, 0.2, 'cream')
    w = face(t, [back, north], [back, south])
    w.holes([[m, 1.1, s, s + 1.55, 'house', 0] for m in (1.6, 3.9, 6.2) for s in (10.9, 14.3, 16.7)], 'side', foot - 0.4, eave, 0, w.width, 0.2, 'cream')
    s = face(t, [back, south], [street, south])
    s.holes([], 'side', foot - 0.4, eave, 0, s.width, 0.1, 'cream')
    for f, items in ((n, rows),):
        for item in items:
            f.box(item[0] - 0.55, item[0] + 0.55, item[2] - 0.05, item[2], -0.2, 0.06, 'sill')
        f.box(0, f.width, low_eave - 0.15, low_eave + 0.02, -0.1, 0.25, 'cream')
    ring = [[back, north], [street, north], [street, south], [back, south]]
    t.mass(ring, foot - 0.4, 19.3, [[[x, z, 19.3] for x, z in ring]])
    t.solids.append(ring)


def add_annex():
    """Low shop annex on the passage beside the bookshop, by eye"""
    t = Landmark('marhi-annex', 'Рождественка, 11, строение 10', [0, 0], 0, [1, 0], [6761757])
    finish_all(t, colours)
    t.window('annex', 'brown', [[1, 2, 1, 1, 'glass']], 'shop', frame=0.07, leaf=0.05)
    t.window('annex-door', 'door', [[0.3, 1, 1, 1, 'panel'], [0.7, 1, 1, 1, 'glass']], 'shop', frame=0.07, leaf=0.06)
    ring = [[40.54, 39.6], [40.54, 35.85], [47.93, 35.85], [47.93, 39.6]]
    f = face(t, [47.93, 39.6], [47.93, 35.85])
    f.holes([[1.9, 1.5, 10.5, 12.0, 'annex', 0]], 'ochre', foot - 0.2, 12.9, 0, f.width, 0.2, 'ochre')
    g = face(t, [47.93, 35.85], [40.54, 35.85])
    g.holes([[1.4, 1.3, 10.5, 12.0, 'annex', 0], [3.6, 1.0, 9.75, 12.0, 'annex-door', 0], [5.8, 1.3, 10.5, 12.0, 'annex', 0]], 'ochre', foot - 0.2, 12.9, 0, g.width, 0.2, 'ochre')
    face(t, [40.54, 35.85], [40.54, 39.6]).holes([], 'ochre', foot - 0.2, 12.9, 0, 3.75, 0.1, 'ochre')
    for front in (f, g):
        front.box(0, front.width, foot - 0.3, foot + 0.35, -0.1, 0.05, 'grey')
    h = t.front([0, 0], [60, 0])
    h.add('slab', outline=[[40.35, 35.6], [48.15, 35.6], [48.15, 39.6], [40.35, 39.6]], y=[12.85, 12.98], finish='dark')
    h.add('plane', points=[[48.15, 12.99, 35.6], [40.35, 12.99, 35.6], [40.35, 13.5, 39.6], [48.15, 13.5, 39.6]], finish='sheet')
    t.mass(ring, foot - 0.2, 12.95, [[[x, z, 13] for x, z in ring]])
    t.solids.append(ring)
    return t


def add_low_row():
    """Long one-storey row of stores at the back of the yards, by eye"""
    t = Landmark('marhi-low-row', 'Неглинная, 12, корпус Ж', [0, 0], 0, [1, 0], [14619262])
    finish_all(t, colours)
    t.window('store', 'steel', [[1, 2, 1, 1, 'panel']], 'empty', frame=0.07, leaf=0.05)
    t.window('small', 'brown', [[1, 2, 1, 1, 'glass']], 'home', frame=0.06, leaf=0.05)
    ring = [[-43.01, 16.4], [-43.01, 70.49], [-45.93, 70.49], [-48.45, -45.42], [-44.82, -45.42], [-44.82, -14.52], [-38.94, -14.52], [-38.94, 16.4]]
    for k, (a, b) in enumerate(zip(ring, [*ring[1:], ring[0]])):
        f = face(t, b, a)
        count = int(f.width / 4.4) if k != 2 else 0
        step = f.width / max(count, 1)
        level = [9.35 if min(a[1], b[1]) < 16 else 8.7][0]
        items = []
        for i in range(count):
            m = step * (i + 0.5)
            items += [[m - 0.7, 1.9, level + 0.15, level + 2.25, 'store', 0], [m + 1.3, 0.8, level + 1.3, level + 2.1, 'small', 0]] if i % 3 else [[m, 1.1, level + 1.0, level + 2.2, 'small', 0]]
        f.holes(items, 'yellow', 8.0, 12.3, 0, f.width, 0.15, 'yellow')
        f.box(0, f.width, 8.0, level + 0.14, -0.1, 0.05, 'grey') if not count else None
        f.ledge(0, f.width, [[0, 12.1], [0.1, 12.15], [0.1, 12.25], [0.3, 12.3], [0.3, 12.37], [0, 12.42]], 'sill')
    g = t.front([0, 0], [60, 0])
    for quad in ([[-43.01, 16.4], [-43.01, 70.49], [-45.93, 70.49], [-46.92, 16.4]], [[-38.94, -14.52], [-38.94, 16.4], [-46.92, 16.4], [-47.77, -14.52]], [[-44.82, -45.42], [-44.82, -14.52], [-47.77, -14.52], [-48.45, -45.42]]):
        g.add('plane', points=[[quad[0][0], 12.4, quad[0][1]], [quad[3][0], 13.0, quad[3][1]], [quad[2][0], 13.0, quad[2][1]], [quad[1][0], 12.4, quad[1][1]]], finish='sheet')
    t.mass(ring, 8.0, 12.4, [[[x, z, 12.5] for x, z in ring]])
    t.solids.append(ring)
    return t
