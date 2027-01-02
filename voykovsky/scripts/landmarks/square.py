"""Other houses on the square: Goethekaufhaus (photo 82538492, street photo 843503509884047 for stone, glass and blinds) and Theater-Café (photo 72059738); outlines from OSM and LoD2, heights from the surface model"""
import math
from house import add_dormer, add_stack, hang_ridge, roof_levels, roof_pieces
from kit import Landmark


def square():
    return [goethekaufhaus(), theatercafe()]


# ---------------------------------------------------------------- Goethekaufhaus

pitch, clear = 3.4, 2.62
terrace, parapet, top = 12.4, 12.9, 16.05
floors = [(4.75, 7.45), (8.85, 11.6)]
# slabs of the stone front and the joints between them
tile, joint = 0.3, 0.012


def goethekaufhaus():
    t = Landmark('goethekaufhaus', 'Goethekaufhaus', [-31.5, -17.37], 5.6, [0.9268, -0.3757], [41897796])
    t.finish('stone', 'travertine', '#e2d8c8')
    t.finish('stain', 'travertine', '#d9c7a4')
    t.finish('joint', 'plaster', '#a39a8c')
    t.finish('render', 'plaster', '#e9e9e4')
    t.finish('sign', 'plaster', '#eee9e2')
    t.finish('coping', 'roofMetal', '#6f767a')
    t.finish('deck', 'plaster', '#908f8a')
    t.finish('dark', 'metal', '#56616b')
    t.finish('floor', 'sandstone', '#aaa69d')
    t.finish('column', 'metal', '#9a9893')
    t.finish('blind', 'frame', '#689fbf')
    t.finish('stripe', 'frame', '#e4ecea')
    t.finish('awning', 'frame', '#4a97b4')
    t.window('office', 'dark', [[1, 3, 1, 1, 'glass']], 'office', frame=0.06, leaf=0.04)
    t.window('wide', 'dark', [[0.2, 1, 1, 1, 'glass'], [0.8, 1, 1, 1, 'glass']], 'office', frame=0.07, leaf=0.02, transom=0.07)
    t.window('upper', 'dark', [[0.17, 1, 1, 1, 'glass'], [0.69, 1, 1, 1, 'glass'], [0.14, 1, 1, 1, 'glass']], 'office', frame=0.07, leaf=0.02, transom=0.07)
    t.window('curved', 'dark', [[1, 1, 1, 1, 'glass']], 'office', frame=0.02, leaf=0.01)
    t.window('shop', 'dark', [[2.4, 2, 1, 1, 'glass'], [0.7, 2, 1, 1, 'glass']], 'shop', frame=0.07, leaf=0.05, transom=0.08, display='women')
    t.window('doors', 'dark', [[2.4, 4, 1, 1, 'glass'], [0.8, 4, 1, 1, 'glass']], 'shop', frame=0.08, leaf=0.06, transom=0.1)
    south, east = t.front([0, 0], [33.3, 0]), t.front([34.9, -1.6], [35.9, -19.35])
    axes = [1.7 + pitch * k for k in range(9)]
    side = [-17.6 + pitch * k for k in range(5)]
    # share of each window that its blind covers, from the photo; the first floor is open; the two at the left end reach the fourth floor
    third = [0.8, 0.82, 0.8, 0.8, 0.62, 0.6, 0.55, 0.57, 0.05]
    add_stone_front(south, 0, 33.3, axes, [[0] * 9, third], [])
    add_stone_front(east, -19.35, -1.6, side, [[0] * 5, [0.08, 0.15, 0.78, 0.9, 0.82]], side[2:4])
    add_corner(t)
    tower = t.front([0, 0], [6.75, 0])
    items = [[m, clear, 13.35, 15.15, 'upper', 0] for m in axes[:2]]
    add_tiled_wall(tower, 0, 6.75, parapet, top, items, [0.05, 0.05])
    end = t.front([6.75, 0], [6.75, -1.6])
    end.add('wall', outline=end.corners(0, -1.6, terrace, top), reveal=0.1, finish='stone')
    # fourth floor behind its terrace
    bend = [31.3, -3.6]
    a, b = t.front([6.75, -1.6], [bend[0], -1.6]), t.front([33.3, bend[1]], [34.2, -19.35])
    row = [[m, clear, 13.0, 15.3, 'upper', 0] for m in axes[2:-1]]
    add_tiled_wall(a, 6.75, bend[0], terrace, top, [*row, [29.42, 3.66, 13.0, 15.3, 'upper', 0]], [0.05] * 7)
    add_tiled_wall(b, -19.35, bend[1], terrace, top, [*[[m, clear, 13.0, 15.3, 'upper', 0] for m in side[:-1]], [-4.48, 1.66, 13.0, 15.3, 'upper', 0]], [0.05] * 5)
    a.add('slab', outline=bow(*bend, 2, a), y=[15.3, top], finish='stone')
    a.add('slab', outline=bow(*bend, 2, a), y=[terrace, 13.0], finish='stone')
    line = bow_line(*bend, 1.9)
    for start, stop in zip(line[:-1:2], line[2::2]):
        pane = t.front(start, stop)
        pane.add('window', rect=[0, pane.width, 13.0, 15.3], d=-0.05, style='curved')
    add_rear(t)
    p = t.front([0, 0], [34.9, 0])
    p.add('slab', outline=[[0, 0.05], [6.8, 0.05], [6.8, -1.55], *[[u, d + 1.6] for u, d in bow_line(31.3, -5.2, 2.07)], [34.28, -19.4], [26, -19.8], [26, -13.6], [0, -13.6]][::-1], y=[top, top + 0.09], finish='coping')
    p.add('slab', outline=[[6.7, -0.02], *bow_line(33.3, -1.6, 1.58), [35.85, -19.4], [30.5, -21.3], [6.7, -21.3]][::-1], y=[terrace - 0.1, terrace], finish='deck')
    rail = [[6.8, parapet + 0.42, -0.2], *[[u, parapet + 0.42, d] for u, d in bow_line(33.3, -1.6, 1.4)], [35.68, parapet + 0.42, -19.3]]
    p.add('bar', path=rail, radius=0.022, sides=6, finish='dark')
    for u in range(8, 33, 3):
        p.add('bar', path=[[u, parapet, -0.2], [u, parapet + 0.42, -0.2]], radius=0.016, sides=5, finish='dark')
    t.mass([[0.1, -13.5], [34, -13.5], [34, -1.7], [6.8, -1.7], [6.8, -0.1], [0.1, -0.1]], terrace, top)
    t.mass([[26, -19.3], [34, -19.3], [34, -13.5], [26, -13.5]], terrace, top)
    t.mass([[0.1, -21.3], [35.7, -19.3], [34.8, -4.6], [30.2, -4.6], [30.2, -0.1], [0.1, -0.1]], -0.5, terrace)
    t.mass([[30.2, -4.6], [34.8, -4.6], [34.8, -1.6], [33.3, -0.1], [30.2, -0.1]], 3.7, terrace)
    return t


