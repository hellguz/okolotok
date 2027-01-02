"""Main house of the institute, Rozhdestvenka 11 building 2: street front measured in straightened photos (Commons 76865203 and 60333666, 122678435, street photo 343374437440486); west and yard sides by eye. Heights are metres of the measured system, which lies 1.15 m below the ground model: the base of the landmark takes that up"""
import math
from kit import Landmark, arch, belt
from marhi_art import clay_medallion, door_strip, ear, front_panel, medallion, plate, strip
from marhi_kit import arched_surround, bands, blocks, capital, console, downpipe, finish_all, gaps, relief, sunk, volute

wide, mid = 20.26, 10.13
inner, outer = 3.81, 7.64
bays = [mid - outer, mid - inner, mid, mid + inner, mid + outer]
niches = [mid - 1.9, mid + 1.9]
pilasters = [0.5, 4.38, wide - 4.38, wide - 0.5]
back = -4.85
west = -45.4
ground = 8.86
# over the White Hall, which is 4.8 m high inside
court_roof = 15.05
looks = dict(sage=('plaster', '#98a398'), cream=('smoothStone', '#c3b695'), white=('smoothStone', '#d0cec4'), carved=('smoothStone', '#dcdcd3'), foot=('smoothStone', '#a7a89f'), brown=('frame', '#4e2e2b'), oak=('frame', '#774b2b'), kick=('frame', '#3d2a1d'), globe=('smoothStone', '#c9ccca'), tile=('metal', '#304b3c'), board=('metal', '#b4b6b8'), step=('smoothStone', '#9b9a94'), dark=('roofMetal', '#4e5356'), sheet=('roofMetal', '#7c8488'), zinc=('metal', '#a4aaac'), iron=('metal', '#26282a'), bronze=('metal', '#6a5a48'), mask=('smoothStone', '#5b3027'), inside=('limePlaster', '#c9c5b4'), floor=('smoothStone', '#8d877b'), chimney=('limePlaster', '#8f9088'))


def marhi_main():
    t = Landmark('marhi-main', 'МАРХИ, Рождественка 11 строение 2', [20.45, 19.79], 1.15, [-0.0113, -0.99994], [15514730, 15514729])
    finish_all(t, looks)
    add_window_kinds(t)
    add_centre(t)
    add_returns(t)
    south, north = [-1.48 - 2.87 * i for i in range(7)], [wide + 1.48 + 2.87 * i for i in range(7)]
    for a, b, windows in ((-22.6, 0, south), (wide, 42.17, north)):
        add_wing(t, a, b, windows)
    add_sides(t)
    add_roofs(t)
    return t


def add_window_kinds(t):
    t.window('tall', 'brown', [[0.72, 2, 1, 1, 'glass'], [0.28, 1, 1, 1, 'glass']], 'office', frame=0.07, leaf=0.065, transom=0.09)
    t.window('upper', 'brown', [[0.17, 3, 1, 1, 'glass'], [0.4, 3, 1, 1, 'glass'], [0.14, 3, 1, 1, 'glass'], [0.29, 3, 1, 1, 'glass']], 'office', frame=0.065, leaf=0.05, transom=0.06)
    t.window('arched', 'brown', [[0.64, 2, 2, 1, 'glass'], [0.36, 3, 1, 1, 'glass']], 'office', frame=0.08, leaf=0.06, bar=0.035, transom=0.1)
    t.window('porch', 'brown', [[0.19, 2, 2, 1, 'glass'], [0.53, 2, 2, 1, 'glass'], [0.28, 3, 1, 1, 'glass']], 'stairs', frame=0.09, leaf=0.06, bar=0.035, transom=0.14)
    t.window('door', 'oak', [[0.22, 2, 1, 1, 'panel', 'kick'], [0.26, 2, 1, 1, 'glass'], [0.26, 2, 1, 1, 'glass'], [0.26, 2, 1, 1, 'glass']], 'stairs', frame=0.14, leaf=0.1, transom=0.05)
    t.window('attic', 'brown', [[1, 3, 1, 1, 'glass']], 'empty', frame=0.05, leaf=0.04)
    t.window('lunette', 'brown', [[1, 4, 1, 1, 'glass']], 'empty', frame=0.07, leaf=0.05)
    t.window('low', 'brown', [[0.68, 2, 1, 1, 'glass'], [0.32, 1, 1, 1, 'glass']], 'office', frame=0.07, leaf=0.06, transom=0.08)


def add_centre(t):
    f = t.front([0, 0], [wide, 0])
    add_ground_floor(f)
    add_first_floor(f)
    add_second_floor(f)
    add_frieze(f)
    add_parapet(f)
    for m in pilasters:
        f.pilaster(m, 1.02, 13.86, 14.5, 0.24, 'white')
        f.ledge(m - 0.51, m + 0.51, [[0.2, 14.44], [0.3, 14.48], [0.3, 14.58], [0.2, 14.6]], 'white', wrap=0.2)
        f.pilaster(m, 0.94, 14.58, 14.74, 0.2, 'white')
        f.pilaster(m, 0.88, 14.74, 14.98, 0.17, 'white')
        f.pilaster(m, 0.77, 14.98, 21.9, 0.13, 'white')
        f.ledge(m - 0.39, m + 0.39, [[0.1, 21.84], [0.17, 21.87], [0.17, 21.93], [0.1, 21.95]], 'white', wrap=0.1)
        capital(f, m, 0.8, 21.94, 22.86, 0.14, 'carved')


