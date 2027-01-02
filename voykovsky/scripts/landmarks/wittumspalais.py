"""Wittumspalais: square front from photo 82164827 (scripts/pose.py), other sides from photos by eye, outline from LoD2, roofs from LoD2 and the surface model"""
import math
from house import add_bracket_lamp, add_dormer, add_stack, add_urn, dress_window, hang_ridge, roof_levels, roof_pieces
from kit import Landmark, crown
from theatre import t_plane

north, corner, inner = -28.05, -2.6, -12.37
kink = 8.62
eaves, high = 5.0, 9.08


def wittumspalais():
    t = Landmark('wittumspalais', 'Wittumspalais', [60.4, 29.9], 5.25, [0.4528, 0.8916], [198265034])
    add_looks(t)
    add_square_front(t)
    add_street_front(t)
    add_yard_fronts(t)
    add_main_roofs(t)
    add_side_wing(t)
    add_passage_house(t)
    add_garden_house(t)
    add_back_house(t)
    add_gate(t)
    return t


def add_looks(t):
    t.finish('yellow', 'plaster', '#e0b655')
    t.finish('red', 'plaster', '#a3604a')
    t.finish('grey', 'plaster', '#8d8d86')
    t.finish('green', 'plaster', '#a9ad9f')
    t.finish('lilac', 'plaster', '#b9b7c2')
    t.finish('pale', 'plaster', '#d9c9a4')
    t.finish('ochre', 'plaster', '#cfa04a')
    t.finish('foot', 'sandstone', '#a1937a')
    t.finish('pier', 'sandstone', '#8d7a5e')
    t.finish('tile', 'plainTile', '#744a3e')
    t.finish('newTile', 'plainTile', '#a5584a')
    t.finish('board', 'timber', '#8f8566')
    t.finish('lead', 'roofMetal', '#8d9496')
    t.finish('gutter', 'metal', '#6d7173')
    t.finish('pipe', 'metal', '#c9b272')
    t.finish('iron', 'metal', '#2c2d2e')
    t.finish('frame', 'frame', '#c6cbd1')
    t.finish('white', 'frame', '#f0eee6')
    t.finish('opal', 'frame', '#f4f3ee')
    t.finish('brick', 'brick', '#9a5a45')
    t.window('old', 'frame', [[1.6, 2, 1, 2, 'glass'], [1, 2, 1, 1, 'glass']], 'home', transom=0.09)
    t.window('yard', 'frame', [[1.6, 2, 2, 3, 'glass'], [1, 2, 2, 2, 'glass']], 'home', transom=0.08, bar=0.028)
    t.window('attic', 'white', [[1, 2, 2, 4, 'glass']], 'home', frame=0.04, leaf=0.035, bar=0.025)
    t.window('door', 'frame', [[0.8, 2, 1, 1, 'panel'], [2.1, 2, 1, 1, 'panel']], 'empty', leaf=0.11)
    t.window('light', 'frame', [[1, 2, 1, 1, 'glass']], 'stairs')
    t.window('gate', 'board', [[0.45, 2, 2, 1, 'panel'], [1.35, 2, 2, 1, 'panel']], 'empty', leaf=0.07, transom=0.08, fan=dict(rays=3, rings=[]))
    t.window('low', 'iron', [[1, 1, 5, 4, 'glass']], 'empty', frame=0.05, bar=0.025)
    t.window('white', 'white', [[1, 2, 1, 2, 'glass']], 'home', transom=0.06)
    t.window('whiteDoor', 'white', [[0.9, 1, 1, 1, 'panel'], [1.1, 1, 1, 1, 'panel']], 'empty', leaf=0.1)
    # one cell of the iron fence: bar with a spear head and a heart of two curls
    curl = [[0.5 + math.sin(k / 6 * math.pi) * 0.24 * (1 if k < 4 else 0.7), 0.68 + k / 6 * 0.17] for k in range(7)]
    t.data['patterns']['spears'] = [dict(path=[[0.5, 0], [0.5, 0.9]], radius=0.012), dict(path=[[0.5, 0.88], [0.62, 0.93], [0.5, 1], [0.38, 0.93], [0.5, 0.88]], radius=0.013), dict(path=curl, radius=0.007), dict(path=[[1 - x, y] for x, y in curl], radius=0.007), dict(path=[[0, 0.86], [1, 0.86]], radius=0.016), dict(path=[[0, 0.12], [1, 0.12]], radius=0.016)]
    t.data['patterns']['bars'] = [dict(path=[[0.5, 0], [0.5, 1]], radius=0.011), dict(path=[[0, 1], [1, 1]], radius=0.02), dict(path=[[0, 0.1], [1, 0.1]], radius=0.013)]