def bow_line(u, d, r):
    """Quarter circle round the corner from the front to the right side"""
    return [[u + math.sin(k / 16 * math.pi) * r, d + math.cos(k / 16 * math.pi) * r] for k in range(9)]


def bow(u, d, r, f):
    line = [*bow_line(u, d, r), [u, d]]
    return [[f.u(p) if f.axis == 0 else p, q - f.a[1]] for p, q in line][::-1]


def add_stone_front(f, a, b, axes, covers, awnings):
    """awnings: axes of the shops whose cloth is out, over the others it is rolled up"""
    openings = [[m, clear, 0.12, 3.55, 'shop', 0] for m in axes]
    uppers = [[m, clear, s, h, 'wide', 0] for s, h in floors for m in axes]
    cut = 30.3 if f.axis == 0 else -4.6
    shut = (a, cut) if f.axis == 0 else (a, cut)
    shops = [item for item in openings if shut[0] < item[0] < shut[1]]
    add_tiled_wall(f, a, b, 3.75, parapet, uppers, [share for row in covers for share in row])
    f.holes(shops, 'stone', -0.6, 3.75, a, cut, 0.55, 'stone')
    f.add('tiles', rect=f.rect(a, cut, 0.1, 3.75), holes=[f.rect(m - w / 2, m + w / 2, s, h) for m, w, s, h, *_ in shops], size=tile, joint=joint, finish='joint')
    f.ledge(a, b, [[-0.4, parapet], [0.05, parapet], [0.05, parapet + 0.07], [-0.4, parapet + 0.07]], 'coping')
    f.ledge(a, b, [[0, 4.42], [0.06, 4.44], [0.06, 4.52], [0, 4.54]], 'stone')
    for item in shops:
        u0, u1 = f.span(item[0] - 1.55, item[0] + 1.55)
        f.add('prism', outline=[[u0, 3.52], [u1, 3.52], [u1, 3.72], [u0, 3.72]], d=[0, 0.14], finish='dark')
        if item[0] not in awnings:
            f.add('box', min=[u0, 3.46, 0.02], max=[u1, 3.52, 0.12], finish='awning')
            continue
        # sloping cloth as thin steps between two arms
        for k in range(12):
            y = 3.62 - 0.055 * k
            f.add('box', min=[u0, y - 0.065, 0.1 + 0.1 * k], max=[u1, y, 0.22 + 0.1 * k], finish='awning')
        f.add('shelter', corners=[[u0, 3.5, 0], [u1, 3.5, 0], [u1, 2.95, 1.28], [u0, 2.95, 1.28]])
        f.add('box', min=[u0, 2.76, 1.28], max=[u1, 2.98, 1.3], finish='awning')
        for u in (u0 + 0.04, u1 - 0.04):
            f.add('bar', path=[[u, 2.62, 0.02], [u, 2.94, 1.26]], radius=0.015, sides=5, finish='dark')