def add_ground_floor(f):
    """Striped ground floor with round-headed windows, glazed doors and the oak main door"""
    windows = [[bays[0], 1.6, 9.82, 12.6, 'arched', 0.8], [bays[1], 1.62, 9.0, 12.58, 'porch', 0.81], [mid, 1.94, ground + 0.16, 12.65, 'door', 0.97], [bays[3], 1.62, 9.0, 12.58, 'porch', 0.81], [bays[4], 1.6, 9.82, 12.6, 'arched', 0.8]]
    f.holes(windows, 'sage', ground - 0.02, 13.4, 0, wide, 0.55, 'white')
    f.box(0, wide, ground - 0.8, ground - 0.02, -0.5, 0.0, 'foot')
    clear = [(x0, x1) for x0, x1 in gaps(0, wide, windows, 0.12) if x1 < 8 or x0 > 12 or x1 - x0 > 1.5]
    clear = [*((x0, min(x1, 7.75)) for x0, x1 in clear if x0 < 8), *((max(x0, 12.5), x1) for x0, x1 in clear if x1 > 12)]
    for left, right in clear:
        f.box(left, right, ground - 0.3, 9.02, -0.05, 0.1, 'foot')
        for y in (9.3, 9.8, 10.3, 10.8):
            f.ledge(left + 0.02, right - 0.02, [[0, y - 0.02], [0.05, y], [0.1, y + 0.05], [0.1, y + 0.14], [0.05, y + 0.2], [0, y + 0.22]], 'white', wrap=0.08)
        f.ledge(left + 0.02, right - 0.02, [[0, 11.34], [0.05, 11.36], [0.05, 11.52], [0.09, 11.55], [0.09, 11.66], [0.13, 11.69], [0.13, 11.76], [0, 11.8]], 'white', wrap=0.1)
    for item in windows[:2] + windows[3:]:
        m, w, s, h, _, rise = item
        arched_surround(f, item, 0.42, 0.13, 'white')
        arched_surround(f, [m, w + 0.5, s, h + 0.25, None, rise + 0.25], 0.05, 0.15, 'white')
        f.box(m - w / 2, m + w / 2, 11.58, 11.78, -0.5, -0.32, 'brown')
        if s > 9.5:
            f.sill(item, 'white', 0.05, 0.16, 0.12)
            sunk(f, m - w / 2 + 0.03, m + w / 2 - 0.03, 9.05, s - 0.16, 0.0, 'white', 0.05, 0.05)
    add_portal(f)
    for m in (0.48, 4.32, wide - 4.32, wide - 0.48):
        f.add_sign(m, 12.58, [0.82, 0.82], 0.04, clay_medallion())
        f.wreath(m, 12.58, 0.4, 0.035, 0.03, 'white')
        f.wreath(m, 12.58, 0.27, 0.03, 0.03, 'white')
    f.ledge(0, wide, [[0, 13.3], [0.07, 13.34], [0.07, 13.48], [0.12, 13.51], [0.16, 13.58], [0.3, 13.62], [0.3, 13.78], [0.34, 13.82], [0, 13.88]], 'white', wrap=0.34)
    u = f.u(4.2)
    f.add('box', min=[u - 0.37, 10.55, 0.05], max=[u + 0.37, 11.05, 0.09], finish='iron')


def add_portal(f):
    """Green tiles round the arch of the oak door, between two upright panels of majolica; grey boards close the sides of the door today"""
    left, right = mid - 1.65, mid + 1.65
    u0, u1 = f.span(left, right)
    u, spring, radius = f.u(mid), 11.68, 0.97
    f.add('prism', outline=[[u0, 11.3], [u0, 13.33], [u1, 13.33], [u1, 11.3], *([u + math.cos(k / 16 * math.pi) * radius, spring + math.sin(k / 16 * math.pi) * radius] for k in range(17))], d=[0, 0.02], finish='tile')
    add_door_head(f, u, spring, radius)
    f.add_sign(mid - 1.32, 12.32, [0.66, 2.02], 0.025, tiles_art(-1))
    f.add_sign(mid + 1.32, 12.32, [0.66, 2.02], 0.025, tiles_art(1))
    f.add_sign(mid, 13.2, [2.0, 0.26], 0.026, tiles_art(0))
    arched_surround(f, [mid, 2.2, 9, spring + 1.1, None, 1.1], 0.33, 0.12, 'cream')
    arched_surround(f, [mid, 2.42, 9, spring + 1.21, None, 1.21], 0.04, 0.14, 'bronze')
    for side in (-1, 1):
        for x, w, out in ((1.27, 0.3, 0.14), (1.02, 0.12, 0.08)):
            f.box(mid + side * x - w / 2, mid + side * x + w / 2, 9.0, 11.36, 0, out - 0.02, 'cream')
            f.ledge(mid + side * x - w / 2, mid + side * x + w / 2, [[out - 0.02, 11.34], [out, 11.4], [out + 0.02, 11.56], [out + 0.06, 11.6], [out + 0.06, 11.68], [0, 11.7]], 'cream', wrap=0.05)
        m = mid + side * 1.98
        f.box(m - 0.33, m + 0.33, 11.76, 13.34, 0, 0.1, 'white')
        f.box(m - 0.36, m + 0.36, 11.36, 11.74, 0, 0.15, 'white')
        f.ledge(m - 0.36, m + 0.36, [[0.1, 11.66], [0.19, 11.7], [0.19, 11.76], [0.1, 11.79]], 'white', wrap=0.1)
        f.add_sign(m, 12.53, [0.42, 1.42], 0.105, door_strip())
        f.box(mid + side * 0.95, mid + side * 2.42, ground, 11.36, 0.16, 0.19, 'board')
    f.ledge(mid - 2.42, mid + 2.42, [[0.1, 13.3], [0.2, 13.36], [0.2, 13.5], [0.3, 13.6], [0.42, 13.64], [0.42, 13.8], [0.3, 13.86]], 'white', wrap=0.2)
    f.box(mid - 1.7, mid + 1.7, ground - 0.4, ground + 0.16, -0.5, 0.95, 'step')
    f.box(mid - 2.1, mid + 2.1, ground - 0.4, ground + 0.01, 0.9, 1.35, 'step')