def band(f, a, b, y0=0.6, y1=0.9):
    """Pale foot under a red moulding"""
    f.box(a, b, -1, y0, -0.1, 0.07, 'yellow')
    f.ledge(a, b, [[0.07, y0], [0.12, y0 + 0.03], [0.12, y1 - 0.12], [0.06, y1 - 0.03], [0, y1]], 'red')


def eave(f, a, b, top, wrap=0):
    f.ledge(a, b, crown(top - 0.36, 0.28, 0.4), 'red', wrap=wrap)
    f.ledge(a, b, [[0.4, top - 0.1], [0.52, top - 0.1], [0.56, top - 0.02], [0.52, top + 0.04], [0.36, top + 0.04]], 'gutter', wrap=wrap)


def add_square_front(t):
    f = t.front([north, 0], [corner, 0])
    split = -11.8
    low = [[m, 1.03, 1.95, 4.11, 'old', 0] for m in (-25.95, -23.21, -19.73, -16.42, -13.62)]
    f.holes(low, 'yellow', -1, eaves - 0.1, north, split, 0.2, 'red')
    ground = [[m, 1.03, 1.95, 4.11, 'old', 0] for m in (-7.46, -4.8)]
    first = [[m, 1.03, 6.21, 8.11, 'old', 0] for m in (-10.3, -7.5, -4.85)]
    door = [-10.35, 1.4, 0.16, 4.09, None, 0]
    f.holes([door, *ground, *first], 'yellow', -1, high - 0.1, split, corner, 0.2, 'red')
    for item in [*low, *ground, *first]:
        dress_window(f, item, 0.2, 'red')
    f.surround(door, 0.22, 0.06, 'red', foot=False)
    f.glaze([[-10.35, 1.4, 0.16, 3.23, 'door', 0], [-10.35, 1.4, 3.47, 4.09, 'light', 0]], -0.2)
    f.box(-11.05, -9.65, 3.23, 3.47, -0.25, 0.04, 'red')
    f.add('prism', outline=[[f.u(-10.35) - 0.13, 4.09], [f.u(-10.35) + 0.13, 4.09], [f.u(-10.35) + 0.17, 4.38], [f.u(-10.35) - 0.17, 4.38]], d=[0, 0.1], finish='red')
    f.box(-11.25, -9.45, -0.6, 0.16, -0.2, 0.42, 'foot')
    f.add('ball', at=[f.u(-10.24), 1.3, -0.08], size=[0.07, 0.03, 0.05], finish='iron')
    band(f, north, -11.3)
    band(f, -9.4, corner)
    eave(f, north, split, eaves)
    eave(f, split, corner, high, wrap=0.4)
    f.pipe(-11.65, 0, high - 0.5, 'pipe')
    f.box(-11.8, -11.5, eaves - 0.45, eaves - 0.1, 0.03, 0.3, 'gutter')
    add_bracket_lamp(f, -21.14, 3.45, 'iron')
    add_bracket_lamp(f, -8.6, 3.5, 'iron')
    f.box(-3.55, -3.0, 2.85, 2.98, 0, 0.02, 'gutter')
    # side of the high block above the low wing
    r = t.front([-11.8, -8.6], [-11.8, 0])
    r.holes([], 'yellow', eaves - 0.3, high - 0.1, -8.6, 0, 0.1, 'yellow')
    eave(r, -8.6, 0, high)
    e = t.front([north, -8.59], [north, 0])
    items = [[m, 1.0, 1.95, 4.11, 'old', 0] for m in (-6.4, -2.2)]
    e.holes(items, 'yellow', 0.6, eaves - 0.1, -8.59, 0, 0.2, 'red')
    e.add('wall', outline=e.corners(-8.59, 0, -3.5, 0.6), reveal=0.1, d=0.04, finish='foot')
    for item in items:
        dress_window(e, item, 0.2, 'red')
    eave(e, -8.59, 0, eaves, wrap=0.4)


