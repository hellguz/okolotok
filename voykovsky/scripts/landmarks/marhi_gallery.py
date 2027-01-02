"""Former sculpture workshop, today the VKhUTEMAS gallery, with the entrance of the workshops and the things that stand in the yard before it; measured in the yard photo of um.mos.ru 16556605fc2634"""
import math
from kit import Landmark
from marhi_frame import face, looks, opening, pedestal, sheets
from marhi_kit import finish_all, octagon
from marhi_yard import add_lamp

ground, top = 11.2, 17.3
line = [[-6.0, -35.05], [1.27, -35.15], [4.14, -32.74], [6.1, -34.72], [4.99, -35.58], [8.58, -39.01], [9.75, -37.76], [11.73, -39.75], [11.06, -40.6], [18.9, -41.6], [19.25, -41.0], [21.2, -43.3], [21.2, -52.6]]
blocks = ([[1.27, -35.15], [4.14, -32.74], [6.1, -34.72], [3.2, -37.2]], [[8.58, -39.01], [9.75, -37.76], [11.73, -39.75], [10.4, -41.1]], [[18.75, -41.9], [19.25, -41.0], [21.2, -43.3], [20.0, -44.6]])
stair_front = [[round(-4.6586 + 4.3 * (0.575 * math.sin(a) + 0.818 * math.cos(a)), 3), round(-47.2525 + 4.3 * (0.575 * math.cos(a) - 0.818 * math.sin(a)), 3)] for a in (math.radians(k * 10 - 60) for k in range(13))]
skylight = (15.2, -49.0)
joints = [12.1, 13.0, 13.9, 14.8, 15.7, 16.6]


def marhi_gallery():
    t = Landmark('marhi-gallery', 'Галерея ВХУТЕМАС', [0, 0], 0, [1, 0], [15518318])
    finish_all(t, looks)
    t.window('hall', 'brown', [[0.12, 2, 1, 1, 'glass'], [0.4, 2, 1, 1, 'glass'], [0.48, 2, 1, 1, 'glass']], 'empty', frame=0.08, leaf=0.05, transom=0.08)
    t.window('hall-door', 'brown', [[0.66, 2, 2, 2, 'glass'], [0.34, 2, 2, 1, 'glass']], 'empty', frame=0.08, leaf=0.06, bar=0.035, transom=0.1)
    t.window('entrance', 'black', [[0.74, 2, 2, 3, 'glass'], [0.26, 2, 2, 1, 'glass']], 'stairs', frame=0.09, leaf=0.07, bar=0.035, transom=0.1)
    add_link(t)
    for a, b in ((1, 2), (2, 3), (3, 4), (5, 6), (6, 7), (7, 8), (9, 10)):
        add_block_side(t, line[a], line[b])
    add_porch(t)
    add_hall(t)
    add_board_side(t)
    add_street_side(t)
    add_lab_door(t)
    g = t.front([0, 0], [60, 0])
    cornice = [*line[:-1], [21.2, -52.0]]
    g.add('cornice', path=cornice, shape=[[0, 16.78], [0.08, 16.82], [0.14, 16.95], [0.34, 17.02], [0.34, 17.2], [0.4, 17.24], [0.4, 17.36], [0, 17.42]], finish='trimGold')
    g.add('cornice', path=cornice, shape=[[0.38, 17.34], [0.45, 17.33], [0.45, 17.39], [0, 17.46]], finish='dark')
    roof = [[-6, -41.8], [-2, -48], [1, -50.7], [21.15, -50.7], *line[11::-1]]
    open_roof = [roof[0], *stair_front, *roof[2:]]
    x, z = skylight
    hole = [[x + math.cos(k / 24 * math.tau) * 1.9, z + math.sin(k / 24 * math.tau) * 1.9] for k in range(24)]
    g.add('slab', outline=open_roof, holes=[hole], y=[top - 0.15, top + 0.08], finish='sheet')
    add_skylight(g, x, top + 0.08, z)
    for ring in blocks:
        add_cap(g, ring)
    t.mass(roof, ground - 1, top, [[[x, z, top] for x, z in roof]])
    add_yard_things(t)
    return t