def add_tiled_wall(f, a, b, y0, y1, items, covers):
    """Stone plates with open joints, and windows with their outer blinds"""
    f.holes(items, 'stone', y0, y1, a, b, 0.24, 'stone')
    for (m, w, s, h, _, _), share in zip(items, covers):
        u0, u1 = f.span(m - w / 2, m + w / 2)
        low = h - max((h - s) * share, 0.05)
        f.add('box', min=[u0 + 0.03, low, -0.13], max=[u1 - 0.03, h - 0.02, -0.11], finish='blind')
        for u in (u0 + 0.2, u1 - 0.34):
            f.add('box', min=[u, low, -0.112], max=[u + 0.14, h - 0.02, -0.1], finish='stripe')
        # a narrow light on either side of the wide pane
        for u in (u0 + 0.46, u1 - 0.42):
            f.add('box', min=[u, s, -0.26], max=[u + 0.07, h, -0.16], finish='dark')
        f.add('box', min=[u0 - 0.02, s - 0.05, -0.2], max=[u1 + 0.02, s, 0.05], finish='coping')
    holes = [f.rect(m - w / 2, m + w / 2, s, h) for m, w, s, h, *_ in items]
    f.add('tiles', rect=f.rect(a, b, y0, y1), holes=holes, size=tile, joint=joint, finish='joint', stain=dict(finish='stain', share=0.06))


def add_corner(t):
    """Rounded corner behind the curved sign, open entrance with two steel columns below"""
    f = t.front([0, 0], [34.9, 0])
    f.add('slab', outline=bow(33.3, -1.6, 1.6, f), y=[3.75, parapet + 0.03], finish='stone')
    out, back = bow_line(33.3, -1.6, 1.95), bow_line(33.3, -1.6, 1.87)
    ring = [[30.3, 0.35], *out, [35.3, -2.35], [35.22, -2.35], *back[::-1], [30.3, 0.27]]
    f.add('slab', outline=ring[::-1], y=[4.0, 12.1], finish='sign')
    for y in (4.5, 8, 11.6):
        for u in (30.6, 33.0):
            f.box(u - 0.04, u + 0.04, y - 0.04, y + 0.04, 0, 0.28, 'dark')
    f.add('letters', text='Goethe', rect=[30.75, 33.35, 8.35, 9.2], d=[0.352, 0.36], colour='#6d2130')
    f.add('letters', text='KAUFHAUS', rect=[31.7, 33.35, 7.85, 8.1], d=[0.352, 0.36], colour='#6b6f78')
    f.add('letters', text='Kunst des', rect=[31.6, 33.0, 5.75, 6.05], d=[0.352, 0.36], colour='#6d2130')
    f.add('letters', text='Kaufens', rect=[32.1, 33.3, 5.25, 5.55], d=[0.352, 0.36], colour='#6d2130')
    f.add('slab', outline=[[30.3, 0], *bow_line(33.3, -1.6, 1.6), [35.0, -4.6], [30.3, -4.6]][::-1], y=[3.6, 3.76], finish='render')
    f.add('shelter', corners=[[30.3, 3.6, 0], [34.9, 3.6, 0], [34.9, 3.6, -4.6], [30.3, 3.6, -4.6]])
    f.add('slab', outline=[[30.3, 0.02], *bow_line(33.3, -1.6, 1.62), [35.05, -4.6], [30.3, -4.6]][::-1], y=[-0.5, 0.18], finish='floor')
    for u, d in ((32.4, -0.55), (34.35, -2.6)):
        f.add('turned', at=[u, 0, d], shape=[[0.24, -0.4], [0.24, 0.24], [0.19, 0.26], [0.19, 3.6]], sides=20, finish='column')
        t.solids.append([[u - 0.2, d - 0.2], [u + 0.2, d - 0.2], [u + 0.2, d + 0.2], [u - 0.2, d + 0.2]])
    inner = t.front([30.3, -4.6], [35.05, -4.6])
    inner.holes([[32.6, 3.6, 0.19, 3.2, 'doors', 0]], 'stone', -0.6, 3.65, 30.3, 35.05, 0.12, 'dark')
    flank = t.front([30.3, 0], [30.3, -4.6])
    flank.holes([[-2.3, 2.6, 0.12, 3.2, 'shop', 0]], 'stone', -0.6, 3.65, -4.6, 0, 0.12, 'dark')
    for u, d in ((31.5, -1.4), (33.3, -1.4), (31.5, -3.2), (33.3, -3.2)):
        f.add('lamp', at=[u, 3.57, d], size=[0.24, 0.05, 0.24], height=3.6, colour='#fff0d6')