def add_street_front(t):
    """South front: three, two and three axes, the middle ones between red pilasters"""
    end = -20.74
    parts = [([corner, 0], [-2.5, -6.69], (-1.45, -3.4, -5.35)), ([-1.84, -6.69], [-1.84, -13.48], (-8.6, -11.55)), ([-2.33, -13.48], [-2.34, end], (-14.75, -16.95, -19.1))]
    for k, (a, b, middles) in enumerate(parts):
        f = t.front(a, b)
        d0, d1 = b[1], a[1]
        ground = [[m, 1.03, 1.95, 4.11, 'old', 0] for m in middles]
        first = [[m, 1.03, 6.21, 8.11, 'old', 0] for m in middles]
        vents = [[m, 0.9, -0.05, 0.4, 'low', 0.12] for m in middles]
        f.holes([*vents, *ground, *first], 'yellow', -1.2, high - 0.1, d0, d1, 0.2, 'red')
        for item in [*ground, *first]:
            dress_window(f, item, 0.2, 'red')
        for item in vents:
            f.surround(item, 0.14, 0.09, 'red')
        f.ledge(d0, d1, [[0.0, 0.6], [0.1, 0.63], [0.1, 0.78], [0.05, 0.87], [0, 0.9]], 'red')
        f.ledge(d0, d1, [[0, 5.0], [0.04, 5.02], [0.04, 5.1], [0, 5.12]], 'yellow')
        if k != 1:
            eave(f, d0, d1, high, wrap=0.05)
            f.pipe(-6.45 if k == 0 else -13.75, 0, high - 0.5, 'pipe')
            continue
        for m in (-7.08, -10.08, -13.09):
            f.box(m - 0.36, m + 0.36, 1.35, 8.1, -0.05, 0.13, 'red')
            f.ledge(m - 0.36, m + 0.36, [[0.13, -0.9], [0.24, -0.9], [0.24, 0.95], [0.19, 1.05], [0.21, 1.15], [0.14, 1.3], [0.13, 1.38]], 'red', wrap=0.14, d=0)
            f.ledge(m - 0.36, m + 0.36, [[0.13, 7.72], [0.17, 7.75], [0.17, 7.82], [0.13, 7.85], [0.13, 7.98], [0.24, 8.12], [0.24, 8.26], [0, 8.28]], 'red', wrap=0.14)
        f.ledge(d0, d1, [[0.1, 8.26], [0.12, 8.44], [0.16, 8.46], [0.16, 8.58], [0.26, 8.66], [0.3, 8.76], [0.55, 8.84], [0.55, 8.98], [0.62, 9.08], [0, 9.12]], 'red', wrap=0.6)
        f.box(d0, d1, 9.08, 9.55, -0.4, 0.12, 'red')
        f.ledge(d0, d1, [[0.12, 9.52], [0.2, 9.56], [0.2, 9.66], [-0.45, 9.7]], 'red', wrap=0.5)
        for m in (-7.08, -13.09):
            f.box(m - 0.4, m + 0.4, 9.08, 9.76, -0.35, 0.22, 'red')
            add_urn(f, f.u(m), 9.76, -0.05, 0.75, 'pier')
        add_arms(f, f.u(-10.08), 9.7)
        for side, place in ((-1, d0), (1, d1)):
            r = t.front([-2.6, place], [-1.84, place]) if side > 0 else t.front([-1.84, place], [-2.6, place])
            r.add('wall', outline=[[0, -1.2], [r.width, -1.2], [r.width, 9.6], [0, 9.6]], reveal=0.1, finish='yellow')
    # railing of the light well along the street
    f = t.front([-0.35, -1.2], [-0.35, end])
    f.add('railing', **{'from': [0, 0, 0]}, to=[f.width, 0, 0], height=1.0, count=round(f.width / 0.16), pattern='bars', finish='iron')
    g = t.front([-0.35, -1.2], [-2.6, -1.2])
    g.add('railing', **{'from': [0, 0, 0]}, to=[g.width, 0, 0], height=1.0, count=14, pattern='bars', finish='iron')
    for k in range(9):
        u = k * f.width / 8
        f.add('bar', path=[[u, -0.3, 0], [u, 1.08, 0]], radius=0.022, sides=6, finish='iron')
    t.solids.append([[-0.45, -1.2], [-0.25, -1.2], [-0.25, end], [-0.45, end]])


def add_arms(f, u, y):
    """Shield between two sitting children, much simplified"""
    f.box(-10.08 - 1.0, -10.08 + 1.0, y - 0.06, y + 0.1, -0.3, 0.2, 'red')
    f.add('ball', at=[u, y + 0.5, 0], size=[0.3, 0.42, 0.14], finish='pier')
    f.add('ball', at=[u, y + 0.5, 0.1], size=[0.2, 0.29, 0.1], finish='pier')
    f.add('ball', at=[u, y + 0.98, 0], size=[0.17, 0.12, 0.12], finish='pier')
    for side in (-1, 1):
        x = u + side * 0.6
        for dx, dy, dz, size in ((0, 0.42, 0, [0.17, 0.27, 0.16]), (0.02, 0.79, 0.02, [0.12, 0.14, 0.13]), (-0.17, 0.2, 0.12, [0.2, 0.09, 0.1]), (0.13, 0.17, 0.13, [0.21, 0.09, 0.1]), (-0.22, 0.56, 0.05, [0.17, 0.06, 0.07]), (0.2, 0.5, 0.03, [0.07, 0.17, 0.07])):
            f.add('ball', at=[x + side * dx, y + dy, dz], size=size, finish='pier')