def add_wall(t, f, items, a=0, b=None, reveal=0.3, d=0):
    """Wall with deep horizontal joints above a stone foot"""
    b = f.width if b is None else b
    f.holes(items, 'gold', ground + 0.65, 16.95, a, b, reveal, 'trimGold', joints=joints, d=d)
    f.box(a, b, ground - 0.8, ground + 0.66, -0.3 + d, 0.05 + d, 'foot')
    sheets(f, items, d, 'foot')


def add_link(t):
    """Low wall between the long wing and the first block"""
    f = face(t, line[0], line[1])
    add_wall(t, f, [opening(t, 1.2, 3.4, 13.1, 15.6), opening(t, 4.0, 6.2, 13.1, 15.6)])


def add_block_side(t, a, b):
    add_wall(t, face(t, a, b), [])


def add_porch(t):
    """Recess of the main entrance between two blocks: dark glazed door under a flat ceiling, three steps"""
    a, b = line[4], line[5]
    f = face(t, a, b)
    f.holes([[2.55, 1.75, ground + 0.45, 15.0, 'entrance', 0], [4.15, 0.9, ground + 0.45, 15.0, 'entrance', 0]], 'gold', ground - 0.5, 15.6, 0, f.width, 0.4, 'trimGold', d=-1.1)
    f.add('slab', outline=[[0, -1.1], [f.width, -1.1], [f.width, 0.02], [0, 0.02]], y=[15.55, 15.75], finish='gold')
    f.box(0, f.width, 15.55, 16.95, -0.3, 0, 'gold')
    for u, flip in ((0, 1), (f.width, -1)):
        f.box(min(u, u + flip * 0.3), max(u, u + flip * 0.3), ground - 0.5, 15.6, -1.1, 0, 'gold')
    for k in range(3):
        f.box(0.3, f.width - 0.3, ground - 0.3, ground + 0.45 - 0.15 * k, -1.1, -0.15 + 0.33 * k, 'step')
    for u, tall in ((1.1, 15.0), (1.35, 15.0)):
        f.box(u - 0.03, u + 0.03, ground + 0.45, tall, -1.1, -1.06, 'trimGold')
    side = face(t, line[2], line[3])
    side.add_sign(1.55, 13.25, [0.95, 0.62], 0.03, plaque())


def plaque():
    rows = ('МОСКОВСКИЙ', 'АРХИТЕКТУРНЫЙ ИНСТИТУТ', 'государственная академия', 'КОРПУС 2')
    return [['r', 0, 0, 1, 1, '#5d2d26'], ['r', 0.02, 0.03, 0.98, 0.97, '#6c372e'], *(['t', text, 0.5, 0.76 - 0.2 * i, 0.1, '#d8b98a', 'serif', 'c', 0.9] for i, text in enumerate(rows))]


def add_hall(t):
    """High glazing of the exhibition hall, brown posts between pale piers"""
    f = face(t, line[8], line[9])
    edges = [0.35, 2.15, 4.35, 6.55]
    items = [[u + (w - u) / 2, w - u, 11.95, 15.85, 'hall', 0] for u, w in zip(edges, [*(e - 0.16 for e in edges[1:]), f.width - 0.15])]
    add_wall(t, f, items, reveal=0.32)
    for u in edges[1:]:
        f.box(u - 0.17, u + 0.01, 11.95, 15.85, -0.3, -0.06, 'brown')


def add_board_side(t):
    """Corner block with the name board"""
    f = face(t, line[10], line[11])
    item = [1.55, 0.95, 13.1, 14.95, 'hall', 0]
    f.holes([item], 'gold', ground + 0.65, 16.95, 0, f.width, 0.25, 'trimGold', joints=joints)
    f.box(-0.03, f.width + 0.03, ground - 0.8, ground + 0.66, -0.3, 0.05, 'foot')
    f.add('box', min=[0.5, 15.1, 0.03], max=[2.62, 16.3, 0.09], finish='white')
    rows = (('VKHUTEMAS', 0.76, 0.16, '#55565a', 'sans'), ('ГАЛЕРЕЯ', 0.53, 0.17, '#1b1b1d', 'mont'), ('GALLERY', 0.31, 0.16, '#55565a', 'sans'), ('ВХУТЕМАС', 0.08, 0.17, '#1b1b1d', 'mont'))
    f.add_sign(1.56, 15.7, [2.1, 1.18], 0.095, [['r', 0, 0, 1, 1, '#e9e8e3'], *(['t', text, 0.5, y, tall, colour, font, 'c', 0.92] for text, y, tall, colour, font in rows)])