def add_rear(t):
    """White neighbour on the left and the parts behind: outlines and heights measured, windows a guess"""
    white = t.front([-6.57, -0.72], [0, -0.74])
    items = [[m, 1.3, s, s + 2.2, 'office', 0] for s in (5.0, 8.9) for m in (-5.5, -3.7, -1.9)]
    white.holes([*items, [-3.3, 5.0, 0.2, 3.1, 'shop', 0]], 'render', -0.6, 12.1, -6.57, 0, 0.2, 'render')
    # plain walls: line, bottom, top and number of windows in a row
    jobs = [
        ([-7.0, -14.5], [-6.57, -0.72], 12.1, 4), ([-7.0, -34.66], [-7.0, -14.5], 8.4, 6), ([-10.0, -43.4], [-7.0, -34.66], 8.4, 2),
        ([-4.2, -34.6], [-4.2, -14.5], 12.4, 0), ([0.55, -49.5], [-10.0, -43.4], 8.4, 3), ([26.88, -46.0], [0.6, -48.1], 12.4, 8),
        ([0.6, -48.1], [0.6, -34.6], 12.4, 0), ([0.6, -34.6], [-4.2, -34.6], 12.4, 0),
        ([24.9, -36.8], [26.8, -46.0], 12.4, 2), ([31.45, -36.56], [24.9, -36.8], 12.4, 1), ([30.52, -21.35], [31.45, -36.56], 12.4, 4),
        ([35.95, -19.4], [30.5, -21.35], 12.4, 0),
        ([0, -13.6], [0, 0], top, 0), ([26, -13.6], [0, -13.6], top, 0), ([26, -19.5], [26, -13.6], top, 0), ([34.2, -19.4], [26, -19.5], top, 0),
        ([2, -29.3], [21, -29.3], 18.2, 6), ([21, -29.3], [21, -37], 18.2, 2), ([21, -37], [2, -37], 18.2, 6), ([2, -37], [2, -29.3], 18.2, 2),
    ]
    for a, b, high, count in jobs:
        f = t.front(a, b)
        low = terrace - 0.1 if high > 12.5 else -0.8
        rows = (13.4,) if high > 16.1 else (0.9, 4.9, 8.9) if high > 12 else (0.9, 4.9)
        step = f.width / max(count, 1)
        holes = [[step * (k + 0.5) - 0.75, step * (k + 0.5) + 0.75, s, s + 2.1] for s in rows for k in range(count)]
        f.add('wall', outline=[[0, low], [f.width, low], [f.width, high + 0.25], [0, high + 0.25]], holes=[[[p, s], [q, s], [q, h], [p, h]] for p, q, s, h in holes], reveal=0.18, finish='render')
        for rect in holes:
            f.add('window', rect=rect, d=-0.18, style='office')
        f.add('cornice', path=[[0, 0], [f.width, 0]], shape=[[-0.25, high + 0.2], [0.05, high + 0.2], [0.05, high + 0.29], [-0.25, high + 0.29]], finish='coping')
    p = t.front([0, 0], [34.9, 0])
    decks = [([[-6.6, -14.5], [0, -14.5], [0, -0.75], [-6.55, -0.75]], 12.1), ([[-10, -43.4], [0.55, -49.5], [0.55, -34.6], [-4.2, -34.6], [-4.2, -14.5], [-6.95, -14.5], [-7, -34.6]], 8.4), ([[-4.2, -34.6], [0.6, -34.6], [0.6, -48.1], [26.8, -46], [24.9, -36.8], [31.4, -36.5], [30.5, -21.3], [6.7, -21.3], [6.7, -13.6], [-4.2, -13.6]], terrace), ([[2, -37], [21, -37], [21, -29.3], [2, -29.3]], 18.2)]
    for ring, y in decks:
        p.add('slab', outline=ring, y=[y - 0.1, y], finish='deck')
        t.mass(ring, 12.3 if y > 13 else -0.5, y)
    for d in (-21.0, -23.4, -25.8):
        p.add('prism', outline=[[11.5, terrace], [20.5, terrace], [20.5, 14.6], [16, 16.8], [11.5, 14.6]], d=[d - 2.3, d], finish='coping')