def add_yard_fronts(t):
    """Grey ground floor with gates below the yellow storeys, 2.75 m under the square"""
    yard = -2.75
    block = t.front([inner, -20.8], [inner, -8.45])
    wing = t.front([inner, -8.5], [north, -8.59])
    jobs = [
        (block, -20.8, -8.45, high, [(-10.1, 'low'), (-12.9, 'wide'), (-16.0, 'low'), (-18.9, 'low')]),
        (wing, north, inner, eaves, [(-13.75, 'narrow'), (-16.1, 'low'), (-18.3, 'door'), (-20.9, 'low'), (-24.9, 'wide')]),
    ]
    gates = dict(wide=(2.3, 2.45, 0.75), narrow=(1.35, 2.45, 0.6), door=(1.25, 2.4, 0.12))
    for f, a, b, top, axes in jobs:
        items = [[m, *gates[kind][:1], yard + 0.02, yard + gates[kind][1], 'gate', gates[kind][2]] if kind in gates else [m, 1.05, yard + 1.0, yard + 2.3, 'low', 0.16] for m, kind in axes]
        f.holes(items, 'grey', yard - 1, 0.62, a, b, 0.3, 'red', d=0.05)
        for item in items:
            dress_window(f, item, 0.24 if item[4] == 'gate' else 0.18, 'red', key=False, sill=item[4] == 'low', lintel=True)
        cuts = [a, *[place for item in sorted(items) if item[4] == 'gate' for place in (item[0] - item[1] / 2 - 0.24, item[0] + item[1] / 2 + 0.24)], b]
        for left, right in zip(cuts[::2], cuts[1::2]):
            f.box(left, right, yard - 1, yard + 0.45, -0.1, 0.09, 'foot')
        f.ledge(a, b, [[0.05, 0.56], [0.1, 0.58], [0.1, 0.66], [0, 0.7]], 'grey')
        upper = [[m, 1.03, 1.95, 4.11, 'yard', 0] for m, _ in axes]
        if top == high:
            upper += [[m, 1.03, 6.21, 8.11, 'old', 0] for m, _ in axes]
        f.holes(upper, 'yellow', 0.62, top - 0.1, a, b, 0.2, 'red')
        for item in upper:
            dress_window(f, item, 0.18, 'red')
        eave(f, a, b, top)
    wing.pipe(-27.8, yard, eaves - 0.4, 'pipe')
    block.pipe(-8.75, yard, eaves, 'pipe')
    end = t.front([-2.34, -20.78], [inner, -20.78])
    end.holes([], 'yellow', yard - 1, high - 0.1, inner, -2.34, 0.1, 'yellow')
    eave(end, inner, -2.34, high, wrap=0.4)


def add_main_roofs(t):
    # low wing: steep foot, moulding, flat upper part, hipped at its north end
    e = 0.5
    wing = [[north - e, -11, -8.6 - e, e, eaves - 0.02], [north + 0.25, -11, -8.1, -0.35, eaves + 0.75], [north + 1.15, -11, -7.2, -1.35, kink]]
    roof_levels(t, wing, 'tile', ['right'])
    upper = [[north + 0.95, -9.5, -7.4, -1.15, kink + 0.22], [north + 4.3, -7.5, -4.3, -4.3, 10.75]]
    roof_levels(t, upper, 'tile', ['right'])
    hang_ridge(t, [north + 4.3, -4.3], [-8.5, -4.3], 10.77, 'tile')
    block = [[inner - e, -2.35 + e, -20.8 - e, e, high - 0.02], [inner + 0.3, -2.8, -20.3, -0.4, high + 0.75], [inner + 1.2, -3.65, -19.45, -1.3, 12.72]]
    roof_levels(t, block, 'tile')
    top = [[inner + 1.0, -3.45, -19.65, -1.1, 12.94], [-7.45, -7.45, -15.7, -5.1, 15.1]]
    roof_levels(t, top, 'tile')
    hang_ridge(t, [-7.45, -15.7], [-7.45, -5.1], 15.12, 'tile')
    trim = lambda foot: [[0, foot], [0.1, foot + 0.03], [0.12, foot + 0.1], [0.24, foot + 0.17], [0.24, foot + 0.24], [0, foot + 0.26]]
    for level, foot, skip in ((wing[2], kink - 0.03, ['right']), (block[2], 12.69, [])):
        u0, u1, d0, d1, _ = level
        for side, a, b in (('front', [u0, d1], [u1, d1]), ('right', [u1, d1], [u1, d0]), ('back', [u1, d0], [u0, d0]), ('left', [u0, d0], [u0, d1])):
            if side not in skip:
                g = t.front(a, b)
                g.add('cornice', path=[[0, -0.3], [0, 0], [g.width, 0], [g.width, -0.3]], shape=trim(foot), finish='board')
    f = t.front([-20, 0], [0, 0])
    look = ('attic', 'ochre', 'lead', 'lead')
    for m in (-23.35, -19.85, -16.5):
        add_dormer(f, m, 6.2, 7.85, 0.98, -0.3, 1.1, *look)
    for m in (-23.65, -17.6):
        add_dormer(f, m, 9.6, 10.6, 0.8, -1.9, 1.7, *look)
    for m in (-10.2, -7.5, -5.0):
        add_dormer(f, m, 10.0, 11.75, 1.1, -0.3, 1.1, *look)
    s = t.front([-2.35, 0], [-2.35, -20.8])
    for m in (-2.4, -5.3, -8.9, -11.3, -14.9, -18.2):
        add_dormer(s, m, 10.0, 11.75, 1.1, -0.4, 1.1, *look)
    for m in (-6.2, -10.2, -14.3):
        add_dormer(s, m, 13.4, 14.3, 0.8, -2.1, 1.7, *look)
    y = t.front([inner, -20.8], [inner, -8.45])
    for m in (-11.6, -16.6):
        add_dormer(y, m, 10.0, 11.75, 1.1, -0.4, 1.1, *look)
    add_dormer(y, -12.6, 13.4, 14.3, 0.8, -2.0, 1.7, *look)
    w = t.front([inner, -8.55], [north, -8.55])
    for m in (-14.0, -16.4, -20.4, -24.4):
        add_dormer(w, m, 6.2, 7.85, 0.98, -0.4, 1.1, *look)
    n = t.front([north, -8.59], [north, 0])
    add_dormer(n, -4.3, 6.2, 7.85, 0.98, -0.35, 1.1, *look)
    for d in (-7.4, -11.0):
        add_stack(t, -7.45, d, 14.4, 15.7, 0.8, 1.3, 'ochre', 'ochre')
    add_stack(t, -22.0, -4.3, 10.2, 12.0, 0.6, 0.75, 'brick', 'brick')
    t.mass([[north + 0.2, -8.4], [-12, -8.4], [-12, -0.2], [north + 0.2, -0.2]], -3.7, eaves, roof_pieces(wing) + roof_pieces(upper))
    t.mass([[-12.2, -20.6], [-2.6, -20.6], [-2.6, -0.2], [-12.2, -0.2]], -3.7, high, roof_pieces(block) + roof_pieces(top))