def add_door_head(f, u, spring, radius):
    """Wide oak ring with a small half-round light over the two leaves, a globe lamp in its middle, number plates and door handles"""
    light = 0.58
    ring = [[u + math.cos(k / 20 * math.pi) * r, spring + 0.06 + math.sin(k / 20 * math.pi) * r] for r, steps in ((radius, range(21)), (light, range(20, -1, -1))) for k in steps]
    f.add('prism', outline=ring, d=[-0.55, -0.44], finish='oak')
    for r, thick in ((light + 0.02, 0.022), (light + 0.24, 0.014)):
        f.add('bar', path=[[u + math.cos(k / 20 * math.pi) * r, spring + 0.06 + math.sin(k / 20 * math.pi) * r, -0.435] for k in range(21)], radius=thick, sides=5, finish='oak')
    f.box(mid - radius, mid + radius, spring - 0.14, spring + 0.07, -0.55, -0.42, 'oak')
    f.ledge(mid - radius, mid + radius, [[-0.42, spring - 0.02], [-0.37, spring + 0.01], [-0.37, spring + 0.05], [-0.42, spring + 0.08]], 'oak')
    f.add('ball', at=[u, spring + 0.38, -0.4], size=[0.13, 0.13, 0.1], finish='globe')
    f.add('turned', at=[u, spring + 0.24, -0.42], shape=[[0.05, 0], [0.07, 0.03], [0.05, 0.06]], sides=10, finish='iron')
    f.add_sign(mid, spring + 0.8, [0.13, 0.13], -0.43, [['r', 0, 0, 1, 1, '#dcdcd6'], ['t', '4', 0.5, 0.5, 0.7, '#3b3b3b', 'sans', 'c', 0.9]])
    f.add_sign(mid, spring + 0.13, [0.11, 0.11], -0.43, [['r', 0, 0, 1, 1, '#dcdcd6'], ['t', '9', 0.5, 0.5, 0.7, '#3b3b3b', 'sans', 'c', 0.9]])
    for side in (-1, 1):
        f.add('bar', path=[[u + side * 0.05, 9.95, -0.47], [u + side * 0.05, 9.97, -0.41], [u + side * 0.05, 10.33, -0.41], [u + side * 0.05, 10.35, -0.47]], radius=0.014, sides=6, finish='iron')
        for y in (9.3, 10.3, 11.3):
            f.box(mid + side * 0.84 - 0.015, mid + side * 0.84 + 0.015, y, y + 0.14, -0.47, -0.44, 'iron')


def tiles_art(side):
    """Glazed tiles in many greens; side says where the arch cuts the field off"""
    w, h = (0.66, 2.02) if side else (2.0, 0.26)
    across, up = round(w / 0.11), round(h / 0.11)
    tones, art = ['#264a36', '#345a42', '#1f3b30', '#42664f', '#2c503c', '#1a352a'], []
    for i in range(across):
        for k in range(up):
            x, y = (i + 0.5) * w / across - w / 2 + side * 1.32, (k + 0.5) * h / up + (11.31 if side else 13.07)
            if math.hypot(x, max(y - 11.68, 0)) < 1.38:
                continue
            art.append(['r', i / across + 0.01, k / up + 0.004, (i + 1) / across - 0.005, (k + 1) / up - 0.002, tones[(i * 7 + k * 5 + i * k) % 6]])
    return art


def add_first_floor(f):
    """Tall windows between small columns under gables and bows, with panels of majolica"""
    items = [[m, 1.27, 14.66, 17.42, 'tall', 0] for m in bays]
    f.holes(items, 'sage', 13.4, 20.1, 0, wide, 0.45, 'white')
    for item in items:
        m = item[0]
        f.surround(item, 0.27, 0.07, 'white', foot=False)
        f.box(m - 1.3, m + 1.3, 14.54, 14.66, -0.05, 0.3, 'white')
        f.box(m - 0.62, m + 0.62, 13.92, 14.54, 0, 0.05, 'white')
        if m != mid:
            f.box(m - 0.5, m + 0.5, 14.04, 14.46, 0, 0.06, 'sage')
        for side in (-1, 1):
            add_small_column(f, m + side * 1.03)
        add_crown(f, m, m in (bays[0], bays[4]))
    f.box(mid - 0.78, mid + 0.78, 13.98, 14.5, 0, 0.07, 'bronze')
    f.box(mid - 0.7, mid + 0.7, 14.06, 14.42, 0, 0.085, 'white')
    for m in niches:
        f.add_sign(m, 16.28, [1.17, 2.66], 0.045, front_panel())
        for x0, x1, y0, y1 in ((-0.63, -0.58, 14.92, 17.64), (0.58, 0.63, 14.92, 17.64), (-0.63, 0.63, 17.6, 17.66), (-0.63, 0.63, 14.9, 14.96)):
            f.box(m + x0, m + x1, y0, y1, 0, 0.06, 'white')
        f.ledge(m - 0.62, m + 0.62, [[0, 17.72], [0.06, 17.75], [0.06, 17.9], [0, 17.94]], 'white')
        f.ledge(m - 0.66, m + 0.66, [[0, 18.14], [0.08, 18.18], [0.12, 18.28], [0.22, 18.32], [0.22, 18.44], [0, 18.52]], 'white')
        f.add_sign(m, 18.86, [0.5, 0.5], 0.04, medallion())
        f.wreath(m, 18.86, 0.25, 0.03, 0.03, 'white')
        add_lion(f, m, 14.18)
        f.box(m - 0.42, m + 0.42, 13.9, 14.5, 0, 0.05, 'white')
        f.box(m - 0.32, m + 0.32, 13.98, 14.42, 0, 0.06, 'sage')
    f.ledge(0, wide, [[0, 20.02], [0.05, 20.05], [0.05, 20.2], [0.1, 20.24], [0.14, 20.32], [0.14, 20.38], [0, 20.4]], 'white', wrap=0.14)
    add_plates(f)


