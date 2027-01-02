"""Haus der Weimarer Republik: old coach house from photos and LoD2, new part behind it from LoD2, OSM and the aerial photo"""
import math
from kit import Landmark, arch, belt, crown
from theatre import t_plane

doors = [-3.53, 0, 3.53]
spring, half = 3.1, 0.83


def republic():
    t = Landmark('haus-der-weimarer-republik', 'Haus der Weimarer Republik', [35.3, -16.04], 5.45, [0.4224, 0.9064], [148460097, 1244561979, 1244561984])
    add_looks(t)
    add_front(t)
    add_gable(t)
    add_wings(t)
    add_hall(t)
    add_new_house(t)
    add_masses(t)
    return t


def add_looks(t):
    t.finish('wall', 'plaster', '#f6c294')
    t.finish('cream', 'plaster', '#f6e8c9')
    t.finish('frame', 'frame', '#f1f0ea')
    t.finish('blue', 'frame', '#c9d4d6')
    t.finish('sheet', 'roofMetal', '#5d646b')
    t.finish('light', 'roofMetal', '#a9babd')
    t.finish('gutter', 'metal', '#5b5f60')
    t.finish('lantern', 'metal', '#2f4a44')
    t.finish('foot', 'plaster', '#9a9890')
    t.finish('concrete', 'plaster', '#d9d9d4')
    t.finish('dark', 'metal', '#4a4d4f')
    t.finish('handle', 'metal', '#6a5a3c')
    t.window('door', 'frame', [[0.72, 2, 1, 1, 'panel'], [2.25, 2, 3, 6, 'glass']], 'shop', frame=0.07, leaf=0.085, bar=0.026, transom=0.09, fan=dict(rays=9, rings=[0.42]))
    t.window('arched', 'frame', [[0.7, 2, 3, 2, 'glass'], [1.6, 2, 3, 4, 'glass']], 'shop', frame=0.07, leaf=0.05, bar=0.026, transom=0.08, fan=dict(rays=9, rings=[0.42]))
    t.window('round', 'frame', [], 'empty', frame=0.06)
    t.window('glazed', 'dark', [[1, 1, 1, 1, 'glass']], 'office', frame=0.07, leaf=0.02)


def add_front(t):
    f = t.front([-6, 0], [6, 0])
    items = [[m, half * 2 + 0.06, 0.04, spring + half + 0.03, 'door', half + 0.03] for m in doors]
    f.holes(items, 'wall', -1, 5.2, -6, 6, 0.32, 'cream')
    add_arcade(f, items, -6, 6)
    for m in doors:
        for side in (-1, 1):
            f.add('bar', path=[[f.u(m) + side * 0.045, 1.05, -0.2], [f.u(m) + side * 0.045, 1.2, -0.2]], radius=0.014, finish='handle')
        f.box(m - 0.95, m + 0.95, -0.2, 0.04, -0.3, 0.14, 'foot')
    f.box(-6, 6, 4.83, 5.32, -0.05, 0.03, 'cream')
    f.add('letters', text='HAUS DER WEIMARER REPUBLIK', rect=[f.u(-2.28), f.u(2.28), 4.95, 5.21], d=[0.03, 0.065], colour='#85898c')
    for side in (-1, 1):
        add_lantern(f, side * 5.62, 3.62)


def add_arcade(f, items, a, b):
    """Archivolts on a band that runs from arch to arch, and a pale foot"""
    for item in items:
        m, _, _, top, _, rise = item
        ring = arch([*f.span(m - rise, m + rise), top - rise, top], rise)
        f.add('trim', path=ring[::-1], shape=[[0, 0], [0, 0.05], [0.13, 0.05], [0.14, 0.08], [0.28, 0.08], [0.3, 0.12], [0.42, 0.12], [0.44, 0]], finish='cream')
    edges = [a, *[m + side * (rise + 0.0) for m, _, _, _, _, rise in items for side in (-1, 1)], b]
    for left, right in zip(edges[::2], edges[1::2]):
        f.ledge(left, right, [[0, spring - 0.38], [0.04, spring - 0.36], [0.04, spring - 0.2], [0.07, spring - 0.18], [0.07, spring - 0.12], [0.14, spring - 0.05], [0.14, spring], [0, spring + 0.02]], 'cream')
        f.box(left, right, -1, 0.7, -0.1, 0.045, 'cream')


