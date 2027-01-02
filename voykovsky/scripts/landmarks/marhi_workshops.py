"""Workshops of the Stroganov school (A. V. Kuznetsov, 1914), Rozhdestvenka 11/4 building 1: measured in the yard photo of um.mos.ru 16556605fc2634 and the lane photo Commons 122679536, details after the other photos of um.mos.ru and Commons 69595995. Walls, studio roof, round tower and stair tower are landmarks of their own, so that rooms can be put behind the openings later. Plan axes are those of the place, heights those of the ground model"""
import math
from kit import Landmark, crown
from marhi_frame import column_cap, face, fluted, free_railing, looks, opening, pedestal, plate, sheets, steel_railing, strip_window
from marhi_kit import console, downpipe, finish_all, sunk
from marhi_gallery import marhi_gallery

lane_z, yard_z, yard_x = -68.6, -50.76, -6.0
lane_rows = ((13.05, 15.65), (16.9, 19.4), (20.65, 23.15), (24.55, 27.0))
yard_rows = ((13.26, 15.6), (16.9, 19.4), (20.65, 23.15), (24.55, 27.0))
deck = 28.5
shaft_foot = 17.0
gallery_roof = 17.1
low_roof = 31.05
gym_x, gym_skin = (-28.1, -6.5), ((-68.45, 31.6), (-66.93, 34.77), (-60.4, 36.05), (-53.87, 34.77), (-52.35, 31.6))
tower_at, tower_right, tower_out = (-2.45, -45.7), (0.575, -0.818), (0.818, 0.575)


def marhi_workshops():
    return [add_walls(), add_studio_roof(), add_round_tower(), add_stair_tower(), marhi_gallery()]


def add_walls():
    t = Landmark('marhi-workshops-walls', 'МАРХИ, новый корпус 1914 года', [0, 0], 0, [1, 0], [15518317])
    finish_all(t, looks)
    mesh = [[0, 0]] + [[k % 2, k / 12] for k in range(1, 13)]
    t.data['patterns']['mesh'] = [dict(path=mesh, radius=0.005), dict(path=[[1 - u, y] for u, y in mesh], radius=0.005)]
    add_lane_bays(t, 16.6, -1.27, [(0.85, 8.3), (9.82, 17.2)], 9.06, 11.6)
    corner = face(t, [18.64, -66.61], [15.96, -69.29])
    corner.add('wall', outline=[[0.0, 11.0], [3.5, 11.0], [3.5, 30.6], [0.0, 30.6]], holes=[], reveal=0.1, d=-0.02, finish='lane')
    corner_pair(corner, 1.895, 28.7, 15.55, 'lane', 3.0, 1.22)
    corner.add('bar', path=[[-0.1, 16.5, 0.25], [-0.08, 16.25, 0.3], [0.15, 15.98, 0.8], [2.35, 15.72, 0.84], [2.55, 15.6, 0.95], [2.58, 14.9, 1.06]], radius=0.085, sides=10, finish='zinc')
    pedestal(corner, 1.895, 3.5, 0.95, 11.0, 15.5, 'lane', 0, [12.25, 13.15, 14.05, 14.95])
    face(t, [17.55, -68.55], [16.55, -68.55]).box(0, 1.0, 28.4, 31.2, -0.3, 0, 'lane')
    add_lane_pavilion(t, -1.27, -6.27, 3.3)
    add_lane_middle(t, -6.27, -22.27)
    add_lane_pavilion(t, -22.27, -27.27, 1.05)
    add_lane_bays(t, -27.27, -46.76, [(0.67, 8.12), (9.42, 16.52)], 8.77, 8.6)
    west = face(t, [-27.59, lane_z], [-46.76, lane_z])
    corner_pair(west, 17.69, 28.4, 15.55, 'lane', 2.9)
    pedestal(west, 17.69, 3.0, 0.85, 8.1, 15.5, 'lane', 0, [9.55, 10.45, 11.35, 12.25, 13.15, 14.05, 14.95])
    add_lane_bays(t, -46.76, -54.6, [(0.6, 6.9)], 7.25, 7.6)
    face(t, [-54.6, lane_z], [-54.6, lane_z + 2.8]).box(0, 2.8, 7.1, 31.1, -0.3, 0, 'lane')
    add_gable(t)
    add_cross_front(t)
    add_long_front(t)
    add_court(t)
    t.mass([[-46.7, -50.0], [-46.7, -68.5], [16.6, -68.6], [18.7, -66.8], [18.9, -50.8], [-1, -50.8], [-6.05, -41.8], [-6.05, -25.3], [-8.8, -25.2], [-8.8, -22.3], [-23.9, -22.0], [-24.5, -50.1]], 8.5, deck, [[[-46.7, -50.8, deck], [18.9, -50.8, deck], [18.7, -68.6, deck], [-46.7, -68.5, deck]], [[-23.9, -22.0, deck], [-6.05, -22.3, deck], [-6.05, -50.8, deck], [-24.5, -50.8, deck]]])
    return t


def three(t, a, b, sill, head, pier=0.35):
    """Upper row: three windows with narrow piers in one bay"""
    wide = (b - a - 2 * pier) / 3
    return [opening(t, a + i * (wide + pier), a + i * (wide + pier) + wide, sill, head, pane=0.43) for i in range(3)]


def add_lane_bays(t, x0, x1, bays, column, low):
    """Section of the lane front with two wide bays and a half column between them"""
    f = face(t, [x0, lane_z], [x1, lane_z])
    upper = [opening(t, a, b, *row, pane=0.43) for row in lane_rows[1:3] for a, b in bays]
    upper += [item for a, b in bays for item in three(t, a, b, *lane_rows[3])]
    ground = [opening(t, a, b, *lane_rows[0], finish='black', pane=0.43) for a, b in bays]
    f.holes(upper + ground, 'lane', 12.9, 29.0, 0, f.width, 0.3, 'trimLane')
    sheets(f, upper + ground)
    joints = [y for y in (9.6, 10.6, 11.7, 12.9) if y >= low]
    cellar = [opening(t, a, b, 10.05, 12.3, finish='black') for a, b in bays] if low < 9 else []
    f.holes(cellar, 'lane', low - 0.5, 12.9, 0, f.width, 0.35, 'trimLane', joints=None if cellar else joints, d=0.06)
    f.ledge(0, f.width, [[0.06, 12.8], [0.14, 12.83], [0.14, 12.92], [0, 12.96]], 'dark')
    for a, b in bays:
        f.add('railing', **{'from': [a, lane_rows[0][0], -0.1], 'to': [b, lane_rows[0][0], -0.1]}, height=2.58, count=round((b - a) / 0.2), pattern='mesh', finish='iron')
        sunk(f, a - 0.12, b + 0.12, 27.25, 27.5, 0.0, 'trimLane', 0.04, 0.02)
    pedestal(f, column, 1.95, 0.75, low - 0.5, 15.85, 'lane', 0, [y for y in (10.45, 11.35, 12.25, 13.15, 14.05, 14.95) if y > low])
    fluted(f, column, 1.35, 0.62, 15.92, 28.75, 'lane')
    f.add('turned', at=[column, 28.75, 0], shape=[[0.68, 0], [0.74, 0.05], [0.74, 0.12], [0.5, 0.26], [0, 0.34]], sides=20, finish='dark')
    for a, b in ((0, column - 0.6), (column + 0.6, f.width)):
        f.ledge(a, b, crown(27.65, 1.05, 0.42), 'trimLane')
        f.ledge(a, b, [[0.4, 28.68], [0.46, 28.66], [0.46, 28.72], [0, 28.86]], 'dark')
    add_band(t, f, 0.1, f.width - 0.1, 29.0, 31.0, 0)
    add_catwalk(f, 0.1, f.width - 0.1, 31.36, 0.05, 0.85)