def add_small_column(f, m):
    u = f.u(m)
    f.pilaster(m, 0.44, 14.66, 14.8, 0.28, 'white')
    f.add('turned', at=[u, 14.8, 0.09], shape=[[0.19, 0], [0.2, 0.05], [0.165, 0.09], [0.165, 0.9], [0.15, 2.62], [0.17, 2.64], [0.17, 2.68]], sides=14, finish='white')
    f.box(m - 0.25, m + 0.25, 17.6, 17.7, 0, 0.3, 'white')
    for side in (-1, 1):
        volute(f, u + side * 0.17, 17.53, 0.085, side, 0.2, 'carved', 0.07)
    console(f, m, 0.34, 13.94, 14.54, 0, 0.27, 'carved')


def add_crown(f, m, is_gable):
    """Three-part beam and a gable or a bow above it"""
    u = f.u(m)
    f.box(m - 1.27, m + 1.27, 17.7, 18.28, -0.02, 0.2, 'white')
    f.ledge(m - 1.27, m + 1.27, [[0.2, 17.88], [0.24, 17.9], [0.24, 17.95], [0.2, 17.97]], 'white', wrap=0.2)
    f.ledge(m - 1.3, m + 1.3, [[0.16, 18.2], [0.26, 18.25], [0.3, 18.32], [0.46, 18.35], [0.46, 18.46], [0.5, 18.5], [0, 18.52]], 'white', wrap=0.4)
    half, rise = 1.52, 0.62
    if is_gable:
        outline = [[u - half, 18.5], [u + half, 18.5], [u, 18.5 + rise]]
        line = [[u + half, 18.5], [u, 18.5 + rise], [u - half, 18.5]]
    else:
        line = arch([u - half, u + half, 18.5, 18.5 + rise], rise)
        outline = line
    f.add('prism', outline=outline, d=[0, 0.14], finish='sage')
    f.add('trim', path=line[::-1], shape=[[-0.2, 0.12], [-0.17, 0.24], [-0.1, 0.3], [-0.08, 0.44], [0, 0.48], [0.03, 0.48], [0.05, 0.1]], finish='white')
    f.add('trim', path=line[::-1], shape=[[0.03, 0.08], [0.03, 0.51], [0.055, 0.51], [0.055, 0.08]], finish='sheet')


def add_lion(f, m, y):
    u = f.u(m)
    f.add('ball', at=[u, y, 0.1], size=[0.15, 0.17, 0.12], finish='mask')
    f.add('ball', at=[u, y - 0.05, 0.19], size=[0.08, 0.07, 0.07], finish='mask')
    for side in (-1, 1):
        f.add('ball', at=[u + side * 0.11, y + 0.11, 0.1], size=[0.05, 0.05, 0.05], finish='mask')
        f.add('ball', at=[u + side * 0.045, y + 0.04, 0.19], size=[0.025, 0.02, 0.02], finish='bronze')


def add_plates(f):
    """The long name of the institute and the two years of its houses"""
    size = [9.6, 0.72]
    art = plate('', size, '#dcdfdc', '', '#8fa6b0', 0)
    for text, x0, x1 in (('АРХИТ НТУРНЫЙ', 6.1, 10.8), ('ИНСТИТУТ', 11.46, 14.14)):
        art += spread_word(text, x0, x1, size)
    f.box(mid - 4.8, mid + 4.8, 19.29, 20.01, 0, 0.05, 'foot')
    art += round_e(6.1 + 4.7 / 12 * 5, size)
    f.add_sign(mid, 19.65, size, 0.055, art)
    for m, text in ((bays[0], 'MDCCCLX'), (bays[4], 'MDCCCXCII')):
        side = [1.72, 0.62]
        face = plate('', side, '#a5502f', '', '#c98b64', 0) + [['t', text, 0.5, 0.3, 0.4, '#e6d9c2', 'serif', 'c', 0.84]]
        f.box(m - 0.86, m + 0.86, 19.34, 19.96, 0, 0.04, 'foot')
        f.add_sign(m, 19.65, side, 0.045, face)
        for s in (-1, 1):
            f.add_sign(m + s * 1.08, 19.65, [0.44, 0.58], 0.03, ear(s))
    for s in (-1, 1):
        f.add_sign(mid + s * 5.05, 19.65, [0.5, 0.66], 0.03, ear(s))


def spread_word(text, x0, x1, size):
    left = mid - size[0] / 2
    step = (x1 - x0) / (len(text) - 1)
    return [['t', letter, (x0 + step * i - left) / size[0], 0.285, 0.43, '#6e5148', 'mont', 'c', 1] for i, letter in enumerate(text) if letter != ' ']


def round_e(x, size):
    """The round E of the old lettering that stands between T and the next letter"""
    left, tall = mid - size[0] / 2, size[1] / size[0]
    at, colour = (x - left) / size[0], '#6e5148'
    half = 0.43 / 2
    line = [(at + math.cos(math.radians(a)) * 0.15 / size[0], 0.5 + math.sin(math.radians(a)) * (half - 0.03)) for a in range(50, 311, 20)]
    stem = 0.062 / size[0]
    points_out = [(at + math.cos(math.radians(a)) * 0.165 / size[0], 0.5 + math.sin(math.radians(a)) * half) for a in range(50, 311, 20)]
    points_in = [(at + math.cos(math.radians(a)) * 0.105 / size[0], 0.5 + math.sin(math.radians(a)) * (half - 0.085)) for a in range(310, 49, -20)]
    return [['p', colour, [round(v, 5) for p in (*points_out, *points_in) for v in p]], ['r', at - 0.13 / size[0], 0.5 - stem / tall / 2, at + 0.1 / size[0], 0.5 + stem / tall / 2, colour]]