def add_lantern(f, m, y):
    """Large wall lantern with a white cylinder below a green cap"""
    u, d = f.u(m), 0.55
    f.add('bar', path=[[u, y - 0.42, 0], [u, y - 0.5, 0.25], [u, y - 0.36, d]], radius=0.028, finish='lantern')
    f.add('ball', at=[u, y - 0.42, 0.03], size=[0.08, 0.13, 0.03], finish='lantern')
    f.add('turned', at=[u, y - 0.42, d], shape=[[0.03, 0], [0.08, 0.04], [0.19, 0.12], [0.19, 0.17]], sides=12, finish='lantern')
    f.add('turned', at=[u, y - 0.24, d], shape=[[0.02, 0], [0.13, 0], [0.13, 0.44], [0.02, 0.44]], sides=14, finish='frame')
    f.add('lamp', at=[u, y - 0.02, d], size=[0.26, 0.46, 0.26], height=y, colour='#fff1d8')
    for k in range(4):
        x, z = (0.165 if k % 2 else -0.165), (0.165 if k > 1 else -0.165)
        f.add('bar', path=[[u + x, y - 0.26, d + z], [u + x, y + 0.22, d + z]], radius=0.013, sides=4, finish='lantern')
    f.add('turned', at=[u, y + 0.2, d], shape=[[0.27, 0], [0.28, 0.05], [0.2, 0.13], [0.15, 0.15], [0.15, 0.24], [0.1, 0.31], [0.03, 0.35], [0.02, 0.45]], sides=12, finish='lantern')


def add_gable(t):
    f = t.front([-7.1, 0], [7.1, 0])
    top, slope = 9.2, 0.42
    y = 6.65
    u = f.u
    outline = [[u(-6), 5.2], [u(6), 5.2], [u(6), top - 6 * slope - 0.1], [u(0), top - 0.1], [u(-6), top - 6 * slope - 0.1]]
    hole = arch([u(0) - 0.5, u(0) + 0.5, y - 0.5, y + 0.5], 1)
    f.add('wall', outline=outline, holes=[hole], reveal=0.25, finish='wall')
    f.add('window', rect=[u(0) - 0.5, u(0) + 0.5, y - 0.5, y + 0.5], d=-0.2, style='round', rise=1)
    for k in range(3):
        a = k / 3 * math.pi + math.pi / 2
        f.add('bar', path=[[u(0) - math.cos(a) * 0.46, y - math.sin(a) * 0.46, -0.17], [u(0) + math.cos(a) * 0.46, y + math.sin(a) * 0.46, -0.17]], radius=0.016, sides=4, finish='frame')
    f.add('bar', path=[[u(0) + math.cos(k / 16 * math.tau) * 0.2, y + math.sin(k / 16 * math.tau) * 0.2, -0.17] for k in range(17)], radius=0.016, sides=4, finish='frame')
    ring = [[u(0) + math.cos(k / 32 * math.tau) * 0.5, y + math.sin(k / 32 * math.tau) * 0.5] for k in range(32)]
    f.add('trim', path=ring[::-1], shape=[[0, -0.02], [0, 0.03], [0.1, 0.05], [0.12, 0.1], [0.24, 0.1], [0.32, 0.05], [0.33, 0]], isClosed=True, finish='cream')
    line = [[u(-7.1), top - 7.1 * slope], [u(0), top], [u(7.1), top - 7.1 * slope]]
    f.add('trim', path=line, shape=[[-0.62, 0], [-0.6, 0.06], [-0.44, 0.08], [-0.4, 0.2], [-0.28, 0.26], [-0.26, 0.5], [-0.08, 0.54], [-0.04, 0.6], [-0.04, 0]], finish='cream')
    f.add('trim', path=line, shape=[[-0.07, 0.58], [-0.07, 0.68], [0.04, 0.68], [0.04, -0.2]], finish='sheet')