def add_band(t, f, a, b, sill, head, d):
    """Glazed wall of the studio under the roof, in lengths of about five metres between steel posts"""
    count = max(round((b - a) / 5), 1)
    step = (b - a) / count
    for i in range(count):
        left, right = a + i * step, a + (i + 1) * step
        f.add('window', rect=[left + 0.06, right - 0.06, sill, head], d=d, style=strip_window(t, step - 0.12, head - sill, share=0.45))
        f.box(right - 0.07, right + 0.07, sill, head, d - 0.1, d + 0.09, 'rust')
    f.box(a, b, head, head + 0.12, d - 0.3, d + 0.1, 'rust')


def add_catwalk(f, a, b, y, d0, d1):
    """Steel gangway above the studio glass"""
    for k in range(5):
        d = d0 + (d1 - d0) * k / 4
        f.box(a, b, y, y + 0.035, d - 0.05, d + 0.05, 'rust')
    f.box(a, b, y - 0.12, y + 0.06, d1 - 0.04, d1, 'rust')
    steel_railing(f, a, b, y, d1)
    count = max(round((b - a) / 1.9), 1)
    for i in range(count + 1):
        u = a + (b - a) * i / count
        f.add('bar', path=[[u, y - 0.45, d0 - 0.05], [u, y - 0.06, d1 - 0.05]], radius=0.025, sides=4, finish='rust')


def add_lane_pavilion(t, x0, x1, deep):
    """Narrow projecting part with one window to a floor and a crowned top storey that reaches deep metres back to the roof behind"""
    out = 0.8
    f = face(t, [x0, lane_z - out], [x1, lane_z - out])
    mid = f.width / 2
    rows = [opening(t, mid - 0.9, mid + 0.9, *row) for row in lane_rows]
    low = 11.0 if x0 > -10 else 9.4
    f.holes(rows, 'lane', 12.9, 29.2, 0, f.width, 0.3, 'trimLane')
    sheets(f, rows)
    cellar = [opening(t, mid - 0.9, mid + 0.9, max(low + 0.3, 11.0), 12.25, finish='black')]
    f.holes(cellar, 'lane', low - 0.5, 12.9, 0, f.width, 0.35, 'trimLane', joints=[y for y in (10.2, 11.1, 12.0, 12.9) if y > low], d=0.1)
    f.ledge(0, f.width, [[0.1, 12.76], [0.2, 12.8], [0.2, 12.92], [0, 12.98]], 'dark', wrap=0.1)
    for side in (-1, 1):
        m = mid + side * 1.8
        f.box(m - 0.7, m + 0.7, 12.95, 28.9, -0.05, 0.25, 'lane')
        for y in range(8):
            f.box(m - 0.705, m + 0.705, 14.5 + y * 1.9, 14.512 + y * 1.9, 0, 0.253, 'trimLane')
        for y0, y1, over in ((28.9, 29.05, 0.04), (29.05, 29.5, 0.0), (29.5, 29.65, 0.05), (29.65, 29.95, 0.1), (29.95, 30.1, 0.16)):
            f.box(m - 0.7 - over, m + 0.7 + over, y0, y1, -0.1, 0.25 + over, 'trimLane')
        for k in (-1, 0, 1):
            f.add('ball', at=[m + k * 0.3, 29.27, 0.25], size=[0.1, 0.15, 0.06], finish='trimLane')
        f.box(m - 0.89, m + 0.89, 30.1, 30.15, -0.1, 0.43, 'dark')
        g = face(t, [x0, lane_z], [x0, lane_z - out]) if side < 0 else face(t, [x1, lane_z - out], [x1, lane_z])
        g.add('wall', outline=[[0, low - 0.5], [out, low - 0.5], [out, 33.3], [0, 33.3]], holes=[], reveal=0.1, d=0, finish='lane')
    add_lane_crown(t, f, mid, deep)
    for u in (-0.16, f.width + 0.16):
        f.add('bar', path=[[u, low + 1.4, 0.0], [u, 29.8, 0.0]], radius=0.06, sides=8, finish='zinc')
        f.add('turned', at=[u, 29.75, 0], shape=[[0.06, 0], [0.16, 0.22], [0.16, 0.36], [0.01, 0.36]], sides=10, finish='zinc')
    t.solids.append([[x1, lane_z], [x0, lane_z], [x0, lane_z - out - 0.25], [x1, lane_z - out - 0.25]])


def add_lane_crown(t, f, mid, deep):
    """Top storey of a pavilion: octagonal window between banded columns with scrolls, under a curved sheet roof"""
    y0, y1, half, cut = 30.35, 32.0, 0.85, 0.42
    hole = [[mid - half + cut, y0], [mid + half - cut, y0], [mid + half, y0 + cut], [mid + half, y1 - cut], [mid + half - cut, y1], [mid - half + cut, y1], [mid - half, y1 - cut], [mid - half, y0 + cut]]
    f.add('wall', outline=[[mid - 2.3, 29.2], [mid + 2.3, 29.2], [mid + 2.3, 33.0], [mid - 2.3, 33.0]], holes=[hole], reveal=0.3, d=0.12, finish='lane')
    f.add('window', rect=[mid - half, mid + half, y0, y1], d=-0.17, style=strip_window(t, 2 * half, y1 - y0, pane=0.57))
    f.add('trim', path=hole[::-1], shape=[[0, 0.1], [0, 0.22], [0.14, 0.22], [0.18, 0.1]], isClosed=True, finish='trimLane')
    f.add('trim', path=hole[::-1], shape=[[0.1, 0.1], [0.1, 0.3], [0.26, 0.3], [0.28, 0.1]], isClosed=True, finish='trimLane')
    f.add('prism', outline=[[mid - 0.24, y1 - 0.14], [mid + 0.24, y1 - 0.14], [mid + 0.38, y1 + 0.66], [mid - 0.38, y1 + 0.66]], d=[0.1, 0.46], finish='trimLane')
    for side in (-1, 1):
        for place in (1.34, 2.04):
            u = mid + side * place
            f.add('turned', at=[u, 30.15, 0.22], shape=[[0.25, 0], [0.25, 1.6]], sides=14, finish='trimLane')
            for k in range(4):
                f.box(u - 0.28, u + 0.28, 30.22 + k * 0.38, 30.44 + k * 0.38, 0, 0.52, 'trimLane')
        m = mid + side * 1.69
        f.box(m - 0.66, m + 0.66, 31.68, 31.84, 0, 0.52, 'trimLane')
        scroll(f, m - side * 0.14, 32.2, 0.52, side, 0.42, 'trimLane')
        f.box(min(m, m + side * 0.64), max(m, m + side * 0.64), 31.84, 32.62, 0, 0.42, 'trimLane')
        f.box(mid + min(side * 0.85, side * 1.14), mid + max(side * 0.85, side * 1.14), 31.02, 31.3, 0.1, 0.36, 'trimLane')
    a, b = mid - 2.14, mid + 2.14
    f.ledge(a, b, [[0.1, 32.6], [0.5, 32.64], [0.54, 32.78], [0.62, 32.84], [0.62, 32.98], [0.7, 33.04], [0.7, 33.2], [-0.2, 33.22]], 'trimLane', wrap=0.8)
    f.ledge(a, b, [[0.68, 33.18], [0.75, 33.18], [0.75, 33.24], [-0.3, 33.3]], 'dark', wrap=1.0)
    bow = [[mid + math.cos(k / 12 * math.pi) * 1.75, 33.2 + math.sin(k / 12 * math.pi) * 0.95] for k in range(13)]
    f.add('prism', outline=[[mid - 1.75, 33.15], [mid + 1.75, 33.15], *bow], d=[0.1 - deep, 0.66], finish='trimLane')
    cap = [[mid + (u - mid) * 1.03, y + 0.05] for u, y in bow]
    f.add('prism', outline=[*cap, *[[u, y] for u, y in bow][::-1]], d=[-deep, 0.6], finish='dark')
    if deep > 2:
        (x0, z), (x1, _) = f.a, f.b
        for p, q in (([x1, z + deep], [x0, z + deep]), ([x0, z + deep], [x0, z]), ([x1, z], [x1, z + deep])):
            side = face(t, p, q)
            side.add('wall', outline=[[0, low_roof], [side.width, low_roof], [side.width, 33.3], [0, 33.3]], holes=[], reveal=0.1, d=0, finish='lane')