def add_second_floor(f):
    windows = [[m, 1.5, 20.4, 22.74, 'upper', 0] for m in bays]
    f.holes([*windows, *([m, 0.72, 20.92, 22.58, None, 0.36] for m in niches)], 'sage', 20.1, 23.1, 0, wide, 0.45, 'white')
    for m in bays:
        for side in (-1, 1):
            f.box(m + side * 0.75, m + side * 0.96, 20.4, 22.8, -0.02, 0.06, 'white')
            f.box(m + side * 1.17, m + side * 1.27, 20.4, 22.8, -0.02, 0.06, 'white')
            f.box(m + side * 0.96, m + side * 1.17, 20.4, 22.8, -0.02, 0.03, 'foot')
            f.add_sign(m + side * 1.065, 21.58, [0.2, 2.34], 0.035, strip())
        f.box(m - 1.27, m + 1.27, 22.74, 22.86, -0.02, 0.07, 'white')
    for m in niches:
        item = [m, 0.72, 20.92, 22.58, None, 0.36]
        f.box(m - 0.4, m + 0.4, 20.8, 22.7, -0.5, -0.32, 'white')
        arched_surround(f, item, 0.15, 0.09, 'white')
        for side in (-1, 1):
            f.box(m + side * 0.36, m + side * 0.5, 20.8, 22.22, -0.02, 0.08, 'white')
        f.ledge(m - 0.54, m + 0.54, [[0, 20.7], [0.08, 20.73], [0.18, 20.8], [0.18, 20.86], [0, 20.9]], 'white', wrap=0.15)
        u = f.u(m)
        f.add('turned', at=[u, 20.42, 0.02], shape=[[0.02, 0], [0.08, 0.08], [0.1, 0.14], [0.22, 0.24], [0.26, 0.3]], sides=12, finish='carved')
        f.add('turned', at=[u, 20.88, -0.02], shape=[[0.05, 0], [0.04, 0.05], [0.12, 0.12], [0.13, 0.15], [0.02, 0.15]], sides=12, finish='carved')


def add_frieze(f):
    """Frieze of fields and garlands, tall carved brackets and the far cornice"""
    f.add('wall', outline=f.corners(0, wide, 23.1, 25.4), reveal=0, d=0, finish='white')
    f.ledge(0, wide, [[0, 22.84], [0.06, 22.87], [0.06, 22.98], [0.11, 23.02], [0.17, 23.12], [0.17, 23.18], [0, 23.22]], 'white', wrap=0.17)
    for m in bays:
        f.box(m - 0.58, m + 0.58, 23.36, 23.78, 0, 0.02, 'sage')
        for side in (-1, 1):
            u = f.u(m) + side * 0.6
            volute(f, u, 23.58, 0.17, side, 0.02, 'carved', 0.06)
            f.add('garland', path=[[u, 23.42], [u - side * 0.22, 23.3], [u - side * 0.46, 23.28]], d=0.04, radius=[0.07, 0.09, 0.05], finish='carved')
        f.add('ball', at=[f.u(m), 23.32, 0.05], size=[0.13, 0.12, 0.07], finish='carved')
    for m in niches:
        f.box(m - 0.56, m + 0.56, 23.3, 23.78, 0, 0.02, 'sage')
    half = [0.5, 1.28, 3.52, 4.38, 5.24, 7.32, 9.06]
    brackets = [*half, *(wide - m for m in half)]
    for m in brackets:
        f.pilaster(m, 0.28, 23.2, 24.0, 0.06, 'white')
        relief(f, m, 0.22, 23.24, 23.85, 0.06, 'carved')
        console(f, m, 0.34, 23.72, 24.42, 0.06, 0.62, 'carved')
        add_bracket_head(f, m)
    for m in (2.05, 2.9, 4.0 - 0.05, 4.8, 6.02, 6.66, 7.86, 8.5, 9.8, 10.46, *(wide - v for v in (2.05, 2.9, 3.95, 4.8, 6.02, 6.66, 7.86, 8.5))):
        f.box(m - 0.13, m + 0.13, 24.26, 24.42, 0.1, 0.78, 'white')
    f.ledge(0, wide, [[0, 23.84], [0.05, 23.87], [0.05, 23.95]], 'white')
    blocks(f, 0, wide, 0.15, 0.085, 23.9, 24.02, 0, 0.12, 'white')
    f.ledge(0, wide, [[0, 24.0], [0.14, 24.02], [0.2, 24.14], [0.24, 24.24], [0.24, 24.42], [0, 24.42]], 'white')
    f.ledge(0, wide, [[0, 24.42], [0.98, 24.42], [0.98, 24.66], [1.02, 24.69], [1.08, 24.8], [1.14, 24.92], [1.14, 24.96], [0, 25.08]], 'white', wrap=1.14)
    f.ledge(0, wide, [[1.0, 24.97], [1.2, 24.94], [1.2, 24.99], [-0.2, 25.24]], 'dark', wrap=1.2)


def add_bracket_head(f, m):
    """Lion head under a bracket of the far cornice, with drops of leaves below"""
    u = f.u(m)
    for x, y, d, size in ((0, 24.16, 0.58, (0.12, 0.13, 0.11)), (0, 24.1, 0.68, (0.06, 0.05, 0.06)), (-0.12, 24.16, 0.54, (0.06, 0.16, 0.08)), (0.12, 24.16, 0.54, (0.06, 0.16, 0.08)), (0, 24.3, 0.56, (0.13, 0.06, 0.1)), (-0.07, 23.94, 0.46, (0.06, 0.1, 0.07)), (0.07, 23.94, 0.46, (0.06, 0.1, 0.07)), (0, 23.86, 0.38, (0.06, 0.12, 0.08))):
        f.add('ball', at=[u + x, y, d], size=list(size), finish='carved')