def add_wings(t):
    top = 5.35
    for a, b, d, middles in ((-14.8, -6, -0.85, (-11.6, -7.9)), (6, 14.1, -0.95, (7.9, 11.5))):
        f = t.front([a, d], [b, d])
        items = [[m, 1.62, 0.8, spring + 0.81, 'arched', 0.81] for m in middles]
        f.holes(items, 'wall', -1, top, a, b, 0.28, 'cream')
        add_arcade(f, items, a, b)
        for item in items:
            f.box(item[0] - 0.81, item[0] + 0.81, -1, 0.7, -0.1, 0.045, 'cream')
            f.sill(item, 'cream', over=0.04, out=0.1)
        f.ledge(a, b, crown(top - 0.42, 0.42, 0.42), 'cream', wrap=0.6)
        f.ledge(a, b, [[0.42, top - 0.02], [0.47, top - 0.02], [0.47, top + 0.05], [0, top + 0.07]], 'gutter', wrap=0.6)
    # sides and backs of the wings
    left = t.front([-14.8, -9.5], [-14.8, -0.85])
    left.holes([[-5.2, 1.62, 0.8, spring + 0.81, 'arched', 0.81]], 'wall', -2, top, -9.5, -0.85, 0.28, 'cream')
    right = t.front([14.1, -0.95], [12.6, -17.9])
    items = [[m, 1.62, 0.8, spring + 0.81, 'arched', 0.81] for m in (-4.6, -9.6, -14.2)]
    right.holes(items, 'wall', 0.3, top, -17.9, -0.95, 0.28, 'cream')
    back = t.front([12.6, -17.9], [6, -18])
    more = [[m, 1.62, 0.8, spring + 0.81, 'arched', 0.81] for m in (11, 7.8)]
    back.holes(more, 'wall', 0.3, top, 6, 12.6, 0.28, 'cream')
    for front, holes, a, b in ((left, [], -9.5, -0.85), (right, items, -17.9, -0.95), (back, more, 6, 12.6)):
        for item in holes:
            m, _, _, head, _, rise = item
            front.add('trim', path=arch([*front.span(m - rise, m + rise), head - rise, head], rise)[::-1], shape=[[0, 0], [0, 0.05], [0.14, 0.08], [0.3, 0.1], [0.4, 0.1], [0.42, 0]], finish='cream')
        front.box(a, b, -3, 0.35, -0.1, 0.05, 'foot')
        front.ledge(a, b, crown(top - 0.42, 0.42, 0.42), 'cream')
        front.ledge(a, b, [[0.42, top - 0.02], [0.47, top - 0.02], [0.47, top + 0.05], [0, top + 0.07]], 'gutter')
    rear = t.front([-7, -9.5], [-14.8, -9.5])
    rear.holes([], 'wall', -2, top, -14.8, -7, 0.1, 'wall')
    f = t.front([-20, 0], [20, 0])
    for ring in ([[-14.9, -0.8], [-6, -0.8], [-6, -9.6], [-14.9, -9.6]], [[6, -0.9], [14.2, -0.9], [12.7, -18], [6, -18]]):
        f.add('slab', outline=[[f.u(x), d] for x, d in ring], y=[top, top + 0.09], finish='sheet')