# ---------------------------------------------------------------- Theater-Café

def theatercafe():
    t = Landmark('theatercafe', 'Theater-Café', [19.67, 25.21], 5.5, [-0.7618, 0.6479], [235147705, 235147707])
    t.finish('green', 'plaster', '#a9b9ab')
    t.finish('olive', 'plaster', '#96a289')
    t.finish('pale', 'plaster', '#d3d6cf')
    t.finish('slab', 'roofMetal', '#8b8d8c')
    t.finish('tile', 'plainTile', '#6e4238')
    t.finish('oldTile', 'plainTile', '#857468')
    t.finish('gutter', 'metal', '#b5b8b6')
    t.finish('iron', 'metal', '#33302e')
    t.finish('brown', 'frame', '#3f2c26')
    t.finish('white', 'frame', '#eceae4')
    t.finish('board', 'frame', '#2a2c2b')
    t.window('shop', 'brown', [[1.45, 1, 1, 1, 'glass'], [0.95, 1, 4, 2, 'glass']], 'shop', frame=0.06, leaf=0.03, bar=0.03, transom=0.07, display='cafe')
    t.window('upper', 'brown', [[1.1, 1, 1, 1, 'glass'], [0.42, 1, 1, 1, 'glass']], 'home', frame=0.06, leaf=0.05, transom=0.07)
    t.window('attic', 'brown', [[1, 2, 1, 1, 'glass']], 'home', frame=0.05, leaf=0.05)
    t.window('door', 'brown', [[2.1, 1, 1, 1, 'glass'], [0.6, 1, 1, 1, 'glass']], 'shop', leaf=0.1)
    add_cafe_shop(t)
    add_cafe_house(t)
    return t