def add_parapet(f):
    f.box(0.12, wide - 0.12, 25.0, 25.62, -0.55, -0.02, 'white')
    f.ledge(0.12, wide - 0.12, [[-0.02, 25.58], [0.03, 25.62], [0.03, 25.74], [-0.02, 25.8], [-0.02, 25.92], [-0.2, 25.94]], 'white', wrap=0.4)
    for a, b in ((0.12, 4.86), (wide - 4.86, wide - 0.12)):
        f.box(a, b, 25.9, 26.95, -0.5, -0.06, 'white')
        f.ledge(a, b, [[-0.06, 26.86], [0.0, 26.9], [0.07, 26.98], [0.07, 27.06], [-0.1, 27.1]], 'white', wrap=0.4)
        f.box(a - 0.04, b + 0.04, 27.06, 27.12, -0.58, 0.09, 'dark')
    for m in (0.55, 4.42, wide - 4.42, wide - 0.55):
        f.pilaster(m, 0.82, 25.94, 26.9, 0.0, 'white', 0.0)
        f.ledge(m - 0.41, m + 0.41, [[0, 26.86], [0.05, 26.9], [0.12, 26.98], [0.12, 27.06], [-0.1, 27.1]], 'white', wrap=0.1)
        f.box(m - 0.21, m + 0.21, 26.16, 26.76, 0.0, 0.012, 'sage')
    for a, b in ((1.08, 3.9), (wide - 3.9, wide - 1.08)):
        f.box(a, b, 26.1, 26.74, -0.1, -0.045, 'sage')
        sunk(f, a, b, 26.1, 26.74, -0.05, 'white', 0.07, 0.05)
    f.box(4.86, wide - 4.86, 25.9, 26.02, -0.42, -0.06, 'white')
    f.ledge(4.86, wide - 4.86, [[-0.1, 26.74], [-0.03, 26.78], [0.02, 26.86], [0.02, 26.94], [-0.1, 26.96]], 'white')
    f.box(4.86, wide - 4.86, 26.78, 26.96, -0.46, -0.08, 'white')
    for i in range(26):
        u = f.u(4.86 + (wide - 9.72) * (i + 0.5) / 26)
        f.add('turned', at=[u, 26.0, -0.24], shape=[[0.085, 0], [0.085, 0.06], [0.05, 0.09], [0.1, 0.24], [0.095, 0.32], [0.05, 0.52], [0.045, 0.6], [0.08, 0.64], [0.08, 0.8]], sides=10, finish='white')


def add_returns(t):
    """Narrow sides of the centre between the fronts of the wings and its own front"""
    for line in ([[0, back], [0, 0]], [[wide, 0], [wide, back]]):
        f = t.front(*line)
        add = [[back / 2, 1.27, 14.66, 17.42, 'tall', 0]]
        high = [[back / 2, 1.3, 20.4, 22.74, 'upper', 0]]
        f.add('wall', outline=f.corners(back, 0, ground - 0.8, 13.4), reveal=0, d=0, finish='sage')
        for k in range(6):
            y = 9.42 + k * 0.42
            f.box(back, 0.05, y, y + 0.2, -0.02, 0.05, 'white')
        f.holes(add, 'sage', 13.4, 20.1, back, 0, 0.45, 'white')
        f.holes(high, 'sage', 20.1, 23.1, back, 0, 0.45, 'white')
        f.surround(add[0], 0.27, 0.07, 'white')
        f.surround(high[0], 0.25, 0.07, 'white')
        f.add('wall', outline=f.corners(back, 0, 23.1, 25.4), reveal=0, d=0, finish='white')
        for low, tall, out in ((13.3, 0.55, 0.3), (20.02, 0.36, 0.14), (22.84, 0.34, 0.17)):
            f.ledge(back, 0, belt(low, tall, out), 'white')
        blocks(f, back, 0, 0.85, 0.26, 24.26, 24.42, 0.1, 0.78, 'white')
        f.ledge(back, 0, [[0, 24.0], [0.24, 24.24], [0.24, 24.42], [0.98, 24.42], [0.98, 24.66], [1.14, 24.92], [1.14, 24.96], [0, 25.08]], 'white')
        f.ledge(back, 0, [[1.0, 24.97], [1.2, 24.94], [1.2, 24.99], [-0.2, 25.24]], 'dark')
        f.box(back, -0.1, 25.0, 27.0, -0.5, -0.06, 'white')
        f.box(back, -0.1, 27.0, 27.1, -0.56, 0.06, 'dark')
        f.pilaster(-0.45, 0.77, 14.98, 21.9, 0.13, 'white')
        capital(f, -0.45, 0.8, 21.94, 22.86, 0.14, 'carved')


def add_wing(t, a, b, windows):
    f = t.front([a, back], [b, back])
    add_storeys(f, a, b, windows, True)
    add_attic(t, f, a, b, windows)
    for place in ((a + 0.15) if a < 0 else b - 0.15, (b - 0.16) if a < 0 else a + 0.16):
        downpipe(f, place, ground, 24.1, 'zinc')