def add_street_side(t):
    """Glazed doors of the gallery towards the stair tower"""
    f = face(t, line[11], line[12])
    items = [[u, w, 11.95, 15.5, 'hall-door', 0] for u, w in ((1.25, 1.45), (3.45, 1.35), (5.55, 1.2))]
    add_wall(t, f, items)


def add_lab_door(t):
    """Entrance of the photo laboratory at the foot of the stair tower, with its boards"""
    f = face(t, [21.0, -52.6], [24.0, -52.6])
    f.holes([[0.78, 0.95, 12.3, 15.35, None, 0]], 'gold', 11.3, 16.5, 0, 1.5, 0.9, 'trimGold', joints=[12.6, 13.5, 14.4, 15.3, 16.2])
    f.box(0.3, 1.26, 12.3, 15.35, -1.0, -0.88, 'black')
    f.add('window', rect=[0.32, 1.24, 12.3, 14.5], d=-0.84, style='entrance')
    f.add('box', min=[0.31, 14.55, -0.5], max=[1.25, 15.33, -0.42], finish='black')
    f.add_sign(0.78, 14.94, [0.92, 0.76], -0.41, [['r', 0, 0, 1, 1, '#1c1b1e'], ['r', 0.05, 0.36, 0.48, 0.86, '#e8e7e4'], ['t', 'F', 0.27, 0.42, 0.38, '#1c1b1e', 'mont', 'c', 1], ['t', 'L', 0.72, 0.42, 0.38, '#e8e7e4', 'mont', 'c', 1], ['r', 0.06, 0.18, 0.94, 0.22, '#8b8a8c']])
    f.box(1.5, 3.05, 11.3, 12.3, -0.5, 0.12, 'foot')
    pedestal(f, 2.28, 1.56, 0.12, 12.3, 16.3, 'gold', 0, [12.8, 13.7, 14.6, 15.5])
    side = face(t, [24.0, -52.6], [24.0, -54.4])
    side.holes([], 'gold', 11.3, 16.3, 0, side.width, 0.1, 'trimGold', joints=[12.8, 13.7, 14.6, 15.5])
    f.box(0, 3.05, 16.3, 16.42, -0.4, 0.2, 'trimGold')
    f.box(0, 3.1, 16.42, 16.47, -0.4, 0.26, 'dark')
    f.add('box', min=[1.56, 14.1, 0.13], max=[2.96, 15.25, 0.19], finish='black')
    f.add_sign(2.26, 14.675, [1.36, 1.1], 0.195, [['r', 0, 0, 1, 1, '#1b1b1f'], ['t', 'FOTOLAB', 0.5, 0.4, 0.24, '#f0a31c', 'mont', 'c', 0.84], ['r', 0.1, 0.7, 0.6, 0.72, '#b9b9bb'], ['r', 0.55, 0.31, 0.92, 0.33, '#b9b9bb']])
    f.add_sign(1.86, 13.35, [0.5, 0.78], 0.15, [['r', 0, 0, 1, 1, '#e6e8ea'], ['r', 0.42, 0.66, 0.96, 0.97, '#2b55a8'], ['t', '1', 0.7, 0.7, 0.2, '#eef0f2', 'mont', 'c', 1], *(['r', 0.1, 0.5 - 0.09 * k, 0.8 - 0.1 * (k % 2), 0.525 - 0.09 * k, '#80868e'] for k in range(5))])
    f.add_sign(2.6, 13.5, [0.68, 0.5], 0.15, [['r', 0, 0, 1, 1, '#e8b617'], ['t', 'FOTOLAB', 0.55, 0.72, 0.14, '#2a2620', 'mont', 'c', 0.7], *(['r', 0.15, 0.55 - 0.12 * k, 0.85, 0.59 - 0.12 * k, '#5a4a1c'] for k in range(4))])
    for k in range(2):
        f.box(0.1, 3.0, 11.4, 12.28 - 0.15 * k, -0.9, 0.5 + 0.35 * k, 'step')