def add_cafe_shop(t):
    f = t.front([0, 0], [15.28, 0])
    step, first = 2.19, 0.27
    items = [[first + step * (k + 0.5), 1.76, 0.42, 2.82, 'shop', 0] for k in range(6)]
    f.holes(items, 'olive', -0.6, 3.4, 0, 15.28, 0.2, 'pale')
    for k in range(7):
        u = first + step * k
        f.add('box', min=[u - 0.2, -0.4, 0], max=[u + 0.2, 0.42, 0.15], finish='pale')
        f.add('box', min=[u - 0.165, 0.42, 0], max=[u + 0.165, 2.62, 0.08], finish='pale')
        for j in range(5):
            f.add('box', min=[u - 0.155 + j * 0.0665, 0.55, 0.08], max=[u - 0.111 + j * 0.0665, 2.5, 0.105], finish='pale')
        f.add('cornice', path=[[u - 0.165, 0], [u - 0.165, 0.08], [u + 0.165, 0.08], [u + 0.165, 0]], shape=[[0, 2.6], [0.04, 2.62], [0.04, 2.68], [0.02, 2.7], [0.02, 2.76], [0.09, 2.84], [0.09, 2.92], [0, 2.94]], finish='pale')
        f.add('box', min=[u - 0.075, 3.25, 0], max=[u + 0.075, 3.4, 0.26], finish='pale')
    for m, w, s, *_ in items:
        f.box(m - w / 2 - 0.05, m + w / 2 + 0.05, s - 0.08, s, -0.2, 0.12, 'pale')
        f.add('letters', text='Café & Restaurant', rect=[m - 0.72, m + 0.72, 1.55, 1.75], d=[-0.17, -0.166], colour='#e8e8e2')
    f.add('letters', text='Theater-Café', rect=[5.6, 8.9, 2.9, 3.23], d=[0.06, 0.11], colour='#eeeeea')
    eave = [[0, 3.36], [0.3, 3.4], [0.34, 3.48], [0.42, 3.5], [0.42, 3.62], [0, 3.66]]
    g = t.front([-1.65, -0.96], [0, 0])
    m = g.u(-0.8)
    g.add('wall', outline=[[0, -0.6], [g.width, -0.6], [g.width, 3.4], [0, 3.4]], holes=[[[m - 0.5, 0.05], [m + 0.5, 0.05], [m + 0.5, 2.75], [m - 0.5, 2.75]]], reveal=0.2, finish='olive')
    g.add('window', rect=[m - 0.5, m + 0.5, 0.05, 2.75], d=-0.2, style='door')
    for u in (m - 0.78, m + 0.78):
        g.add('box', min=[u - 0.17, 0.9, 0], max=[u + 0.17, 1.9, 0.04], finish='board')
        g.add('box', min=[u - 0.2, 1.88, 0], max=[u + 0.2, 1.93, 0.05], finish='pale')
    g.add('letters', text='Restaurant', rect=[0.15, g.width - 0.15, 2.92, 3.2], d=[0.05, 0.1], colour='#eeeeea')
    g.add('cornice', path=[[0, 0], [g.width, 0]], shape=eave, finish='pale')
    f.add('cornice', path=[[0, 0], [15.28, 0], [15.28, -0.4]], shape=eave, finish='pale')
    left, right = t.front([-1.63, -4.5], [-1.65, -0.96]), t.front([15.28, 0], [15.33, -9.36])
    left.add('wall', outline=[[0, -0.6], [left.width, -0.6], [left.width, 3.6], [0, 3.6]], reveal=0.1, finish='olive')
    side = [[m, 1.1, 1.0, 2.5, 'upper', 0] for m in (-3.0, -6.0)]
    right.holes(side, 'olive', -0.6, 3.6, -9.36, 0, 0.14, 'pale')
    f.pipe(13.85, 0, 3.4, 'gutter')
    f.add('slab', outline=[[-1.65, -5], [15.33, -5.1], [15.28, 0], [0, 0], [-1.65, -0.96]], y=[3.5, 3.6], finish='slab')
    f.add('slab', outline=[[12.6, -9.36], [15.33, -9.36], [15.33, -5], [12.6, -5]], y=[3.5, 3.6], finish='slab')
    r = t.front([15.33, -9.36], [12.58, -9.3])
    r.add('wall', outline=[[0, -0.6], [r.width, -0.6], [r.width, 3.6], [0, 3.6]], reveal=0.1, finish='olive')
    t.mass([[-1.6, -4.7], [15.2, -4.9], [15.2, -0.1], [0, -0.1], [-1.6, -1]], -0.6, 3.6)
    t.mass([[12.6, -9.3], [15.25, -9.3], [15.25, -4.9], [12.6, -4.9]], -0.6, 3.6)