def add_storeys(f, a, b, windows, is_rich, way=None, roof=None):
    """Three storeys of a wing: striped foot, windows joined by a moulding, plain frames on top; `way` is the part of the top storey left open for an inner corridor, `roof` the height of a lower roof in front, under which nothing is drawn"""
    low, tall, high = ([[m, 1.45, s, h, style, 0] for m in windows] for s, h, style in ((9.8, 12.2, 'low'), (max(14.66, (roof or 0) + 0.15), 17.42, 'tall'), (20.3, 22.66, 'upper')))
    if not roof:
        add_foot(f, a, b, low, is_rich)
    f.ledge(a, b, [[0, 13.28], [0.07, 13.32], [0.07, 13.52], [0.12, 13.55], [0.16, 13.66], [0.26, 13.7], [0.26, 13.86], [0, 13.9]], 'white')
    f.holes(tall, 'sage', 13.4, 18.7, a, b, 0.45, 'white')
    for item in tall:
        m = item[0]
        f.surround(item, 0.3, 0.07, 'white', foot=False)
        f.box(m - 1.03, m + 1.03, 14.5, 14.66, -0.02, 0.16, 'white')
        f.box(m - 0.72, m + 0.72, 13.98, 14.42, 0, 0.03, 'white')
        if not is_rich:
            continue
        f.box(m - 1.04, m + 1.04, 17.72, 18.1, -0.02, 0.06, 'white')
        f.ledge(m - 1.06, m + 1.06, [[0, 18.06], [0.09, 18.1], [0.12, 18.2], [0.22, 18.24], [0.22, 18.34], [0, 18.4]], 'white', wrap=0.2)
        for side in (-1, 1):
            f.box(m + side * 1.03, m + side * 1.14, 14.66, 17.9, -0.02, 0.05, 'white')
            f.add('ball', at=[f.u(m + side * 1.2), 18.42, 0.08], size=[0.1, 0.07, 0.06], finish='carved')
            f.add('ball', at=[f.u(m + side * 1.2), 18.52, 0.07], size=[0.05, 0.08, 0.05], finish='carved')
    f.ledge(a, b, [[0, 18.4], [0.06, 18.44], [0.06, 18.58], [0.12, 18.62], [0.12, 18.7], [0, 18.74]], 'white')
    parts = [(a, way[0]), (way[1], b)] if way else [(a, b)]
    high = [item for item in high if not way or not way[0] < item[0] < way[1]]
    for left, right in parts:
        f.add('wall', outline=f.corners(left, right, 18.7, 20.0), reveal=0, d=0, finish='sage')
        f.ledge(left, right, [[0, 19.12], [0.06, 19.15], [0.06, 19.34], [0.1, 19.38], [0, 19.44]], 'white')
        f.ledge(left, right, [[0, 19.86], [0.06, 19.9], [0.06, 20.1], [0.16, 20.2], [0.16, 20.28], [0, 20.3]], 'white')
        f.holes([item for item in high if left < item[0] < right], 'sage', 20.0, 23.7, left, right, 0.45, 'white')
    if way:
        f.add('wall', outline=f.corners(*way, 22.6, 23.7), reveal=0, d=0, finish='sage')
    for item in high:
        f.surround(item, 0.33, 0.07, 'white', foot=False)
    f.ledge(a, b, [[0, 23.5], [0.05, 23.52], [0.05, 23.66], [0.1, 23.7], [0.1, 23.84], [0.18, 23.9], [0.18, 24.0], [0, 24.02]], 'white')
    f.add('wall', outline=f.corners(a, b, 23.7, 24.9), reveal=0, d=0, finish='white')
    blocks(f, a, b, 0.74, 0.25, 24.06, 24.26, 0, 0.5, 'white')
    f.ledge(a, b, [[0, 24.0], [0.12, 24.04], [0.12, 24.26], [0.62, 24.27], [0.62, 24.5], [0.7, 24.56], [0.76, 24.72], [0.76, 24.76], [0, 24.86]], 'white', wrap=0)
    f.ledge(a, b, [[0.66, 24.76], [0.82, 24.74], [0.82, 24.79], [-0.5, 25.1]], 'sheet')


def add_foot(f, a, b, low, is_rich):
    """Striped ground floor of a wing"""
    f.holes(low, 'sage', ground - 0.02, 13.4, a, b, 0.5, 'white')
    f.box(a, b, ground - 1.2, ground - 0.02, -0.5, 0, 'foot')
    clear = gaps(a, b, low, 0.06)
    f.box(a, b, ground - 0.3, 9.35, -0.05, 0.07, 'foot')
    for k in range(9):
        y = 9.42 + k * 0.42
        for left, right in (clear if 9.6 < y < 12.2 else [(a, b)]):
            f.box(left, right, y, y + 0.2, -0.02, 0.05, 'white')
    for item in low if is_rich else []:
        u = f.u(item[0])
        for k in range(-2, 3):
            f.add('prism', outline=[[u + k * 0.27 - 0.1, 12.28], [u + k * 0.27 + 0.1, 12.28], [u + k * 0.36 + 0.13, 13.0], [u + k * 0.36 - 0.13, 13.0]], d=[0, 0.07], finish='white')