def add_hall(t):
    low, top, slope = 6.2, 9.24, 0.42
    f = t.front([-20, 0], [20, 0])
    for side in (-1, 1):
        edge = side * 7.05
        t_plane(f, [[edge, top - 7.05 * slope, 0.66], [edge, top - 7.05 * slope, -28.6], [0, top, -28.6], [0, top, 0.66]], 'sheet')
        for k in range(1, 48):
            # standing seams
            d = 0.66 - k * 0.61
            f.add('bar', path=[[f.u(edge), top - 7.05 * slope + 0.02, d], [f.u(0), top + 0.02, d]], radius=0.014, sides=4, finish='sheet')
        a, b = [side * 6.4, -28.2], [side * 6.4, -0.85]
        wall = t.front(a, b) if side < 0 else t.front(b, a)
        items = [[m, 1.62, 0.8, spring + 0.81, 'arched', 0.81] for m in ((-12.4, -16.2, -20, -23.8) if side < 0 else (-20.6, -24.4))]
        wall.holes(items, 'wall', -0.4, low + 0.2, -28.2, -0.85, 0.28, 'cream')
        wall.box(-28.2, -0.85, -3, -0.4, -0.1, 0.05, 'foot')
        for m, _, _, head, _, rise in items:
            wall.add('trim', path=arch([*wall.span(m - rise, m + rise), head - rise, head], rise)[::-1], shape=[[0, 0], [0, 0.05], [0.14, 0.08], [0.3, 0.1], [0.4, 0.1], [0.42, 0]], finish='cream')
        wall.ledge(-28.2, -0.85, crown(5.85, 0.4, 0.55), 'cream')
        wall.ledge(-28.2, 0.6, [[0.6, 6.18], [0.72, 6.18], [0.74, 6.3], [0.6, 6.3]], 'gutter')
        # small return walls of the front
        r = t.front([-6, -0.9], [-6, 0]) if side < 0 else t.front([6, 0], [6, -0.9])
        r.holes([], 'wall', -1, 6.7, -0.9, 0, 0.1, 'wall')
        r.box(-0.9, 0, -1, 0.7, -0.1, 0.045, 'cream')
        r.box(-0.9, 0, 4.83, 5.32, -0.05, 0.03, 'cream')
        # glazed strip on the ridge
        half = 2.6
        y = lambda x: top - abs(x) * slope + 0.3
        t_plane(f, [[side * half, y(half), -7.6], [side * half, y(half), -24.4], [0, y(0), -24.4], [0, y(0), -7.6]], 'light')
        for k in range(17):
            d = -7.6 - k * 1.05
            f.add('bar', path=[[f.u(side * half), y(half) + 0.02, d], [f.u(0), y(0) + 0.02, d]], radius=0.03, sides=4, finish='gutter')
        edge = t.front([side * half, -24.4], [side * half, -7.6]) if side < 0 else t.front([half, -7.6], [half, -24.4])
        edge.box(-24.4, -7.6, y(half) - 0.4, y(half) + 0.03, -0.1, 0.03, 'gutter')
    for d in (-7.6, -24.4):
        f.add('prism', outline=[[f.u(-2.6), top - 1.2], [f.u(2.6), top - 1.2], [f.u(2.6), top - 0.79], [f.u(0), top + 0.32], [f.u(-2.6), top - 0.79]], d=[d - 0.03, d + 0.03], finish='gutter')
    back = t.front([6.4, -28.2], [-6.4, -28.2])
    u = back.u
    back.add('wall', outline=[[u(6.4), -3], [u(-6.4), -3], [u(-6.4), 6.5], [u(0), 9.15], [u(6.4), 6.5]], reveal=0.1, finish='wall')