def add_cafe_house(t):
    eaves, kink, ridge, west, east = 6.6, 9.45, 11.1, -1.62, 12.65
    f = t.front([west, -4.75], [east, -4.75])
    axes = [0.24 + 1.84 * k for k in range(7)]
    items = [[m, 0.92, 4.0, 5.45, 'upper', 0] for m in axes]
    f.holes(items, 'green', 3.4, eaves, west, east, 0.12, 'green')
    # the other sides are a guess: only the front is in the photos
    left, right = t.front([west, -12.65], [west, -4.75]), t.front([east, -4.75], [east, -12.65])
    for g in (left, right):
        rows = [[m, 0.92, s, s + 1.45, 'upper', 0] for m in (-6.6, -8.7, -10.8) for s in ((1.1, 4.0) if g is left else (4.0,))]
        g.holes(rows, 'green', -0.6, eaves, -12.65, -4.75, 0.12, 'green')
    back = t.front([2.8, -12.65], [west, -12.65])
    back.holes([[0.6, 0.92, 1.1, 2.55, 'upper', 0], [0.6, 0.92, 4.0, 5.45, 'upper', 0]], 'green', -0.6, eaves, west, 2.8, 0.12, 'green')
    wing = [([2.8, -17.4], [2.8, -12.65], (-15.0,)), ([12.45, -17.6], [2.8, -17.4], (4.6, 7.6, 10.6)), ([12.5, -12.65], [12.45, -17.6], (-15.0,))]
    for a, b, middles in wing:
        g = t.front(a, b)
        lo, hi = sorted((a[g.axis], b[g.axis]))
        g.holes([[m, 0.92, s, s + 1.45, 'upper', 0] for m in middles for s in (1.1, 4.0)], 'green', -0.6, eaves, lo, hi, 0.12, 'green')
    tail = [[2.5, 12.8, -17.95, -10.5, eaves], [6.1, 9.3, -14.4, -9.0, 10.6]]
    roof_levels(t, tail, 'tile', ['front'])
    levels = [[west - 0.35, east + 0.35, -13.0, -4.4, eaves], [west + 0.1, east - 0.1, -12.5, -4.9, eaves + 0.55], [west + 0.85, east - 0.85, -11.8, -5.65, kink]]
    roof_levels(t, levels, 'tile')
    upper = [[west + 0.55, east - 0.55, -12.1, -5.35, kink + 0.16], [2.1, 8.9, -8.72, -8.72, ridge]]
    roof_levels(t, upper, 'oldTile')
    hang_ridge(t, [2.1, -8.72], [8.9, -8.72], ridge + 0.02, 'oldTile')
    crown = [[0, eaves - 0.4], [0.05, eaves - 0.38], [0.09, eaves - 0.24], [0.24, eaves - 0.12], [0.32, eaves - 0.1], [0.32, eaves - 0.02], [0.44, eaves], [0.46, eaves + 0.09], [0.3, eaves + 0.09]]
    for a, b in (([west, -4.75], [east, -4.75]), ([east, -4.75], [east, -12.65]), ([2.8, -12.65], [west, -12.65]), ([west, -12.65], [west, -4.75])):
        g = t.front(a, b)
        g.add('cornice', path=[[0, -0.46], [0, 0], [g.width, 0], [g.width, -0.46]], shape=crown, finish='pale')
    u0, u1, d0, d1, _ = levels[2]
    trim = [[0, kink - 0.12], [0.1, kink - 0.1], [0.14, kink], [0.3, kink + 0.06], [0.3, kink + 0.17], [0, kink + 0.2]]
    for a, b in (([u0, d1], [u1, d1]), ([u1, d1], [u1, d0]), ([u1, d0], [u0, d0]), ([u0, d0], [u0, d1])):
        g = t.front(a, b)
        g.add('cornice', path=[[0, -0.3], [0, 0], [g.width, 0], [g.width, -0.3]], shape=trim, finish='white')
    for m in axes[::2]:
        add_dormer(f, m, 7.35, 9.15, 1.0, -0.15, 0.9, 'attic', 'white', 'white', 'gutter', 0.02)
    # snow guards above both eaves
    for y, d, a, b in ((eaves + 0.75, 0.05, west + 0.35, east - 0.35), (kink + 0.36, -0.75, west + 1, east - 1)):
        p, q = f.span(a, b)
        for lift in (0, 0.14):
            f.add('bar', path=[[p, y + lift, d], [q, y + lift, d]], radius=0.012, sides=5, finish='iron')
        for k in range(round((q - p) / 0.45) + 1):
            f.add('box', min=[p + k * 0.45 - 0.008, y - 0.22, d - 0.015], max=[p + k * 0.45 + 0.008, y + 0.15, d], finish='iron')
    add_stack(t, 4.2, -10.4, 9.6, 12.0, 0.6, 0.8, 'pale', 'slab')
    t.mass([[west + 0.05, -12.6], [east - 0.05, -12.6], [east - 0.05, -4.8], [west + 0.05, -4.8]], -0.6, eaves, roof_pieces(levels) + roof_pieces(upper))
    t.mass([[2.85, -17.4], [12.4, -17.4], [12.4, -12.6], [2.85, -12.6]], -0.6, eaves, roof_pieces(tail, ['front']))