def scroll(f, u, y, radius, side, d, finish):
    """Flat round disc with a spiral of two and a half turns on it"""
    f.add('turned', at=[u, y, d - 0.3], shape=[[radius, 0], [radius, 0.34]], sides=24, flat=True, finish=finish)
    line = []
    for k in range(41):
        angle, r = k / 40 * 5 * math.pi, radius * (0.97 - 0.8 * k / 40)
        line.append([u + side * math.sin(angle) * r, y + math.cos(angle) * r])
    f.add('trim', path=line, shape=[[-0.03, d + 0.03], [-0.02, d + 0.09], [0.02, d + 0.09], [0.03, d + 0.03]], finish=finish)
    f.add('ball', at=[u, y, d + 0.05], size=[0.07, 0.07, 0.05], finish=finish)


def add_lane_middle(t, x0, x1):
    """Three bays of 5.36 m with fluted half columns between them"""
    f = face(t, [x0, lane_z], [x1, lane_z])
    step, mid = 5.36, f.width / 2
    middles = [mid + step * i for i in (-1, 0, 1)]
    low = 10.2
    rows = [opening(t, m - 1.97, m + 1.97, *row, pane=0.49) for row in lane_rows for m in middles]
    f.holes(rows, 'lane', 12.9, 29.0, 0, f.width, 0.3, 'trimLane')
    sheets(f, rows)
    cellar = [opening(t, m - 1.7, m + 1.7, 11.4, 12.3, finish='black') for m in middles]
    f.holes(cellar, 'lane', low - 1.0, 12.9, 0, f.width, 0.35, 'trimLane', joints=[10.2, 11.1, 12.0, 12.9], d=0.06)
    f.ledge(0, f.width, [[0.06, 12.8], [0.14, 12.83], [0.14, 12.92], [0, 12.96]], 'dark')
    f.ledge(0, f.width, [[0, 27.66], [0.05, 27.7], [0.05, 27.76], [0.09, 27.8], [0.09, 27.86], [0, 27.9]], 'trimLane')
    for u in [mid + step * i for i in (-1.5, -0.5, 0.5, 1.5)]:
        pedestal(f, u, 1.7, 0.85, low - 1.0, 12.95, 'lane', 0, [10.2, 11.1, 12.0])
        fluted(f, u, 1.35, 0.72, 13.02, 28.85, 'lane')
        column_cap(f, u, 1.35, 0.72, 28.85, 'trimLane', tall=0.9)
    f.ledge(0, f.width, crown(28.6, 1.1, 0.4), 'trimLane')
    f.ledge(0, f.width, [[0.38, 29.7], [0.46, 29.68], [0.46, 29.74], [-0.3, 29.86]], 'dark')
    f.box(0, f.width, 29.0, 29.8, -0.35, -0.02, 'lane')
    add_band(t, f, 0.1, f.width - 0.1, 29.8, 31.3, -0.2)
    f.box(0, f.width, 31.42, 31.66, -0.35, 0.02, 'dark')
    steel_railing(f, 0.1, f.width - 0.1, 29.75, 0.2, 0.95)


def add_gable(t):
    """East end beside the stair tower, seen from the gate on the lane"""
    f = face(t, [18.7, -64.4], [18.66, -66.95])
    rows = [opening(t, 0.3, 2.3, *row) for row in lane_rows[1:]] + [opening(t, 0.3, 2.3, 13.3, 15.65)]
    f.holes(rows, 'lane', 11.0, 29.0, 0, f.width, 0.3, 'trimLane')
    sheets(f, rows)
    f.ledge(0, f.width, crown(27.65, 1.05, 0.42), 'trimLane')
    f.add('bar', path=[[2.3, 16.9, 0.2], [2.3, 28.4, 0.2]], radius=0.085, sides=10, finish='zinc')
    f.add('turned', at=[2.3, 28.3, 0.2], shape=[[0.085, 0], [0.2, 0.25], [0.2, 0.42], [0.01, 0.42]], sides=10, finish='zinc')
    f.add('bar', path=[[2.3, 16.95, 0.2], [2.3, 16.45, 0.2]], radius=0.085, sides=8, finish='zinc')
    face(t, [19.0, -64.38], [18.6, -64.38]).add('wall', outline=[[0, 11.0], [0.4, 11.0], [0.4, 29.9], [0, 29.9]], holes=[], reveal=0.1, d=0, finish='lane')


def corner_pair(f, m, top, foot, kind, wide=2.9, column=1.1):
    """Two fluted columns on one block, a sunk strip between them, a scroll under the common plate"""
    half, trim = wide / 2, 'trimLane' if kind == 'lane' else 'trimYard'
    for side in (-1, 1):
        fluted(f, m + side * (half - column / 2), column, 0.62, foot, top, kind)
    f.box(m - 0.4, m + 0.4, foot, top, 0, 0.3, kind)
    for low, high in ((foot + 0.2, top - 1.9), (top - 1.75, top - 0.95)):
        sunk(f, m - 0.27, m + 0.27, low, high, 0.3, trim, 0.05, 0.04)
    console(f, m, 0.62, top - 0.85, top + 0.02, 0.3, 0.62, trim)
    for side in (-1, 1):
        f.add('ball', at=[m + side * 0.33, top - 0.3, 0.62], size=[0.05, 0.22, 0.22], finish=trim)
    for y0, y1, over in ((0, 0.16, 0.03), (0.16, 0.34, 0.1), (0.34, 1.05, 0.2)):
        f.add('slab', outline=plate(m, 0, half + over, 0.72 + over, 0.5), y=[top + y0, top + y1], finish=trim)
    f.add('slab', outline=plate(m, 0, half + 0.27, 1.0, 0.52), y=[top + 1.05, top + 1.17], finish='dark')


def add_cross_front(t):
    """Wing along the yard, from the main house to the round tower"""
    f = face(t, [yard_x, -25.31], [yard_x, -40.9])
    rows = [opening(t, 2.7, 14.75, *row) for row in yard_rows[1:3]]
    rows += [opening(t, a, b, *yard_rows[3]) for a, b in ((2.7, 6.38), (6.72, 10.75), (11.15, 14.75))]
    ground = [opening(t, 2.9, 5.95, *yard_rows[0]), opening(t, 6.05, 9.6, *yard_rows[0])]
    # open to the vestibule behind the gallery
    inside = [(11.6 + 15.55) / 2, 3.95, 11.2, 15.95, None, 0]
    f.holes([*rows, *ground, inside], 'yard', 10.6, 28.1, 0, f.width, 0.3, 'trimYard')
    sheets(f, rows + ground)
    corner_pair(f, 1.35, 28.9, 15.8, 'yard', 2.75)
    pedestal(f, 1.35, 3.0, 0.85, 10.6, 15.7, 'yard', 0, [11.5, 12.4, 13.3, 14.2, 15.05])
    f.ledge(2.75, 15.0, [[0, 27.75], [0.08, 27.8], [0.12, 27.95], [0.34, 28.02], [0.34, 28.22], [0.4, 28.28], [0.4, 28.42], [0, 28.5]], 'trimYard')
    f.ledge(2.75, 15.0, [[0.38, 28.4], [0.45, 28.39], [0.45, 28.44], [-1.5, 28.56]], 'dark')
    steel_railing(f, 2.9, 15.0, 28.5, 0.15, 0.95)
    u = 5.6
    f.add('box', min=[u - 0.42, 16.2, 0.05], max=[u + 0.42, 16.8, 0.38], finish='white')
    f.add('turned', at=[u + 0.1, 16.5, 0.37], shape=[[0.22, 0], [0.22, 0.02]], sides=14, flat=True, finish='iron')
    add_canopy(f)
    g = face(t, [-8.77, -22.2], [-8.77, -25.25])
    link = [opening(t, 0.3, 2.75, *row) for row in yard_rows]
    g.holes(link, 'yard', 13.0, 28.1, 0, g.width, 0.3, 'trimYard')
    sheets(g, link)
    g.box(0, g.width, 10.6, 13.0, -3.0, -2.9, 'black')
    g.box(0, g.width, 27.9, 28.3, -0.1, 0.3, 'trimYard')
    steel_railing(g, 0, g.width, 28.5, 0.1, 0.95)
    face(t, [-8.77, -25.28], [yard_x, -25.31]).add('wall', outline=[[0, 10.5], [2.77, 10.5], [2.77, 28.9], [0, 28.9]], holes=[], reveal=0.1, d=0, finish='yard')