def add_cap(g, ring):
    """Hollow sheet-metal hood on a block"""
    middle = [sum(p[i] for p in ring) / len(ring) for i in (0, 1)]
    steps = ((1.14, 17.4), (1.14, 17.47), (1.0, 17.6), (0.93, 17.8), (0.9, 18.08), (0.94, 18.12), (0.94, 18.2))
    rows = [[[middle[0] + (x - middle[0]) * s, y, middle[1] + (z - middle[1]) * s] for x, z in ring] for s, y in steps]
    for low, high in zip(rows, rows[1:]):
        for i in range(len(ring)):
            k = (i + 1) % len(ring)
            g.add('plane', points=[low[i], low[k], high[k], high[i]], finish='hood')
    g.add('slab', outline=[[u, d] for u, _, d in rows[-1]][::-1], y=[18.14, 18.21], finish='hood')


def add_skylight(g, x, y, z):
    """Glass cone over the octagon of the former sculpture workshop, on a low curb"""
    g.add('turned', at=[x, y, z], shape=[[2.0, 0], [2.0, 0.14], [1.9, 0.18]], sides=24, finish='hood')
    g.add('turned', at=[x, y, z], shape=[[1.92, 0.16], [0.22, 0.84]], sides=24, finish='glassRoof')
    g.add('turned', at=[x, y, z], shape=[[0.24, 0.82], [0.24, 0.88], [0, 0.92]], sides=12, finish='hood')
    for k in range(24):
        c, s = math.cos(k / 24 * math.tau), math.sin(k / 24 * math.tau)
        g.add('bar', path=[[x + c * 1.92, y + 0.18, z + s * 1.92], [x + c * 0.23, y + 0.86, z + s * 0.23]], radius=0.02, sides=4, finish='rust')


def add_yard_things(t):
    """Half balls of concrete, slatted benches round the young tree, two lamps"""
    g = t.front([0, 0], [60, 0])
    for x, z, y in ((26.9, -23.8, 11.3), (27.6, -24.2, 11.3), (28.4, -24.6, 11.28), (28.9, -25.3, 11.3), (29.4, -26.2, 11.3), (29.4, -27.4, 11.32), (29.15, -28.6, 11.35), (29.0, -30.05, 11.4), (28.9, -31.7, 11.45), (21.4, -22.6, 11.3), (22.7, -22.7, 11.3), (23.8, -22.6, 11.3), (25.4, -22.5, 11.3), (26.45, -22.5, 11.3)):
        shape = [[math.cos(k / 8 * math.pi / 2) * 0.25, math.sin(k / 8 * math.pi / 2) * 0.25] for k in range(9)]
        g.add('turned', at=[x, y - 0.1, z], shape=[[0.25, 0], *([r, h + 0.1] for r, h in shape)], sides=20, finish='concrete')
        t.solids.append(octagon(x, z, 0.25, 0.2))
    for x, z, side, y in ((19.8, -28.8, 1, 11.45), (21.9, -40.5, -1, 11.7)):
        add_lamp(t, x, z, side, y)
    for points in (((16.9, -31.2), (18.6, -30.6), (20.2, -31.4), (21.3, -33.0), (21.7, -34.9)), ((19.6, -36.0), (19.9, -38.0), (19.0, -39.6)), ((15.0, -33.6), (15.4, -35.6), (16.6, -37.0))):
        for (x0, z0), (x1, z1) in zip(points, points[1:]):
            add_bench(t, face(t, [x0, z0], [x1, z1]), 11.5)


def add_bench(t, f, y):
    """Bench of upright slats on dark feet"""
    for u in (0.3, f.width - 0.3):
        f.box(u - 0.05, u + 0.05, y - 0.1, y + 0.36, -0.25, 0.25, 'black')
    count = round(f.width / 0.085)
    for i in range(count):
        u = f.width * (i + 0.5) / count
        f.box(u - 0.022, u + 0.022, y + 0.36, y + 0.46, -0.3, 0.3, 'slats')
    (x0, z0), (x1, z1) = f.a, f.b
    along = [(x1 - x0) / f.width * 0.3, (z1 - z0) / f.width * 0.3]
    t.solids.append([[x0 - along[1], z0 + along[0]], [x0 + along[1], z0 - along[0]], [x1 + along[1], z1 - along[0]], [x1 - along[1], z1 + along[0]]])