def add_side_wing(t):
    """Lilac house between the palace and the passage; its street side is a guess"""
    low, end = 3.6, -34.1
    f = t.front([-9.45, end], [-9.45, -20.8])
    ground = [[m, 0.95, -1.85, -0.35, 'white', 0] for m in (-24.0, -25.7, -27.4)]
    first = [[m, 0.95, 1.0, 2.45, 'white', 0] for m in (-22.6, -24.4, -26.3, -28.4)]
    door = [-29.4, 1.0, -2.75, -0.55, 'whiteDoor', 0]
    f.holes([*ground, *first, door], 'lilac', -4, low, end, -20.8, 0.16, 'pale')
    for item in [*ground, *first, door]:
        dress_window(f, item, 0.14, 'pale', key=False, sill=item is not door)
    s = t.front([-2.4, -20.8], [-3.0, end])
    items = [[m, 0.95, y, y + 1.5, 'white', 0] for m in (-22.8, -25.6, -28.4, -31.2) for y in (-1.6, 1.0)]
    s.holes(items, 'lilac', -4.6, low, end, -20.8, 0.16, 'pale')
    for item in items:
        dress_window(s, item, 0.14, 'pale', key=False)
    for g in (f, s):
        g.ledge(end, -20.8, crown(low - 0.3, 0.26, 0.35), 'pale')
        g.ledge(end, -20.8, [[0.33, low - 0.06], [0.46, low - 0.06], [0.46, low + 0.06], [0.3, low + 0.06]], 'gutter')
        g.box(end, -20.8, -4.6, -2.35, -0.1, 0.05, 'foot')
        for m in (-24.2, -28.0):
            add_dormer(g, m, 4.8, 6.1, 0.9, -0.4, 1.0, 'white', 'pale', 'lead', 'lead', 0.04)
    levels = [[-9.9, -1.95, end - 0.2, -20.8, low], [-9.1, -2.8, end - 0.2, -20.8, low + 0.7], [-8.1, -3.75, end - 0.2, -20.8, 7.0], [-5.9, -5.9, end - 0.2, -20.8, 9.35]]
    roof_levels(t, levels, 'tile', ['front', 'back'])
    add_stack(t, -6.4, -27.5, 8.6, 10.4, 0.6, 0.9, 'brick', 'brick')
    t.mass([[-9.3, end], [-2.9, end], [-2.6, -20.8], [-9.3, -20.8]], -4.6, low, roof_pieces(levels, ['front', 'back']))