def add_canopy(f):
    """Lean-to of corrugated sheet over the cellar stairs"""
    a, b = 2.9, 10.4
    f.add('plane', points=[[a, 12.45, 1.75], [b, 12.45, 1.75], [b, 13.12, 0.02], [a, 13.12, 0.02]], finish='dark')
    for k in range(round((b - a) / 0.22)):
        u = a + 0.1 + k * 0.22
        f.add('bar', path=[[u, 12.47, 1.78], [u, 13.14, 0.03]], radius=0.035, sides=5, finish='dark')
    for u in (a + 0.05, a + 2.5, a + 5.0, b - 0.05):
        f.box(u - 0.04, u + 0.04, 11.0, 12.5, 1.6, 1.68, 'iron')
    f.box(a, b, 10.8, 11.75, 1.55, 1.75, 'yard')


def add_long_front(t):
    """Wing along the yard above the gallery, from the round tower to the stair tower"""
    f = face(t, [1.0, yard_z], [18.95, yard_z])
    rows = [opening(t, 0.9, 15.3, *row) for row in yard_rows[1:3]]
    rows += [opening(t, a, b, *yard_rows[3]) for a, b in ((0.9, 5.6), (5.95, 10.35), (10.75, 15.3))]
    f.holes(rows, 'yard', gallery_roof, 29.05, 0, f.width, 0.3, 'trimYard')
    sheets(f, rows)
    f.ledge(0.3, 15.5, [[0, 27.75], [0.08, 27.8], [0.12, 27.95], [0.34, 28.02], [0.34, 28.22], [0.4, 28.28], [0.4, 28.42], [0, 28.5]], 'trimYard')
    f.ledge(0.3, 15.5, [[0.38, 28.4], [0.45, 28.39], [0.45, 28.44], [0, 28.5]], 'dark')
    add_band(t, f, 0.4, 15.4, 29.08, 31.0, 0.02)
    add_catwalk(f, 0.2, 15.6, 31.2, 0.05, 0.85)
    corner_pair(f, 16.8, 29.5, gallery_roof, 'yard')
    g = face(t, [18.95, yard_z], [18.93, -52.9])
    slits = [opening(t, 0.9, 1.5, *row) for row in yard_rows[1:]]
    g.holes(slits, 'yard', gallery_roof, 29.05, 0, g.width, 0.3, 'trimYard')
    sheets(g, slits)


def add_court(t):
    """Plain fronts to the closed court behind"""
    runs = (([-46.7, -50.0], [-24.6, -50.15]), ([-24.58, -50.15], [-23.89, -21.91]), ([-46.72, lane_z], [-46.76, -49.97]))
    for a, b in runs:
        f = face(t, a, b)
        count = max(round(f.width / 4.75), 1)
        step = f.width / count
        items = [opening(t, step * i + 0.7, step * (i + 1) - 0.7, *row) for row in yard_rows for i in range(count)]
        f.holes(items, 'court', 8.5, 28.5, 0, f.width, 0.3, 'court')
        f.ledge(0, f.width, [[0, 27.9], [0.25, 28.05], [0.25, 28.4], [0, 28.5]], 'court')


def add_studio_roof():
    """Roofs behind the fronts: studios on both former terraces, the gym between the pavilions, the glass workshop over the yard wing and low sheet roofs between them"""
    t = Landmark('marhi-workshops-roof', 'МАРХИ, новый корпус: крыша мастерских', [0, 0], 0, [1, 0], [])
    finish_all(t, looks)
    g = t.front([0, 0], [60, 0])
    decks = ([[-46.7, -51.0], [-28.1, -51.0], [-28.1, -52.4], [-22.3, -52.4], [-22.3, -25.4], [-9.5, -25.4], [-9.5, -27.5], [-6.3, -27.5], [-6.3, -42.1], [-6.05, -42.1], [-6.05, -25.35], [-8.8, -25.35], [-8.8, -22.3], [-23.95, -22.0], [-24.5, -50.1], [-46.7, -50.0]],
             [[17.45, -67.8], [18.7, -66.8], [18.9, -50.8], [17.45, -50.8]])
    for outline in decks:
        g.add('slab', outline=outline, y=[deck - 0.2, deck], finish='sheet')
    add_studios(t, g)
    add_gym(t, g)
    add_glass_workshop(t, g)
    add_low_roofs(t, g)
    return t


def add_studios(t, g):
    """Steep roofs on steel frames: glass to the lane and the yard, a flat top of sheet metal"""
    top = 34.3
    profile = [[0, deck], [17.6, deck], [17.6, 31.15], [15.0, top + 0.05], [2.0, top + 0.05], [1.6, 33.35], [0, 31.15]]
    for left, right in ((-46.7, -28.1), (-1.0, 17.5)):
        sloped(g, [[left, 31.15, -50.9], [right, 31.15, -50.9], [right, 33.3, -52.5], [left, 33.3, -52.5]])
        g.add('plane', points=[[left, 33.3, -52.5], [right, 33.3, -52.5], [right, top, -52.9], [left, top, -52.9]], finish='yard')
        sloped(g, [[right, 31.15, -68.5], [left, 31.15, -68.5], [left, top, -65.9], [right, top, -65.9]])
        g.add('slab', outline=[[left, -66.0], [right, -66.0], [right, -52.8], [left, -52.8]], y=[top, top + 0.1], finish='dark')
        free_railing(g, [[left + 0.3, -53.2, top + 0.1], [right - 0.2, -53.2, top + 0.1], [right - 0.2, -65.6, top + 0.1], [left + 0.3, -65.6, top + 0.1]])
        t.mass([[left + 0.1, -51.5], [right - 0.1, -51.5], [right - 0.1, -67.8], [left + 0.1, -67.8]], deck, 33.6)
    end = face(t, [17.52, -50.9], [17.52, -68.5])
    end.add('wall', outline=profile, holes=[], reveal=0.1, d=0, finish='yard')
    end.add('trim', path=profile[2:][::-1], shape=[[-0.06, -0.3], [-0.06, 0.08], [0.06, 0.08], [0.06, -0.3]], finish='dark')
    downpipe(end, 2.6, deck, 33.9, 'zinc')
    mirrored = [[17.6 - u, y] for u, y in profile][::-1]
    face(t, [-46.7, -68.5], [-46.7, -50.9]).add('wall', outline=mirrored, holes=[], reveal=0.1, d=0, finish='lane')
    passage = [[6.7, 28.12], [9.6, 28.12], [9.6, 30.24], [6.7, 30.24]]
    face(t, [-1.0, -68.5], [-1.0, -50.9]).add('wall', outline=[[u, 27.9 if y == deck else y] for u, y in mirrored], holes=[passage], reveal=0.1, d=0, finish='yard')
    # what the west studio shows beside the lower eaves of the gym
    face(t, [-28.1, -50.9], [-28.1, -53.65]).add('wall', outline=[[0, deck - 0.2], [1.45, deck - 0.2], [1.45, 31.6], [2.745, top], [2.0, top], [1.6, 33.3], [0, 31.15]], holes=[], reveal=0.1, d=0, finish='yard')