def add_new_house(t):
    """Glass storey below a pale closed block; the places of its openings are a guess"""
    low, middle, top = -2.6, 1.73, 9.97
    corners = [[-15.66, -32.43], [7.44, -31.52], [7.86, -41.93], [-15.25, -42.85]]
    openings = [[(-12.2, 2.4, 3.2, 8.2), (4.9, 2.0, 3.2, 8.2)], [(-35.2, 3.4, 3.1, 5.3), (-38.6, 2.2, 6.4, 8.4)], [(-10.5, 6.2, 2.9, 5.4), (0.5, 2.2, 2.9, 8.4), (4.2, 2.2, 2.9, 8.4)], [(-36.8, 4.2, 3.1, 8.3)]]
    for a, b, holes in zip(corners, corners[1:] + corners[:1], openings):
        f = t.front(a, b)
        s, e = a[f.axis], b[f.axis]
        items = [[m, w, y0, y1, 'glazed', 0] for m, w, y0, y1 in holes]
        f.holes(items, 'concrete', middle, top, s, e, 0.4, 'concrete')
        width = f.width
        count = round(width / 1.9)
        f.add('wall', outline=[[0, low - 1], [width, low - 1], [width, low + 0.15], [0, low + 0.15]], d=-0.35, reveal=0.1, finish='foot')
        for k in range(count):
            f.add('window', rect=[0.35 + k * (width - 0.7) / count, 0.35 + (k + 1) * (width - 0.7) / count, low + 0.15, middle], d=-0.42, style='glazed')
        f.add('box', min=[-0.02, top, -0.35], max=[width + 0.02, top + 0.06, 0.03], finish='light')
    f = t.front([-20, 0], [20, 0])
    f.add('slab', outline=[[f.u(x), d] for x, d in corners], y=[middle - 0.3, middle], finish='concrete')
    f.add('slab', outline=[[f.u(x), d] for x, d in corners], y=[top - 0.7, top - 0.6], finish='foot')
    inner = [[-15.3, -32.8], [7.1, -31.9], [7.5, -41.55], [-14.9, -42.5]]
    for a, b in zip(inner, inner[1:] + inner[:1]):
        # inner side of the parapet
        g = t.front(b, a)
        g.add('wall', outline=[[0, top - 0.6], [g.width, top - 0.6], [g.width, top], [0, top]], reveal=0.05, finish='concrete')
    for x, d, w, l, h in ((-9, -38, 2.4, 6, 1.3), (-2.5, -36.3, 1.6, 3.4, 1.0), (3, -38.5, 2.2, 3, 1.2)):
        f.add('box', min=[f.u(x - l / 2), top - 0.6, d - w / 2], max=[f.u(x + l / 2), top - 0.6 + h, d + w / 2], finish='light')
    # glazed link to the old hall
    for a, b in (([-6.33, -32], [-6.2, -28]), ([4.6, -28], [4.46, -31.7])):
        g = t.front(a, b)
        for y0, y1 in ((low + 0.1, 1.5), (1.7, 5.4), (5.6, 9.1)):
            for k in range(2):
                g.add('window', rect=[0.05 + k * (g.width - 0.1) / 2, 0.05 + (k + 1) * (g.width - 0.1) / 2, y0, y1], d=-0.05, style='glazed')
        for y in (low - 1, 1.5, 5.4, 9.1):
            g.add('box', min=[0, y, -0.12], max=[g.width, y + (1.1 if y < 0 else 0.2), 0], finish='dark')
    f.add('slab', outline=[[f.u(-6.4), -28.1], [f.u(4.65), -28.1], [f.u(4.5), -31.8], [f.u(-6.4), -32.2]], y=[9.3, 9.4], finish='foot')
    face = t.front([-6.3, -28.15], [4.6, -28.15])
    u = face.u
    face.add('wall', outline=[[u(-6.3), 6.3], [u(-6.3), 9.3], [u(4.6), 9.3], [u(4.6), 7.2], [u(0), 9.1]], reveal=0.05, finish='foot')


def add_masses(t):
    gable = [[[side * 7, 6.25, 0.6], [side * 7, 6.25, -28.6], [0, 9.2, -28.6], [0, 9.2, 0.6]] for side in (-1, 1)]
    roof = [[[u, d, y] for u, y, d in piece] for piece in gable]
    t.mass([[-6, -0.5], [6, -0.5], [6.1, -28], [-6.1, -28]], -3, 6.2, roof)
    flat = lambda ring, y: [[[u, d, y] for u, d in ring]]
    for ring, y in (([[-14.4, -1.3], [-6, -1.3], [-6, -9.2], [-14.4, -9.2]], 5.35), ([[6, -1.4], [13.7, -1.4], [12.2, -17.5], [6, -17.5]], 5.35), ([[-15.2, -32.9], [7, -32], [7.4, -41.5], [-14.8, -42.4]], 9.4), ([[-6, -28], [4.4, -28], [4.4, -32], [-6, -32]], 9.3)):
        t.mass(ring, -3, y, flat(ring, y))