def add_passage_house(t):
    """Lilac cross wing with an arched way through"""
    low, d0, d1, mid = 3.0, -37.45, -30.9, -17.0
    way = [mid, 2.5, -4, 0.15, None, 1.2]
    yard = t.front([-21.6, d1], [-9.5, d1])
    small = [[-14.0, 0.6, -1.6, -0.75, 'white', 0], [-13.4, 0.95, 1.0, 2.4, 'white', 0], [-17.0, 0.95, 1.0, 2.4, 'white', 0]]
    yard.holes([way, *small], 'lilac', -4, low, -21.6, -9.5, 0.3, 'grey')
    back = t.front([-12.9, d0], [-21.4, d0])
    rear = [[-19.7, 0.75, -1.6, -0.6, 'low', 0.3], *[[mid + x, 0.85, 1.0, 2.35, 'white', 0] for x in (-1.5, 0, 1.5)]]
    back.holes([way, *rear], 'grey', -4, low, -21.4, -12.9, 0.3, 'grey')
    back.surround([mid, 2.5, -2.9, 0.15, None, 1.2], 0.25, 0.05, 'red', foot=False)
    for f, items, finish in ((yard, small, 'pale'), (back, rear, 'red')):
        for item in items:
            dress_window(f, item, 0.14, finish, key=False)
        a, b = (-21.6, -9.5) if f is yard else (-21.4, -12.9)
        f.ledge(a, b, [[0.33, low - 0.06], [0.46, low - 0.06], [0.46, low + 0.06], [0.3, low + 0.06]], 'gutter')
    # sides and vault of the way
    for a, b in (([mid - 1.25, d0 + 0.2], [mid - 1.25, d1 - 0.2]), ([mid + 1.25, d1 - 0.2], [mid + 1.25, d0 + 0.2])):
        g = t.front(b, a)
        g.add('wall', outline=[[0, -4], [g.width, -4], [g.width, 0.3], [0, 0.3]], reveal=0.1, finish='grey')
    yard.box(mid - 1.3, mid + 1.3, 0.12, 0.3, d0 - d1 + 0.25, -0.25, 'grey')
    side = t.front([-21.5, d0], [-21.5, d1])
    side.add('wall', outline=[[0, -4], [side.width, -4], [side.width, low], [side.width / 2, 7.7], [0, low]], reveal=0.1, finish='lilac')
    levels = [[-21.8, -8, d0 - 0.4, d1 + 0.4, low], [-21.8, -8, -34.2, -34.2, 7.8]]
    roof_levels(t, levels, 'tile', ['left', 'right'])
    hang_ridge(t, [-21.8, -34.2], [-8, -34.2], 7.82, 'tile')
    for a, b in ((-21.5, mid - 1.3), (mid + 1.3, -9.6)):
        part = [[a, b, d0, d1, low], [a, b, -34.2, -34.2, 7.8]]
        t.mass([[a, d0], [b, d0], [b, d1], [a, d1]], -4, low, roof_pieces(part, ['left', 'right']))