def add_attic(t, f, a, b, windows):
    """Low storey behind the cornice and the half-round dormers of the drawing rooms"""
    d = -0.35
    items = [[m, 1.4, 25.25, 25.68, 'attic', 0] for m in windows]
    f.holes(items, 'sage', 24.8, 26.0, a, b, 0.25, 'white', d=d)
    for m in windows:
        for side in (-1, 1):
            f.box(m + side * 0.72, m + side * 1.0, 25.0, 25.96, d, d + 0.08, 'white')
    f.ledge(a, b, [[d, 25.84], [d + 0.14, 25.92], [d + 0.3, 26.0], [d + 0.3, 26.06], [d, 26.1]], 'white')
    f.ledge(a, b, [[d + 0.24, 26.06], [d + 0.36, 26.05], [d + 0.36, 26.22], [d - 0.3, 26.3]], 'dark')
    for y in (26.6, 26.95):
        f.box(a, b, y, y + 0.03, d + 0.1, d + 0.13, 'iron')
    for k in range(int(b - a) // 2 + 1):
        place = a + 0.3 + k * (b - a - 0.6) / (int(b - a) // 2)
        f.box(place - 0.015, place + 0.015, 26.2, 26.97, d + 0.1, d + 0.13, 'iron')
    for m in windows[1::2]:
        add_lunette(f, m, 26.55, d - 0.55)


def add_lunette(f, m, y, d):
    """Half-round dormer with a wide white arch"""
    u, big, small = f.u(m), 1.42, 1.06
    ring = lambda r, n=14: [[u + math.cos(k / n * math.pi) * r, y + math.sin(k / n * math.pi) * r] for k in range(n + 1)]
    f.add('window', rect=[u - small, u + small, y, y + small], d=d - 0.2, style='lunette', rise=small)
    f.add('trim', path=ring(small)[::-1], shape=[[0, d - 0.25], [0, d + 0.06], [0.05, d + 0.1], [0.3, d + 0.1], [0.36, d + 0.04], [0.36, d - 0.25]], finish='white')
    f.add('box', min=[u - big, y - 0.35, d - 0.3], max=[u + big, y, d + 0.1], finish='white')
    line = ring(big + 0.02)
    f.add('skin', rows=[[[p[0], p[1], d - 3.6] for p in line], [[p[0], p[1], d + 0.13] for p in line]], finish='dark')


def add_sides(t):
    """Yard and west sides, guessed after the wings; the west corners are round"""
    plain = (([[-22.6, west], [-22.6, back]], 11), ([[42.17, back], [42.17, west]], 11))
    for line, count in plain:
        f = t.front(*line)
        windows = [west + (back - west) * (i + 0.5) / count for i in range(count)]
        # the corridor to the workshops crosses the north face inside the link
        add_storeys(f, west, back, windows, False, (-36.95, -31.75) if line[0][0] > 0 else None)
    for (a, b), count in ((([42.17 - 2.6, west], [25.3, west]), 4), (([-8.5, west], [-20, west]), 4)):
        f = t.front(a, b)
        left, right = sorted((a[0], b[0]))
        add_storeys(f, left, right, [left + (right - left) * (i + 0.5) / count for i in range(count)], False)
    for middle in (33.7, -15.8):
        add_round_end(t, middle)
    court = (([[25.3, west], [25.3, -28.4]], 5), ([[-8.5, -28], [-8.5, west]], 5))
    for line, count in court:
        f = t.front(*line)
        a, b = sorted((line[0][1], line[1][1]))
        add_storeys(f, a, b, [a + (b - a) * (i + 0.5) / count for i in range(count)], False, roof=court_roof)
    f = t.front([25.3, -28.3], [-8.5, -28.3])
    add_storeys(f, -8.5, 25.3, [-8.5 + 33.8 * (i + 0.5) / 11 for i in range(11)], False, roof=court_roof)


def add_round_end(t, middle):
    """Half-round stair end to the west"""
    f, radius, count = t.front([-20, 0], [20, 0]), 6.1, 12
    ring = [[f.u(middle + math.cos(k / count * math.pi) * radius), west - math.sin(k / count * math.pi) * radius] for k in range(count + 1)]
    for y0, y1, finish in ((ground - 1, 9.35, 'foot'), (9.35, 23.9, 'sage'), (23.9, 24.8, 'white')):
        f.add('skin', rows=[[[u, y0, d] for u, d in ring[::-1]], [[u, y1, d] for u, d in ring[::-1]]], finish=finish)
    f.add('cornice', path=ring[::-1], shape=[[0, 24.0], [0.12, 24.26], [0.62, 24.27], [0.62, 24.5], [0.76, 24.72], [0, 24.86]], finish='white')
    for low, high in ((13.3, 13.86), (18.4, 18.7), (19.9, 20.28)):
        f.add('cornice', path=ring[::-1], shape=[[0, low], [0.1, low + 0.06], [0.2, high - 0.1], [0.2, high], [0, high + 0.03]], finish='white')


def add_roofs(t):
    """Low sheet roofs with ridges along the three wings"""
    f = t.front([-20, 0], [20, 0])
    e = 26.2
    for a, b, face in ((-22.6, 42.17, back - 0.5),):
        deep = -28.2
        ridge = (face + deep) / 2
        for points in ([[a, e, face], [b, e, face], [b - 2, 28.1, ridge], [a + 2, 28.1, ridge]], [[b, e, deep], [a, e, deep], [a + 2, 28.1, ridge], [b - 2, 28.1, ridge]], [[b, e, face], [b, e, deep], [b - 2, 28.1, ridge]], [[a, e, deep], [a, e, face], [a + 2, 28.1, ridge]]):
            f.add('plane', points=[[f.u(r), y, o] for r, y, o in points], finish='dark')
    for a, b in ((25.3, 42.17), (-22.6, -8.5)):
        middle, top = (a + b) / 2, 27.4
        for points in ([[b, 24.85, -28], [b, 24.85, west - 5], [middle, top, west - 1], [middle, top, -28]], [[a, 24.85, west - 5], [a, 24.85, -28], [middle, top, -28], [middle, top, west - 1]], [[b, 24.85, west - 5], [a, 24.85, west - 5], [middle, top, west - 1]]):
            f.add('plane', points=[[f.u(r), y, o] for r, y, o in points], finish='dark')
    f.add('slab', outline=[[f.u(0.1), -0.3], [f.u(wide - 0.1), -0.3], [f.u(wide - 0.1), back - 3], [f.u(0.1), back - 3]], y=[25.3, 25.5], finish='dark')
    f.add('slab', outline=[[f.u(-8.5), -28.2], [f.u(25.3), -28.2], [f.u(25.3), west], [f.u(-8.5), west]], y=[court_roof - 0.2, court_roof], finish='sheet')
    stacks = [(-5.9, -7.0, 28.0, 0.55), (-2.0, -6.2, 28.7, 0.6), (1.2, -6.4, 29.0, 0.6), (12.9, -6.5, 29.3, 1.1), (23.4, -6.4, 28.6, 0.6), (30, -7.5, 28.4, 0.6), (-17, -8, 28.4, 0.6)]
    for r, o, top, size in stacks:
        f.box(r - size / 2, r + size / 2, 25.5, top, o - 0.35, o + 0.35, 'chimney')
        f.box(r - size / 2 - 0.08, r + size / 2 + 0.08, top, top + 0.1, o - 0.43, o + 0.43, 'dark')
    body = [[-22.6, back], [0, back], [0, 0], [wide, 0], [wide, back], [42.17, back], [42.17, -28.2], [-22.6, -28.2]]
    flat = [[[r, o, 26.2] for r, o in body]]
    t.mass(body, 8.6, 26.2, flat)
    for a, b in ((25.3, 42.17), (-22.6, -8.5)):
        ring = [[b, -28.2], [b, west - 4], [b - 3, west - 6], [a + 3, west - 6], [a, west - 4], [a, -28.2]]
        t.mass(ring, 8.2, 24.8, [[[r, o, 24.8] for r, o in ring]])
    court = [[-8.5, -28.2], [25.3, -28.2], [25.3, west], [-8.5, west]]
    t.mass(court, 8.6, court_roof, [[[r, o, court_roof] for r, o in court]])