def add_gym(t, g):
    """Roof of the gym after its three-hinged arches: steep glass to the lane and the yard, gentle sheet metal to the ridge"""
    (left, right), (lane, steep, ridge, back, yard) = gym_x, gym_skin
    sloped(g, [on(right, lane), on(left, lane), on(left, steep), on(right, steep)])
    sloped(g, [on(right, steep), on(left, steep), on(left, ridge), on(right, ridge)], **seams)
    sloped(g, [on(left, yard), on(right, yard), on(right, back), on(left, back)])
    sloped(g, [on(left, back), on(right, back), on(right, ridge), on(left, ridge)], **seams)
    court = face(t, [left, yard[0]], [right, yard[0]])
    court.add('wall', outline=[[0, deck - 0.2], [5.8, deck - 0.2], [5.8, low_roof - 0.1], [court.width, low_roof - 0.1], [court.width, yard[1]], [0, yard[1]]], holes=[], reveal=0.1, d=0, finish='court')
    verge = [[-0.06, -0.3], [-0.06, 0.08], [0.06, 0.08], [0.06, -0.3]]
    west = face(t, [left, lane[0]], [left, yard[0]])
    line = [[z - lane[0], y] for z, y in gym_skin]
    items = [opening(t, a - lane[0], b - lane[0], sill, head) for a, b, sill, head in ((-67.3, -63.3, 28.54, 33.54), (-57.5, -53.5, 28.54, 33.54), (-61.3, -59.5, 30.34, 33.54))]
    door = [[-60.4 - lane[0], 1.8, 28.12, 30.14, None, 0]]
    west.add('wall', outline=[[0, 27.5], [west.width, 27.5], *line[::-1]], holes=[west.corners(m - w / 2, m + w / 2, sill, head) for m, w, sill, head, _, _ in items + door], reveal=0.3, d=0, finish='yard')
    west.glaze(items, -0.3)
    west.add('trim', path=line, shape=verge, finish='dark')
    east = face(t, [right, yard[0]], [right, lane[0]])
    line = [[yard[0] - z, y] for z, y in gym_skin[::-1]]
    hall = [[0, low_roof - 0.1], [2.95, low_roof - 0.1], [2.95, 27.5]]
    east.add('wall', outline=[*hall, [east.width, 27.5], *line[::-1]], holes=[east.corners(yard[0] + 58.9, yard[0] + 61.8, 28.12, 30.24)], reveal=0.1, d=0, finish='yard')
    east.add('trim', path=line, shape=verge, finish='dark')
    t.mass([[left + 0.1, -53.0], [right - 0.1, -53.0], [right - 0.1, -67.6], [left + 0.1, -67.6]], deck, 34.6)


def add_glass_workshop(t, g):
    """Studio of the yard wing under a gable roof all of glass, with glazed walls below its eaves"""
    west, east, north, south, middle, eaves, ridge = -22.3, -6.3, -42.1, -27.5, -14.1, 30.57, 34.35
    for a, b in (([east, south], [east, north]), ([west, north], [west, south])):
        f = face(t, a, b)
        add_band(t, f, 0.05, f.width - 0.05, deck, eaves - 0.12, 0)
    sloped(g, [[east, eaves, south], [east, eaves, north], [middle, ridge, north], [middle, ridge, south]])
    sloped(g, [[west, eaves, north], [west, eaves, south], [middle, ridge, south], [middle, ridge, north]])
    sloped(g, [[west, deck, south], [middle, deck, south], [middle, ridge, south], [west, eaves, south]], rails=(0.45, 1))
    sloped(g, [[middle, deck, south], [east, deck, south], [east, eaves, south], [middle, ridge, south]], rails=(0.45, 1))
    share = (low_roof - eaves) / (ridge - eaves)
    sloped(g, [[east + (middle - east) * share, low_roof, north], [middle, low_roof, north], [middle, ridge, north], [east + (middle - east) * share, low_roof, north]])
    sloped(g, [[middle, low_roof, north], [west + (middle - west) * share, low_roof, north], [west + (middle - west) * share, low_roof, north], [middle, ridge, north]])
    g.add('bar', path=[[middle, ridge + 0.02, south], [middle, ridge + 0.02, north]], radius=0.09, sides=6, finish='zinc')
    for height in (0.35, 0.7, 1.05):
        g.add('bar', path=[[middle, ridge + height, south - 0.3], [middle, ridge + height, north + 0.6]], radius=0.025, sides=4, finish='rust')
    for i in range(9):
        z = south - 0.3 + (north - south + 0.9) * i / 8
        g.add('bar', path=[[middle, ridge, z], [middle, ridge + 1.05, z]], radius=0.03, sides=4, finish='rust')
    t.mass([[west + 0.1, south - 0.1], [east - 0.1, south - 0.1], [east - 0.1, north + 0.1], [west + 0.1, north + 0.1]], deck, 32.4)


def add_low_roofs(t, g):
    """Flat sheet roofs over the stair hall with the ways beside it, and over the room south of the glass workshop"""
    tower = [at(r, o) for r, o in ((5.2, -1.7), (4.2, -0.6), *ring(3.6, -2.62, 50, -50, 8), (-4.2, -0.6), (-5.6, -2.6))]
    hall = [[-22.3, -52.35], [-6.5, -52.35], [-6.5, -66.1], [-1.0, -66.1], [-1.0, -50.9], *tower, [-8.9, -42.1], [-22.3, -42.1]]
    south = [[-22.35, -27.5], [-9.45, -27.5], [-9.45, -25.35], [-22.35, -25.35]]
    for outline in (hall, south):
        g.add('slab', outline=outline, y=[low_roof - 0.1, low_roof], finish='sheet')
    for a, b in (([-22.3, -52.35], [-22.3, -42.1]), ([-22.3, -27.5], [-22.3, -25.4]), ([-22.3, -25.4], [-9.5, -25.4]), ([-9.5, -25.4], [-9.5, -27.5])):
        f = face(t, a, b)
        f.add('wall', outline=[[0, deck - 0.2], [f.width, deck - 0.2], [f.width, low_roof - 0.1], [0, low_roof - 0.1]], holes=[], reveal=0.1, d=0, finish='yard')
    t.mass([[-22.2, -25.5], [-9.6, -25.5], [-9.6, -27.4], [-22.2, -27.4]], deck, low_roof)
    t.mass([[-22.2, -42.2], [-9.0, -42.2], [-6.6, -52.2], [-22.2, -52.2]], deck, low_roof)
    t.mass([[-6.4, -52.0], [-1.1, -52.0], [-1.1, -66.0], [-6.4, -66.0]], deck, low_roof)
    for x, z, foot, tall, r in ((-8.3, -26.5, deck, 4.7, 0.3), (-1.5, -52.25, low_roof, 4.8, 0.36)):
        g.add('turned', at=[x, foot, z], shape=[[r, 0], [r, tall - 0.9], [r * 1.25, tall - 0.88], [r * 1.25, tall - 0.1], [r * 1.1, tall], [0, tall]], sides=18, finish='zinc')


seams = dict(finish='sheet', rib='sheet', step=0.65, radius=0.018, rails=())


def sloped(g, corners, finish='glassRoof', rib='rust', step=0.95, radius=0.03, rails=(0.5, 1)):
    """Sloping plane with ribs; corners [x, height, z] seen from outside: foot left, foot right, head right, head left"""
    flat = [p for k, p in enumerate(corners) if p != corners[k - 1]]
    g.add('plane', points=flat, finish=finish)
    a, b, c, d = corners
    count = max(round(max(math.dist(a, b), math.dist(d, c)) / step), 1)
    for i in range(count + 1):
        foot, head = between(a, b, i / count), between(d, c, i / count)
        if math.dist(foot, head) > 0.1:
            g.add('bar', path=[foot, head], radius=radius, sides=4, finish=rib)
    for share in rails:
        g.add('bar', path=[between(a, d, share), between(b, c, share)], radius=0.035, sides=4, finish=rib)