def add_garden_house(t):
    """Detached grey house with a broken roof, its trellis gable towards the square"""
    left, right, front, rear, ridge = -32.05, -21.8, -21.25, -33.0, -26.95
    profile = [[-32.5, 0.25], [-31.6, 1.0], [-30.35, 5.0], [ridge, 7.65], [-23.5, 5.0], [-22.25, 1.0], [-21.35, 0.25]]
    f = t.front([left, front], [right, front])
    outline = [[f.u(left), -4], [f.u(right), -4], [f.u(right), 0.3], *[[f.u(u), y - 0.08] for u, y in profile[5:0:-1]], [f.u(left), 0.3]]
    items = [[-25.1, 0.85, 2.0, 3.6, 'white', 0], [-29.0, 0.95, 2.0, 3.7, 'white', 0], [-27.0, 0.8, 5.2, 6.2, 'white', 0], [-25.0, 0.7, -0.75, 0.1, 'white', 0], [-28.5, 0.8, -0.75, 0.15, 'white', 0], [-30.0, 0.8, -0.75, 0.15, 'white', 0]]
    f.add('wall', outline=outline, holes=[[[p, q] for p, q in f.corners(m - w / 2, m + w / 2, s, h)] for m, w, s, h, _, _ in items], reveal=0.12, finish='green')
    f.glaze(items, -0.1)
    for item in items:
        f.surround(item, 0.12, 0.03, 'grey')
    # trellis of laths, open around the windows
    laths = [-31.5 + 0.68 * k for k in range(14)]
    for u in laths:
        top = -0.95 if any(abs(u - m) < w / 2 + 0.1 for m, w, *_ in items[3:]) else 0.4
        f.box(u - 0.02, u + 0.02, -2.6, top, 0.06, 0.1, 'board')
    for y in (-2.4, -1.75, -1.1):
        f.box(laths[0], laths[-1], y - 0.02, y + 0.02, 0.1, 0.13, 'board')
    back = t.front([right, rear], [left, rear])
    back.add('wall', outline=[[back.u(right), -4], [back.u(left), -4], *[[back.u(u), y - 0.08] for u, y in profile[1:6]]], reveal=0.1, finish='green')
    south = t.front([right, front], [right, rear])
    door = [-27.2, 0.95, -1.9, 0.05, 'whiteDoor', 0]
    small = [[m, 0.8, -1.2, -0.35, 'white', 0] for m in (-23.7, -30.4)]
    south.holes([door, *small], 'green', -4, 0.4, rear, front, 0.14, 'green')
    for item in [door, *small]:
        south.surround(item, 0.1, 0.03, 'grey', foot=item is not door)
    # landing with steps down to the yard
    south.box(-28.0, -26.4, -4, -1.92, 0, 1.15, 'foot')
    for k in range(4):
        south.box(-28.0 - 0.28 * (k + 1), -28.0 - 0.28 * k, -4, -2.1 - 0.17 * k, 0, 1.1, 'foot')
    u0, u1 = south.span(-28.0, -26.4)
    south.add('railing', **{'from': [u0, -1.92, 1.1]}, to=[u1, -1.92, 1.1], height=0.9, count=10, pattern='bars', finish='iron')
    nord = t.front([left, rear], [left, front])
    lights = [[m, 0.8, -0.55, 0.1, 'white', 0] for m in (-23.2, -25.6, -28.0)]
    nord.holes(lights, 'green', -2.5, 0.4, rear, front, 0.14, 'green')
    for g in (south, nord):
        g.ledge(rear, front, [[0.36, 0.2], [0.48, 0.2], [0.48, 0.32], [0.33, 0.32]], 'gutter')
        for m in ((-23.9, -27.3, -30.6) if g is south else (-23.0, -25.4, -27.8, -30.2)):
            add_dormer(g, m, 1.75, 3.2, 1.0, 0.05, 1.3, 'white', 'board', 'newTile', 'newTile', 0.22)
    cover = t.front([-20, 0], [20, 0])
    for a, b in zip(profile, profile[1:]):
        low, high_ = (a, b) if a[1] < b[1] else (b, a)
        t_points = [[low[0], low[1], front + 0.25], [low[0], low[1], rear - 0.25], [high_[0], high_[1], rear - 0.25], [high_[0], high_[1], front + 0.25]]
        t_plane(cover, t_points, 'newTile')
    for d in (front + 0.27, rear - 0.27):
        cover.add('bar', path=[[cover.u(u), y - 0.05, d] for u, y in profile], radius=0.06, sides=4, finish='board')
    hang_ridge(t, [ridge, front + 0.25], [ridge, rear - 0.25], 7.68, 'newTile')
    add_stack(t, -26.4, -30.0, 6.8, 8.5, 0.6, 0.8, 'brick', 'brick')
    roof = [[[a[0], front, a[1]], [a[0], rear, a[1]], [b[0], rear, b[1]], [b[0], front, b[1]]] for a, b in zip(profile[1:6], profile[2:6])]
    t.mass([[left + 0.1, rear], [right - 0.1, rear], [right - 0.1, front - 0.1], [left + 0.1, front - 0.1]], -4, 0.4, roof)


def add_back_house(t):
    """Grey house beside the gate of the yard: walls from the photos of Am Palais 3, the rest a guess"""
    u0, u1, d0, d1 = -13.45, -5.6, -44.6, -34.1
    ridge, top, front, back = -38.2, 13.2, 7.6, 4.4
    for a, b in (([u0, d0], [u0, d1]), ([u1, d1], [u1, d0])):
        f = t.front(a, b)
        items = [[m, 0.9, y, y + 1.35, 'white', 0] for m in (-37.0, -41.4) for y in (0.8, 3.4)]
        f.add('wall', outline=[[f.u(d0), -5], [f.u(d1), -5], [f.u(d1), front], [f.u(ridge), top - 0.1], [f.u(d0), back]] if a[1] < b[1] else [[f.u(d1), -5], [f.u(d0), -5], [f.u(d0), back], [f.u(ridge), top - 0.1], [f.u(d1), front]], holes=[f.corners(m - w / 2, m + w / 2, s, h) for m, w, s, h, _, _ in items], reveal=0.14, finish='lilac')
        f.glaze(items, -0.12)
        for item in items:
            dress_window(f, item, 0.15, 'red', key=False)
    f = t.front([u1, d0], [u0, d0])
    items = [[m, 1.05, 1.7, 2.8, 'white', 0] for m in (-7.2, -9.6, -12.0)]
    f.holes(items, 'lilac', -5, back, u0, u1, 0.14, 'red')
    for item in items:
        dress_window(f, item, 0.17, 'red', key=False)
    f.add('prism', outline=[[f.u(-12.6), -5], [f.u(-11.7), -5], [f.u(-11.7), 0.9], [f.u(-12.6), 0.9]], d=[0, 0.7], finish='foot')
    f.ledge(u0, u1, [[0.33, back - 0.06], [0.46, back - 0.06], [0.46, back + 0.06], [0.3, back + 0.06]], 'gutter')
    f.pipe(-13.25, -4, back - 0.2, 'gutter')
    g = t.front([u0, d1], [u1, d1])
    g.holes([], 'lilac', -3, front, u0, u1, 0.1, 'lilac')
    levels = [[u0 - 0.15, u1 + 0.15, d0 - 0.45, d1 + 0.3, back - 0.1], [u0 - 0.15, u1 + 0.15, ridge, ridge, top]]
    cover = t.front([-20, 0], [20, 0])
    a, b = u0 - 0.15, u1 + 0.15
    t_plane(cover, [[a, back - 0.1, d0 - 0.45], [b, back - 0.1, d0 - 0.45], [b, top, ridge], [a, top, ridge]], 'tile')
    t_plane(cover, [[a, front - 0.2, d1 + 0.3], [b, front - 0.2, d1 + 0.3], [b, top, ridge], [a, top, ridge]], 'tile')
    hang_ridge(t, [a, ridge], [b, ridge], top + 0.02, 'tile')
    add_stack(t, -11.5, -39.4, 11.4, 14.0, 0.7, 0.9, 'grey', 'grey')
    t.mass([[u0 + 0.1, d0 + 0.1], [u1 - 0.1, d0 + 0.1], [u1 - 0.1, d1], [u0 + 0.1, d1]], -5, back, roof_pieces(levels, ['left', 'right']))


def add_gate(t):
    """Two old piers with urns and an iron gate in front of the arched way; their place comes from the surface model"""
    f = t.front([-15.6, -44.2], [-19.9, -42.9])
    foot = -3.45
    for u in (0, f.width):
        f.add('box', min=[u - 0.78, foot - 0.6, -0.78], max=[u + 0.78, foot + 0.55, 0.78], finish='pier')
        f.add('box', min=[u - 0.56, foot + 0.55, -0.56], max=[u + 0.56, foot + 3.1, 0.56], finish='pier')
        for y0, y1, half in ((0.55, 0.68, 0.64), (2.55, 2.65, 0.62), (3.1, 3.22, 0.68), (3.22, 3.38, 0.8), (3.38, 3.5, 0.88), (3.5, 3.62, 0.6)):
            f.add('box', min=[u - half, foot + y0, -half], max=[u + half, foot + y1, half], finish='pier')
        add_urn(f, u, foot + 3.62, 0, 1.1, 'pier')
        spot = lambda x, z: [f.a[0] + (f.b[0] - f.a[0]) * x / f.width - z * (f.b[1] - f.a[1]) / f.width, f.a[1] + (f.b[1] - f.a[1]) * x / f.width + z * (f.b[0] - f.a[0]) / f.width]
        t.solids.append([spot(u - 0.7, -0.7), spot(u + 0.7, -0.7), spot(u + 0.7, 0.7), spot(u - 0.7, 0.7)])
    a, b, mid = 0.62, f.width - 0.62, f.width / 2
    bow = lambda y, up, n=16: [[a + (b - a) * k / n, foot + y + up * (1 - (2 * k / n - 1) ** 2), 0] for k in range(n + 1)]
    f.add('bar', path=bow(2.35, 0.65), radius=0.028, sides=6, finish='iron')
    f.add('bar', path=bow(2.6, 0.72), radius=0.022, sides=6, finish='iron')
    for k in range(17):
        x = -1 + k / 8
        u = mid + x * (b - a) / 2
        head = foot + 2.35 + 0.65 * (1 - x * x)
        # the right leaf stands open, only its fixed side bars stay
        if k < 9 or k > 14:
            f.add('bar', path=[[u, foot + 0.12, 0], [u, head, 0]], radius=0.013, sides=5, finish='iron')
    for y in (0.14, 1.05, 2.3):
        f.add('bar', path=[[a, foot + y, 0], [mid, foot + y, 0]], radius=0.02, sides=5, finish='iron')
    for side in (-1, 1):
        for size, x, y in ((0.3, 0.42, 3.62), (0.22, 0.95, 3.35), (0.16, 1.35, 3.08)):
            line = [[mid + side * (x + math.cos(k / 9 * math.pi) * size * (1 - k / 22)), foot + y + math.sin(k / 9 * math.pi) * size * (1 - k / 22), 0] for k in range(17)]
            f.add('bar', path=line, radius=0.014, sides=5, finish='iron')
    f.add('bar', path=[[mid, foot + 3.3, 0], [mid, foot + 4.5, 0]], radius=0.02, sides=6, finish='iron')
    for y, r in ((4.0, 0.12), (4.3, 0.08), (4.5, 0.06)):
        f.add('ball', at=[mid, foot + y, 0], size=[r, r * 0.8, r], finish='iron')