def between(p, q, share):
    return [p[k] + (q[k] - p[k]) * share for k in range(3)]


def on(x, point):
    """Point [z, height] of a section at the place x"""
    return [x, point[1], point[0]]


def at(r, o):
    """Place on the round tower: r to the right, o outwards from its middle"""
    return [round(tower_at[i] + tower_right[i] * r + tower_out[i] * o, 4) for i in (0, 1)]


def ring(radius, middle, a0, a1, count):
    """Points [r, o] on a circle, from left to right; angles in degrees from the front"""
    return [[math.sin(math.radians(a0 + (a1 - a0) * k / count)) * radius, middle + math.cos(math.radians(a0 + (a1 - a0) * k / count)) * radius] for k in range(count + 1)]


def curved(f, points, y0, y1, finish):
    f.add('skin', rows=[[[r, y, o] for r, o in points] for y in (y0, y1)], finish=finish)


def bow(f, points, shape, finish):
    f.add('cornice', path=points, shape=shape, finish=finish)


def add_round_tower():
    """Round stairs in the corner of the two wings"""
    t = Landmark('marhi-workshops-tower', 'МАРХИ, новый корпус: круглая лестница', [0, 0], 0, [1, 0], [])
    finish_all(t, looks)
    f = face(t, at(0, 0), at(1, 0))
    add_tower_wings(t, f)
    add_tower_shaft(t, f)
    add_tower_studio(t, f)
    add_tower_top(t, f)
    t.mass([at(r, o) for r, o in ((-6, -2), (-3.4, 0), *ring(4.3, -2.7, -38, 38, 6), (3.4, 0), (6, -2), (4, -6), (-4, -6))], 11, 31.0)
    t.mass([at(r, o) for r, o in ((-3.8, -1.6), *ring(4.0, -3.2, -40, 40, 6), (3.8, -1.6), (3, -5), (-3, -5))], 31.0, 36.0)
    return t


def add_tower_wings(t, f):
    """Hollow strips at both sides between slender columns"""
    for side in (-1, 1):
        a, b = sorted((side * 3.3, side * 5.9))
        g = face(t, at(a, -0.35), at(b, -0.35))
        left, right = sorted((side * 3.68 - a, side * 5.34 - a))
        items = [opening(t, left, right, 17.0, 19.4), opening(t, left, right, 20.75, 23.15), opening(t, left, right, 24.5, 27.0)]
        g.holes(items, 'yard', gallery_roof - 0.15, 27.9, 0, g.width, 0.3, 'trimYard')
        sheets(g, items)
        hollow = [[side * r, -0.1 - 0.42 * math.sin((r - 3.6) / 1.8 * math.pi)] for r in (3.6, 3.9, 4.2, 4.5, 4.8, 5.1, 5.4)]
        hollow = hollow if side > 0 else hollow[::-1]
        for y in (19.95, 23.7):
            bow(f, hollow, [[-0.3, y], [0.05, y], [0.05, y + 0.72], [-0.3, y + 0.74]], 'yard')
        bow(f, hollow, [[-0.3, 27.35], [0.04, 27.4], [0.08, 27.6], [0.26, 27.68], [0.26, 27.95], [-0.3, 28.0]], 'trimYard')
        bow(f, hollow, [[0.24, 27.93], [0.31, 27.92], [0.31, 27.98], [-1.5, 28.08]], 'dark')
        top = [[r, 28.05, o + 0.1] for r, o in hollow]
        for y in (0.5, 0.95):
            f.add('bar', path=[[r, h + y, o] for r, h, o in top], radius=0.016, sides=5, finish='iron')
        for (r0, h, o0), (r1, _, o1) in zip(top, top[1:]):
            for s in (0, 0.33, 0.66):
                f.add('bar', path=[[r0 + (r1 - r0) * s, h, o0 + (o1 - o0) * s], [r0 + (r1 - r0) * s, h + 0.95, o0 + (o1 - o0) * s]], radius=0.008, sides=4, finish='iron')
        fluted(f, side * 6.05, 1.12, 0.62, gallery_roof, 28.95, 'yard')
        column_cap(f, side * 6.05, 1.12, 0.62, 28.9, 'trimYard', tall=0.85)
        fluted(f, side * 3.2, 0.98, 0.56, gallery_roof, 28.95, 'yard', d=0.35)
        column_cap(f, side * 3.2, 0.98, 0.56, 28.9, 'trimYard', d=0.35, tall=0.85)


def add_tower_shaft(t, f):
    """Round shaft with tall windows between half columns; it starts under the gallery roof, the way to the stairs stays open below"""
    radius, middle = 4.5, -2.7
    for a0, a1, half in ((-38, -15, 0.62), (-15, 15, 0.86), (15, 38, 0.62)):
        (r0, o0), (r1, o1) = ring(radius, middle, a0, a1, 1)
        g = face(t, at(r0, o0), at(r1, o1))
        m = g.width / 2
        style = f'shaft-{round(half * 100)}'
        t.window(style, 'brown', [[0.24, 1, 3, 2, 'glass'], [0.3, 1, 3, 2, 'glass'], [0.46, 1, 3, 3, 'glass']], 'stairs', frame=0.06, leaf=0.02, bar=0.045, transom=0.13)
        place = m if half > 0.8 else m + (-0.03 if a0 > 0 else 0.03)
        g.holes([[place, half * 2, 18.0, 25.5, style, 0]], 'yard', shaft_foot, 27.2, 0, g.width, 0.28, 'trimYard')
        for edge, out in ((0.0, 0.035), (0.14, 0.07), (0.28, 0.1)):
            sunk(g, place - half * 0.9 + edge, place + half * 0.9 - edge, 25.75 + edge, 26.95 - edge, 0.0, 'trimYard', 0.07, out)
    for side in (-1, 1):
        r, o = side * 1.17, middle + math.sqrt(radius ** 2 - 1.17 ** 2)
        angle = math.asin(side * 1.17 / radius)
        g = face(t, at(r - math.cos(angle) * 0.5, o + math.sin(angle) * 0.5), at(r + math.cos(angle) * 0.5, o - math.sin(angle) * 0.5))
        fluted(g, 0.5, 0.58, 0.26, shaft_foot, 27.15, 'yard', flutes=4)
    line = ring(radius, middle, -38, 38, 12)
    line = [[line[0][0], -0.3], *line, [line[-1][0], -0.3]]
    for edge in (line[:2], line[-2:]):
        curved(f, edge, shaft_foot, 27.2, 'yard')
    bow(f, line, [[0, 27.05], [0.12, 27.1], [0.12, 27.35], [0.2, 27.42], [0.34, 27.72], [0.5, 27.8], [0.5, 28.0], [0, 28.06]], 'trimYard')
    bow(f, line, [[0.48, 27.98], [0.56, 27.97], [0.56, 28.03], [-0.6, 28.16]], 'dark')


def add_tower_studio(t, f):
    """Fifth floor: octagonal window with banded columns in the curved wall, balustrade above"""
    radius, middle = 4.37, -2.62
    limit = math.degrees(math.asin(2.05 / radius))
    front = ring(radius, middle, -limit, limit, 1)
    g = face(t, at(*front[0]), at(*front[1]))
    m, y0, y1, cut = g.width / 2, 28.3, 30.66, 0.62
    hole = eight(m, 1.75, y0, y1, cut)
    g.add('wall', outline=[[0, 28.0], [g.width, 28.0], [g.width, 31.3], [0, 31.3]], holes=[hole], reveal=0.4, d=0.24, finish='yard')
    for wide, out in ((0.1, 0.3), (0.24, 0.36)):
        g.add('trim', path=hole[::-1], shape=[[wide - 0.1, 0.23], [wide - 0.1, out], [wide + 0.02, out], [wide + 0.06, 0.23]], isClosed=True, finish='trimYard')
    t.window('octagon-wide', 'brown', [[0.26, 1, 3, 1, 'glass'], [0.43, 1, 3, 1, 'glass'], [0.31, 1, 3, 1, 'glass']], 'empty', frame=0.06, leaf=0.02, bar=0.05, transom=0.07)
    t.window('octagon-slim', 'brown', [[0.26, 1, 1, 1, 'glass'], [0.43, 1, 1, 1, 'glass'], [0.31, 1, 1, 1, 'glass']], 'empty', frame=0.06, leaf=0.02, bar=0.05, transom=0.07)
    for a, b, style in ((-1.75, -1.2, 'octagon-slim'), (-0.8, 0.8, 'octagon-wide'), (1.2, 1.75, 'octagon-slim')):
        g.add('window', rect=[m + a, m + b, y0, y1], d=-0.12, style=style)
    for side in (-1, 1):
        add_banded(g, m + side * 1.0, y0, y1)
        angles = (limit, 60) if side > 0 else (-60, -limit)
        curved(f, ring(radius, middle, *angles, 8), 28.0, 32.5, 'yard')
        flat = shoulder(side)
        for p, q in zip(flat, flat[1:]):
            inner = min(p[1], q[1]) < -4
            curved(f, [p, q], low_roof - 0.1 if inner else 28.0, 32.5, 'yard')
        strip = ring(radius, middle, *((limit, 35) if side > 0 else (-35, -limit)), 2)
        bow(f, strip, [[0, 28.0], [0.1, 28.0], [0.1, 31.16], [0, 31.16]], 'yard')
        field = ring(radius, middle, *((33, 52) if side > 0 else (-52, -33)), 5)
        for y in (31.48, 32.08):
            bow(f, field, [[0, y], [0.025, y], [0.025, y + 0.05], [0, y + 0.05]], 'trimYard')
        for r, o in (field[0], field[-1]):
            f.add('bar', path=[[r, 31.48, o], [r, 32.13, o]], radius=0.025, sides=4, finish='trimYard')
    line = [*shoulder(-1), *ring(radius, middle, -60, 60, 24), *shoulder(1)]
    for k in range(8):
        arc = ring(radius, middle, -24.5 + 6.3 * k, -24.5 + 6.3 * k + 4.6, 1)
        bow(f, arc, [[0, 31.02], [0.24, 31.02], [0.24, 31.12], [0, 31.12]], 'trimYard')
    bow(f, ring(radius, middle, -limit, limit, 10), [[-0.5, 30.66], [0.02, 30.72], [0.02, 31.1], [-0.5, 31.1]], 'yard')
    bow(f, line, [[0, 31.12], [0.1, 31.14], [0.16, 31.22], [0.16, 31.3], [0, 31.34]], 'trimYard')
    bow(f, ring(radius, middle, -limit, limit, 10), [[-0.5, 31.3], [0.1, 31.3], [0.1, 31.36], [-0.5, 31.36]], 'trimYard')
    for k in range(15):
        r, o = ring(radius - 0.06, middle, -25.6 + 51.2 * k / 14, 0, 1)[0]
        f.add('turned', at=[r, 31.36, o], shape=[[0.115, 0], [0.115, 0.1], [0.08, 0.7], [0.08, 0.76]], sides=12, finish='trimYard')
        f.box(r - 0.1, r + 0.1, 32.1, 32.24, o - 0.1, o + 0.12, 'trimYard')
    curved(f, ring(radius - 0.55, middle, -30, 30, 10), 31.3, 32.5, 'yard')
    for side in (-1, 1):
        r, o = ring(radius, middle, side * 27.9, 0, 1)[0]
        f.box(r - 0.09, r + 0.09, 31.3, 32.3, o - 0.75, o + 0.01, 'yard')
    for side in (-1, 1):
        for place in ((3.98, -0.35), (4.5, -0.58), (4.95, -1.25), (5.3, -1.87), (5.65, -2.5)):
            f.box(side * place[0] - 0.13, side * place[0] + 0.13, 32.12, 32.24, place[1] - 0.2, place[1] + 0.17, 'trimYard')
    bow(f, line, [[-0.3, 32.22], [0.14, 32.24], [0.18, 32.36], [0.3, 32.42], [0.3, 32.56], [0, 32.6]], 'trimYard')
    bow(f, line, [[0.28, 32.55], [0.36, 32.54], [0.36, 32.6], [-0.15, 32.66]], 'dark')
    f.add('slab', outline=line[::-1], y=[32.5, 32.6], finish='dark')


def eight(m, half, y0, y1, cut):
    """Octagon on a wall"""
    return [[m - half + cut, y0], [m + half - cut, y0], [m + half, y0 + cut], [m + half, y1 - cut], [m + half - cut, y1], [m - half + cut, y1], [m - half, y1 - cut], [m - half, y0 + cut]]


def add_banded(g, u, y0, y1):
    """Round column that runs through square blocks"""
    g.add('turned', at=[u, y0, 0.14], shape=[[0.21, 0], [0.21, 1.95], [0.25, 1.98], [0.25, 2.02], [0.21, 2.05], [0.3, 2.18], [0.3, 2.22]], sides=18, finish='yard')
    for k in range(4):
        g.add('slab', outline=[[u - 0.27, -0.1], [u + 0.27, -0.1], [u + 0.27, 0.34], [u + 0.19, 0.42], [u - 0.19, 0.42], [u - 0.27, 0.34]], y=[y0 + 0.16 + k * 0.46, y0 + 0.41 + k * 0.46], finish='trimYard')
    g.box(u - 0.33, u + 0.33, y1 - 0.15, y1 + 0.04, -0.2, 0.46, 'trimYard')


def shoulder(side):
    """Plan [r, o] of the wall beside the curved front of the fifth floor, from left to right"""
    plan = [[3.784, -0.435], [3.84, -0.28], [4.6, -0.6], [6.1, -3.3], [6.1, -5.6]]
    return plan if side > 0 else [[-r, o] for r, o in plan[::-1]]


def add_tower_top(t, f):
    """Small round storey with a low wide window"""
    radius, middle, limit, pieces = 3.75, -2.87, 41, 8
    t.window('crown', 'brown', [[1, 1, 1, 1, 'glass']], 'empty', frame=0.035, leaf=0.02, bar=0.04)
    line = ring(radius - 0.35, middle, -limit, limit, pieces)
    for (r0, o0), (r1, o1) in zip(line, line[1:]):
        g = face(t, at(r0, o0), at(r1, o1))
        g.add('window', rect=[0, g.width, 32.6, 34.5], d=0, style='crown')
    bow(f, line, [[-0.1, 34.44], [0.14, 34.44], [0.14, 34.56], [0.2, 34.6], [0.2, 34.9], [-0.1, 34.9]], 'trimYard')
    ends = [[3.37, -1.0], [3.85, -1.0], [5.05, -3.2], [5.05, -5.6]]
    whole = [*[[-r, o] for r, o in ends[::-1]], *ring(radius, middle, -64, 64, 24), *ends]
    bow(f, ring(radius, middle, -56, 56, 20), [[-0.5, 34.66], [0.02, 34.66], [0.02, 35.06], [-0.5, 35.06]], 'yard')
    for side in (-1, 1):
        (r, o), (r1, o1) = ring(radius - 0.28, middle, side * 48.5, side * 90, 1)
        angle = math.radians(side * 40)
        g = face(t, at(r - math.cos(angle) * 0.5, o + math.sin(angle) * 0.5), at(r + math.cos(angle) * 0.5, o - math.sin(angle) * 0.5))
        fluted(g, 0.5, 0.66, 0.24, 32.6, 34.2, 'yard', flutes=4)
        column_cap(g, 0.5, 0.66, 0.24, 34.16, 'trimYard', tall=0.5, top='trimYard')
        curved(f, ring(radius - 0.3, middle, *((limit, 66) if side > 0 else (-66, -limit)), 5), 32.6, 34.9, 'yard')
        block = [[3.1, -1.6], *ends] if side > 0 else [[-r, o] for r, o in [[3.1, -1.6], *ends][::-1]]
        for p, q in zip(block, block[1:]):
            curved(f, [p, q], 32.6, 36.3, 'yard')
        bow(f, block[1:] if side > 0 else block[:-1], [[0, 34.62], [0.03, 34.64], [0.03, 34.72], [0, 34.74]], 'trimYard')
    curved(f, whole, 35.0, 36.32, 'yard')
    bow(f, whole, [[0, 34.98], [0.1, 35.0], [0.14, 35.12], [0.28, 35.18], [0.28, 35.36], [0, 35.42]], 'trimYard')
    bow(f, whole, [[0.26, 35.35], [0.34, 35.34], [0.34, 35.4], [0, 35.5]], 'dark')
    bow(f, whole, [[0, 36.08], [0.05, 36.12], [0.1, 36.24], [0.1, 36.32], [0, 36.34]], 'trimYard')
    bow(f, whole, [[0.08, 36.31], [0.15, 36.3], [0.15, 36.36], [-0.5, 36.44]], 'dark')
    f.add('slab', outline=whole[::-1], y=[36.24, 36.34], finish='dark')


def add_stair_tower():
    """Square stairs at the east end and the glazed bridge to the corner house"""
    t = Landmark('marhi-workshops-stairs', 'МАРХИ, новый корпус: прямоугольная лестница и переход', [0, 0], 0, [1, 0], [7627805])
    finish_all(t, looks)
    west, east, south, north = 18.93, 23.3, -52.9, -64.4
    t.window('stair-tall', 'brown', [[0.29, 1, 3, 3, 'glass'], [0.34, 1, 3, 4, 'glass'], [0.37, 1, 3, 4, 'glass']], 'stairs', frame=0.07, leaf=0.02, bar=0.05, transom=0.14)
    for (a, b), kind, trim in ((([west, south], [east, south]), 'yard', 'trimYard'), (([east, north], [west, north]), 'lane', 'trimLane')):
        f = face(t, a, b)
        flip = kind == 'lane'
        spans = [(2.72, 3.58), (1.27, 2.21)] if flip else [(0.47, 1.62), (2.07, 3.17)]
        items = [[(p + q) / 2, q - p, 16.9, 26.1, 'stair-tall', 0] for p, q in spans]
        f.holes(items, kind, 11.5, 27.1, 0, f.width, 0.3, trim)
        p, q = min(s[0] for s in spans), max(s[1] for s in spans)
        for edge in (0.12, 0.3):
            sunk(f, p - edge, q + edge, 16.9 - edge, 26.1 + edge, 0, trim, 0.06, 0.05)
        column = 0.05 if flip else f.width - 0.05
        pedestal(f, column, 1.75, 0.9, 11.2, 15.5, kind, 0, [12.25, 13.15, 14.05, 14.95])
        fluted(f, column, 1.25, 0.66, 15.57, 28.3, kind)
        column_cap(f, column, 1.25, 0.66, 28.3, trim, tall=0.85)
        for y in (27.0, 28.2):
            add_tier(f, 0, f.width, y, trim)
        f.box(0, f.width, 27.05, 29.9, -0.4, -0.02, kind)
        f.box(0, f.width, 29.9, 30.0, -0.6, 0.08, 'dark')
    f = face(t, [east, south], [east, north])
    f.holes([], 'yard', 11.5, 29.9, 0, f.width, 0.1, 'trimYard')
    for a, b in ((0.9, 1.9), (2.4, 3.4)):
        sunk(f, a, b, 17.3, 26.3, 0, 'trimYard', 0.07, 0.06)
    for y in (27.0, 28.2):
        add_tier(f, 0, f.width, y, 'trimYard')
    f.box(0, f.width, 29.9, 30.0, -0.6, 0.08, 'dark')
    g = t.front([0, 0], [40, 0])
    g.add('slab', outline=[[west, north], [east, north], [east, south], [west, south]], y=[29.8, 29.92], finish='dark')
    free_railing(g, [[west + 0.1, south - 0.3, 29.95], [east - 0.6, south - 0.3, 29.95], [east - 0.3, south - 0.7, 29.95], [east - 0.3, north + 0.3, 29.95], [west + 0.1, north + 0.3, 29.95]], 0.9)
    t.mass([[west, north], [east, north], [east, south], [west, south]], 11.5, 29.9)
    add_bridge(t, g)
    return t


def add_tier(f, a, b, y, trim):
    f.ledge(a, b, [[0, y - 0.1], [0.1, y - 0.06], [0.14, y + 0.04], [0.32, y + 0.1], [0.32, y + 0.26], [0.38, y + 0.3], [0.38, y + 0.38], [0, y + 0.44]], trim, wrap=0.2)
    f.ledge(a, b, [[0.36, y + 0.37], [0.43, y + 0.36], [0.43, y + 0.41], [0, y + 0.5]], 'dark', wrap=0.2)


def add_bridge(t, g):
    """Passage between the workshops and the corner house at the height of the second floor"""
    west, east, south, north, low, high = 23.3, 31.65, -57.2, -62.0, 17.9, 22.5
    for a, b, kind in (([west, south], [east, south], 'yard'), ([east, north], [west, north], 'lane')):
        f = face(t, a, b)
        step, mid = 1.53, f.width / 2
        middles = [mid + step * i for i in range(-2, 3)]
        items = [opening(t, m - 0.53, m + 0.53, 19.25, 21.75, pane=0.35) for m in middles]
        f.holes(items, kind, low, high, 0, f.width, 0.3, 'trimYard' if kind == 'yard' else 'trimLane')
        sheets(f, items)
        f.ledge(0, f.width, [[0, low], [0.1, low], [0.1, low + 0.3], [0, low + 0.34]], 'foot')
        for m in middles:
            f.box(m - 0.55, m + 0.55, 18.98, 19.16, 0, 0.06, kind)
        for u in [mid + step * i for i in (-2.5, -1.5, -0.5, 0.5, 1.5, 2.5)]:
            f.box(max(u - 0.24, 0), min(u + 0.24, f.width), 18.25, 21.9, 0, 0.1, kind)
        f.box(0, f.width, 21.9, 22.42, 0, 0.12, kind)
        f.ledge(0, f.width, [[0.1, 22.4], [0.17, 22.4], [0.17, 22.47], [0, 22.55]], 'dark')
        f.box(0, 0.55, 11.6, low, -0.9, 0.02, kind)
        f.box(f.width - 0.55, f.width, 11.6, low, -0.9, 0.02, kind)
    g.add('slab', outline=[[west, north + 0.02], [east, north + 0.02], [east, south - 0.02], [west, south - 0.02]], y=[low - 0.02, low + 0.1], finish='foot')
    for x in (25.4, 27.5, 29.6):
        g.add('box', min=[x - 0.2, low - 0.4, north + 0.1], max=[x + 0.2, low, south - 0.1], finish='foot')
    middle = (south + north) / 2
    g.add('plane', points=[[west, high + 0.02, south + 0.35], [east, high + 0.02, south + 0.35], [east, high + 0.9, middle], [west, high + 0.9, middle]], finish='sheet')
    g.add('plane', points=[[east, high + 0.02, north - 0.35], [west, high + 0.02, north - 0.35], [west, high + 0.9, middle], [east, high + 0.9, middle]], finish='sheet')
    t.mass([[west, north], [east, north], [east, south], [west, south]], low, high)
