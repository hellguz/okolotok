"""Own drawings of the majolica of the Stroganov workshops on the institute's houses, by eye after open photos; shapes in shares of the board from its lower left corner"""
import math

blue, deep, white, gold, rust, sky, skin = '#3d4f9c', '#2b3a74', '#dfe3e6', '#c79b3c', '#8a4a2a', '#7fa0d0', '#e0c27c'
teal, mist, dusk = '#2f5874', '#9fb9c4', '#1f3c54'


def mirrored(shapes):
    """The same shapes on both halves of the board"""
    return [*shapes, *(flip(shape) for shape in shapes)]


def flip(shape):
    kind = shape[0]
    if kind == 'r':
        return ['r', round(1 - shape[3], 4), shape[2], round(1 - shape[1], 4), shape[4], *shape[5:]]
    if kind == 'c':
        return ['c', round(1 - shape[1], 4), *shape[2:]]
    return ['p', shape[1], [round(1 - v, 4) if i % 2 == 0 else v for i, v in enumerate(shape[2])]]


def rounded(art, tall):
    """Discs with their radius in shares of the width, as the sign art wants it in shares of the height"""
    return [[*shape[:3], round(shape[3] / tall, 5), *shape[4:]] if shape[0] == 'c' else shape for shape in art]


def leaf(x, y, long, wide, angle, colour, tall):
    """Pointed leaf from its foot; long and wide in shares of the board's width, tall is height by width of the board"""
    c, s = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    points = [(0, 0), (0.35, 0.5), (0.7, 0.35), (1, 0), (0.7, -0.35), (0.35, -0.5)]
    return ['p', colour, [round(v, 4) for a, b in points for v in (x + (a * long * c - b * wide * s), y + (a * long * s + b * wide * c) / tall)]]


def stroke(points, pen, colour, tall):
    """Brush line through points in shares of the board"""
    left, right = [], []
    for i, (x, y) in enumerate(points):
        (ax, ay), (bx, by) = points[max(i - 1, 0)], points[min(i + 1, len(points) - 1)]
        dx, dy = bx - ax, (by - ay) * tall
        long = math.hypot(dx, dy) or 1
        half = pen / 2 * (0.45 if i == len(points) - 1 else 1)
        left.append((x - dy / long * half, y + dx / long * half / tall))
        right.append((x + dy / long * half, y - dx / long * half / tall))
    return ['p', colour, [round(v, 4) for point in (*left, *right[::-1]) for v in point]]


def curl(x, y, radius, start, turns, pen, colour, tall, side=1):
    """Scroll that winds into its middle"""
    count = max(round(turns * 12), 6)
    line = [(x + math.cos(math.radians(start) + side * k / count * turns * math.tau) * radius * (1 - 0.8 * k / count), y + math.sin(math.radians(start) + side * k / count * turns * math.tau) * radius * (1 - 0.8 * k / count) / tall) for k in range(count + 1)]
    return stroke(line, pen, colour, tall)


def front_panel():
    """Tall panel between the windows of the first floor: grotesques round a niche with a figure, in a frame of square tiles"""
    tall, half = 2.25, []
    art = [['r', 0, 0, 1, 1, '#6e3a28']]
    for k in range(27):
        y = k / 27
        half += [['r', 0.01, y + 0.004, 0.075, y + 0.033, gold if k % 2 else rust], ['r', 0.03, y + 0.011, 0.055, y + 0.026, deep if k % 2 else skin]]
    for k in range(6):
        x = 0.08 + k * 0.07
        half += [['r', x, 0.003, x + 0.06, 0.031, gold if k % 2 else rust], ['r', x, 0.969, x + 0.06, 0.997, gold if k % 2 else rust]]
    art += mirrored(half) + [['r', 0.085, 0.036, 0.915, 0.964, '#c8b68c'], ['r', 0.1, 0.043, 0.9, 0.957, blue]]
    half = [curl(0.24, 0.9, 0.075, 90, 1.3, 0.022, white, tall), curl(0.22, 0.8, 0.07, -90, 1.2, 0.02, white, tall), curl(0.2, 0.25, 0.08, 90, 1.3, 0.022, white, tall), curl(0.22, 0.12, 0.085, -60, 1.3, 0.024, white, tall), curl(0.36, 0.085, 0.06, 200, 1.1, 0.02, white, tall, -1)]
    half += [stroke([(0.18, 0.36), (0.2, 0.45), (0.17, 0.53), (0.2, 0.62), (0.18, 0.7)], 0.02, white, tall)]
    for y in (0.34, 0.42, 0.5, 0.58, 0.66):
        half += [leaf(0.185, y, 0.085, 0.035, 35, white, tall), leaf(0.185, y, 0.065, 0.035, 145, mist, tall), ['c', 0.185, y + 0.032, 0.014, gold]]
    half += [leaf(0.36, 0.76, 0.16, 0.05, 140, white, tall), leaf(0.38, 0.755, 0.14, 0.04, 110, white, tall), ['c', 0.34, 0.715, 0.018, gold], ['r', 0.15, 0.74, 0.28, 0.75, skin], leaf(0.215, 0.69, 0.06, 0.05, 90, gold, tall)]
    half += [['r', 0.27, 0.32, 0.31, 0.56, '#9a5b34'], ['r', 0.25, 0.3, 0.33, 0.33, gold], ['r', 0.25, 0.55, 0.33, 0.575, gold]]
    art += mirrored(half)
    dome = [(0.5 + math.cos(k / 14 * math.pi) * 0.25, 0.565 + math.sin(k / 14 * math.pi) * 0.25 / tall * 1.15) for k in range(15)]
    inner = [(0.5 + math.cos(k / 14 * math.pi) * 0.17, 0.555 + math.sin(k / 14 * math.pi) * 0.17 / tall * 1.15) for k in range(15)]
    art += [['p', '#a8653a', [round(v, 4) for p in dome for v in p]], ['r', 0.31, 0.31, 0.69, 0.57, '#a8653a'], ['p', sky, [round(v, 4) for p in inner for v in p]], ['r', 0.33, 0.33, 0.67, 0.557, sky]]
    art += [['r', 0.3, 0.295, 0.7, 0.32, gold], ['r', 0.44, 0.34, 0.56, 0.355, white], ['r', 0.465, 0.355, 0.495, 0.45, skin], ['r', 0.505, 0.355, 0.535, 0.45, skin], ['p', skin, [0.455, 0.44, 0.545, 0.44, 0.56, 0.53, 0.44, 0.53]], ['c', 0.5, 0.552, 0.03, skin], stroke([(0.45, 0.525), (0.41, 0.48), (0.44, 0.455)], 0.022, skin, tall), stroke([(0.55, 0.525), (0.6, 0.55), (0.62, 0.585)], 0.022, skin, tall)]
    art += [['r', 0.37, 0.8, 0.63, 0.925, white], ['r', 0.4, 0.815, 0.6, 0.905, '#8d5a36'], ['c', 0.5, 0.862, 0.055, skin], ['r', 0.34, 0.79, 0.66, 0.803, gold], ['r', 0.34, 0.922, 0.66, 0.935, white]]
    art += [['p', white, [0.38, 0.24, 0.62, 0.24, 0.57, 0.15, 0.43, 0.15]], ['r', 0.35, 0.24, 0.65, 0.258, gold], ['r', 0.46, 0.1, 0.54, 0.15, mist], ['r', 0.4, 0.085, 0.6, 0.1, white], ['c', 0.5, 0.2, 0.035, rust], ['c', 0.5, 0.275, 0.028, white]]
    return rounded(art, tall)


def strip():
    """Upright strip of patterned tiles beside the windows of the second floor"""
    tall, art = 11.5, [['r', 0, 0, 1, 1, teal], ['r', 0, 0, 0.1, 1, dusk], ['r', 0.9, 0, 1, 1, dusk]]
    count = 9
    for k in range(count):
        y, step = k / count, 1 / count
        art += mirrored([curl(0.3, y + step * 0.3, 0.17, 20, 0.9, 0.09, mist, tall), leaf(0.5, y + step * 0.45, 0.42, 0.2, 55, mist, tall)])
        art += [['c', 0.5, y + step * 0.16, 0.15, mist], ['c', 0.5, y + step * 0.16, 0.07, dusk], leaf(0.5, y + step * 0.5, 0.55, 0.26, 90, white, tall)]
    return rounded(art, tall)


def plate(text, size, face, letters, edge, text_tall, font='sans'):
    """Long plate with a rim of small tiles"""
    w, h = size
    rim = 0.085
    count = round(w / 0.1)
    art = [['r', 0, 0, 1, 1, dusk]]
    for k in range(count):
        x = k / count
        art += [['r', x + 0.15 / count, y, x + 0.7 / count, y + 0.045 / h, mist] for y in (0.02 / h, 1 - 0.065 / h)]
    art += [['r', rim / w, rim / h, 1 - rim / w, 1 - rim / h, edge], ['r', (rim + 0.02) / w, (rim + 0.02) / h, 1 - (rim + 0.02) / w, 1 - (rim + 0.02) / h, face]]
    return art


def ear(side):
    """Pierced end of a plate with scrolls and a rosette"""
    tall = 1.35
    art = [stroke([(0.02, 0.06), (0.3, 0.1), (0.42, 0.3), (0.3, 0.5), (0.42, 0.7), (0.3, 0.9), (0.02, 0.94)], 0.16, teal, tall), curl(0.3, 0.25, 0.16, 0, 1, 0.07, mist, tall), curl(0.3, 0.75, 0.16, 0, 1, 0.07, mist, tall, -1), ['r', 0, 0.1, 0.16, 0.9, teal], ['r', 0.04, 0.16, 0.1, 0.84, mist], ['r', 0.4, 0.46, 0.62, 0.54, teal], ['c', 0.78, 0.5, 0.17, '#8f9a92'], ['c', 0.78, 0.5, 0.07, '#5b675f']]
    art = rounded(art, tall)
    return art if side > 0 else [flip(shape) for shape in art]


def medallion():
    """Blue disc with a shield between the gables"""
    tall = 1
    return [['c', 0.5, 0.5, 0.5, '#e4e5df'], ['c', 0.5, 0.5, 0.4, deep], ['c', 0.5, 0.5, 0.29, '#d9dcd6'], ['p', '#3c4038', [0.34, 0.66, 0.66, 0.66, 0.64, 0.42, 0.5, 0.29, 0.36, 0.42]], ['r', 0.48, 0.36, 0.52, 0.66, gold], ['r', 0.39, 0.52, 0.61, 0.56, gold], leaf(0.5, 0.57, 0.11, 0.07, 90, gold, tall)]


def clay_medallion():
    """Head in profile in burnt clay with a wide pale ring"""
    head = [0.44, 0.3, 0.58, 0.3, 0.58, 0.39, 0.64, 0.41, 0.63, 0.47, 0.67, 0.5, 0.63, 0.56, 0.62, 0.64, 0.52, 0.69, 0.41, 0.65, 0.37, 0.54, 0.43, 0.42]
    return [['c', 0.5, 0.5, 0.5, '#d9d6c9'], ['c', 0.5, 0.5, 0.44, '#cfccbe'], ['c', 0.5, 0.5, 0.31, '#6f4a2c'], ['c', 0.5, 0.5, 0.28, '#8a6038'], ['p', '#5f3d22', [v + (0.02 if i % 2 == 0 else -0.015) for i, v in enumerate(head)]], ['p', '#ab8152', head]]


def door_strip():
    """Upright panel of majolica beside the main door: a blue field with a stem between two rosettes"""
    tall, sand, red = 3.4, '#b6a079', '#6a3a2c'
    art = [['r', 0, 0, 1, 1, '#a9a18f'], ['r', 0.1, 0.03, 0.9, 0.97, red], ['r', 0.16, 0.05, 0.84, 0.95, sand], ['r', 0.24, 0.27, 0.76, 0.73, deep], ['r', 0.3, 0.29, 0.7, 0.71, blue]]
    for y in (0.14, 0.86):
        art += [['r', 0.2, y - 0.075, 0.8, y + 0.075, red], ['r', 0.24, y - 0.063, 0.76, y + 0.063, sand], ['c', 0.5, y, 0.2, red], ['c', 0.5, y, 0.14, '#c9b48a'], ['c', 0.5, y, 0.06, '#8f5a38']]
    art += mirrored([leaf(0.5, 0.34 + k * 0.08, 0.2, 0.08, 40, '#b9a77d', tall) for k in range(4)] + [['r', 0.2, 0.235, 0.5, 0.255, red], ['r', 0.2, 0.745, 0.5, 0.765, red]])
    art += [['r', 0.47, 0.3, 0.53, 0.69, '#c2b083'], ['r', 0.36, 0.3, 0.64, 0.325, '#c2b083']]
    return rounded(art, tall)


navy, chalk, ochre, wine = '#22305f', '#dcdcd4', '#b58732', '#4e1f24'


def bookshop_panel():
    """Large panel of 1898 on the bookshop house: garlands, vases and dragons round a dark red field with the tools of the architect"""
    tall, half = 2.07, []
    line = lambda points, pen=0.014, colour=chalk: stroke(points, pen, colour, tall)
    for points, pen in (([(0.032, 0.012), (0.032, 0.835)], 0.013), ([(0.026, 0.835), (0.112, 0.835)], 0.013), ([(0.11, 0.832), (0.11, 0.872), (0.15, 0.893), (0.185, 0.915), (0.2, 0.94)], 0.013), ([(0.196, 0.94), (0.34, 0.94)], 0.013), ([(0.338, 0.937), (0.338, 0.98)], 0.013), ([(0.333, 0.98), (0.5, 0.98)], 0.013),
                        ([(0.006, 0.003), (0.006, 0.852)], 0.012), ([(0.0, 0.852), (0.065, 0.852)], 0.012), ([(0.065, 0.85), (0.065, 0.882), (0.13, 0.91), (0.17, 0.955)], 0.012), ([(0.17, 0.955), (0.305, 0.96)], 0.012), ([(0.305, 0.955), (0.305, 1.0)], 0.012)):
        half.append(stroke([points[0], *points[1:], points[-1]], pen, ochre, tall))
    half.append(['r', 0.0, 0.006, 0.5, 0.013, ochre])
    # white frame with ears, wine-red field with a rounded inner frame
    half += [['r', 0.26, 0.245, 0.31, 0.745, chalk], ['r', 0.215, 0.72, 0.5, 0.745, chalk], ['r', 0.27, 0.245, 0.5, 0.285, chalk], ['r', 0.1, 0.27, 0.27, 0.283, chalk], ['r', 0.06, 0.588, 0.27, 0.602, chalk], ['r', 0.175, 0.575, 0.27, 0.615, chalk]]
    half += [['p', chalk, [0.215, 0.745, 0.26, 0.75, 0.3, 0.72, 0.27, 0.69, 0.235, 0.715, 0.2, 0.735]], ['p', chalk, [0.26, 0.63, 0.2, 0.632, 0.2, 0.645, 0.175, 0.665, 0.175, 0.69, 0.2, 0.668, 0.26, 0.655]], ['p', ochre, [0.172, 0.685, 0.158, 0.683, 0.163, 0.655, 0.2, 0.632, 0.18, 0.66]], ['p', chalk, [0.26, 0.475, 0.22, 0.475, 0.235, 0.5, 0.26, 0.515]], ['p', ochre, [0.215, 0.515, 0.205, 0.49, 0.22, 0.465, 0.24, 0.47, 0.225, 0.49, 0.225, 0.512]]]
    half += [['r', 0.3, 0.285, 0.5, 0.72, wine], ['r', 0.315, 0.38, 0.342, 0.62, chalk], line([(0.325, 0.61), (0.335, 0.65), (0.37, 0.683), (0.43, 0.7), (0.5, 0.703)], 0.03)]
    half += [line([(0.325, 0.38), (0.325, 0.33), (0.36, 0.295), (0.42, 0.268), (0.5, 0.262)], 0.05), line([(0.35, 0.36), (0.35, 0.335), (0.39, 0.3), (0.45, 0.287)], 0.008, wine), ['c', 0.33, 0.62, 0.018, chalk], ['c', 0.33, 0.6, 0.014, chalk], ['c', 0.345, 0.365, 0.02, chalk], ['c', 0.335, 0.385, 0.014, chalk], curl(0.47, 0.285, 0.035, 90, 1.3, 0.012, chalk, tall, 1)]
    half += [line([(0.33, 0.7), (0.35, 0.692), (0.38, 0.708), (0.41, 0.698), (0.45, 0.715), (0.49, 0.708)], 0.014), line([(0.33, 0.702), (0.36, 0.685), (0.37, 0.68)], 0.01)]
    # shell, palmette and scrolls above the frame
    half += [['p', ochre, [0.5, 0.82, 0.46, 0.818, 0.46, 0.8, 0.42, 0.79, 0.44, 0.775, 0.47, 0.768, 0.5, 0.768]], ['p', chalk, [0.5, 0.765, 0.43, 0.768, 0.45, 0.75, 0.38, 0.745, 0.5, 0.74]], line([(0.44, 0.815), (0.36, 0.84), (0.33, 0.865), (0.35, 0.895), (0.34, 0.91), (0.3, 0.905)], 0.03), curl(0.36, 0.818, 0.04, 90, 1.4, 0.015, chalk, tall, 1), leaf(0.33, 0.91, 0.06, 0.04, 220, chalk, tall)]
    half += [leaf(0.49, 0.845, 0.13, 0.05, 125, chalk, tall), leaf(0.49, 0.85, 0.15, 0.05, 105, chalk, tall), leaf(0.49, 0.87, 0.16, 0.05, 92, chalk, tall), leaf(0.49, 0.93, 0.07, 0.04, 140, chalk, tall), leaf(0.49, 0.94, 0.06, 0.03, 95, chalk, tall)]
    half += [['c', 0.425, 0.885 - 0.011 * k, 0.008, chalk] for k in range(4)]
    # rod with strings of beads, two vases of flowers
    half += [['r', 0.125, 0.788, 0.42, 0.792, chalk]]
    half += [['c', 0.135 + 0.12 * k / 8, 0.787 - 0.02 * math.sin(k / 8 * math.pi), 0.009, chalk] for k in range(9)]
    half += [['c', 0.295 + 0.11 * k / 8, 0.787 - 0.02 * math.sin(k / 8 * math.pi), 0.009, chalk] for k in range(9)]
    half += [['c', 0.135, 0.775 - 0.011 * k, 0.008, chalk] for k in range(4)] + [['p', ochre, [0.135, 0.738, 0.12, 0.715, 0.15, 0.715]]]
    for x, y, size in ((0.275, 0.79, 1.0), (0.115, 0.575, 1.25)):
        s = size * 0.045
        half += [['p', chalk, [x - s * 0.7, y + s * 0.9, x + s * 0.7, y + s * 0.9, x + s * 0.6, y + s * 0.5, x + s * 0.25, y, x, y - s * 0.3, x - s * 0.25, y, x - s * 0.6, y + s * 0.5]], ['p', ochre, [x - s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.6, x + s * 0.3, y + s * 0.15, x - s * 0.3, y + s * 0.15]]]
        half += [leaf(x, y + s * 0.8, size * 0.085, 0.025, angle, chalk, tall) for angle in (40, 65, 90, 115, 140)]
        half += [['c', x + (k - 1.5) * s * 0.5, y + s * (1.15 + 0.25 * (k % 2)), 0.014 * size, chalk] for k in range(4)]
    half += [leaf(0.115, 0.66 + 0.012 * k, 0.07, 0.022, 90 + 50 * (-1) ** k, chalk, tall) for k in range(4)]
    half += [line([(0.275, 0.79), (0.285, 0.77), (0.265, 0.758), (0.275, 0.745)], 0.012)]
    # golden draperies with tassels
    for x0, x1, y, drop in ((0.065, 0.265, 0.595, 0.04), (0.105, 0.27, 0.272, 0.04)):
        count = 12
        upper = [(x0 + (x1 - x0) * k / count, y - drop * 0.95 * math.sin(k / count * math.pi)) for k in range(count + 1)]
        lower = [(x0 + (x1 - x0) * k / count, y - 0.006 - (drop * 1.55 + 0.008 * (k % 2)) * math.sin(k / count * math.pi)) for k in range(count + 1)]
        half.append(['p', ochre, [round(v, 4) for point in (*upper, *lower[::-1]) for v in point]])
    half += [['p', ochre, [0.258, 0.59, 0.25, 0.53, 0.245, 0.49, 0.285, 0.49, 0.272, 0.53, 0.268, 0.59]], ['c', 0.262, 0.592, 0.016, chalk]]
    half += [['p', '#9a6238', [0.06, y, 0.045, y - 0.03, 0.075, y - 0.03]] for y in (0.565, 0.535, 0.513)]
    half += [['c', 0.102, 0.265 - 0.012 * k, 0.007, '#9a6238'] for k in range(6)] + [['c', 0.27, 0.235 - 0.012 * k, 0.007, '#9a6238'] for k in range(3)]
    # two scrolls on each side, dragons below
    half += [curl(0.12, 0.418, 0.085, 60, 1.9, 0.02, chalk, tall, 1), curl(0.13, 0.342, 0.085, -60, 1.9, 0.02, chalk, tall, -1), ['c', 0.115, 0.418, 0.022, chalk], ['c', 0.13, 0.342, 0.022, chalk]]
    half += [line([(0.21, 0.395), (0.21, 0.43), (0.17, 0.46), (0.12, 0.485), (0.11, 0.51), (0.15, 0.525), (0.12, 0.522)], 0.026), line([(0.21, 0.4), (0.24, 0.37), (0.235, 0.33), (0.2, 0.3), (0.12, 0.29)], 0.024)]
    half += [leaf(x, y, 0.07, 0.03, angle, chalk, tall) for x, y, angle in ((0.18, 0.44, 30), (0.15, 0.5, 20), (0.12, 0.52, 190), (0.05, 0.43, 110), (0.06, 0.37, 240), (0.06, 0.34, 130), (0.08, 0.3, 200), (0.2, 0.385, 250), (0.17, 0.455, 80), (0.22, 0.395, 60))]
    half += [line([(0.1, 0.2), (0.14, 0.195), (0.145, 0.16), (0.13, 0.12), (0.15, 0.085), (0.22, 0.065), (0.31, 0.075), (0.375, 0.11), (0.375, 0.16), (0.33, 0.19), (0.29, 0.185)], 0.036), curl(0.225, 0.12, 0.085, 100, 1.1, 0.016, chalk, tall, 1)]
    half += [['p', chalk, [0.28, 0.19, 0.29, 0.17, 0.33, 0.165, 0.37, 0.18, 0.36, 0.2, 0.32, 0.222, 0.325, 0.2]], ['c', 0.31, 0.186, 0.008, ochre]]
    half += [leaf(0.225, 0.12, 0.05, 0.035, angle, ochre, tall) for angle in range(0, 360, 60)] + [['c', 0.225, 0.12, 0.014, '#7c5520']]
    half += [leaf(x, y, long, 0.03, angle, chalk, tall) for x, y, long, angle in ((0.36, 0.19, 0.07, 20), (0.38, 0.17, 0.06, -10), (0.385, 0.14, 0.06, -20), (0.24, 0.2, 0.07, 70), (0.22, 0.19, 0.08, 120), (0.15, 0.08, 0.1, 170), (0.1, 0.075, 0.05, 210), (0.1, 0.085, 0.05, 130), (0.33, 0.065, 0.08, 250), (0.32, 0.05, 0.07, 290), (0.33, 0.05, 0.07, 215), (0.42, 0.09, 0.05, 60))]
    half += [line([(0.17, 0.1), (0.19, 0.06), (0.17, 0.035), (0.21, 0.025)], 0.02), curl(0.19, 0.032, 0.03, 120, 1.1, 0.012, chalk, tall, -1), line([(0.2, 0.15), (0.24, 0.17), (0.23, 0.2)], 0.014), curl(0.425, 0.08, 0.04, 0, 1.2, 0.012, chalk, tall, 1)]
    # basket under the frame
    half += [['p', chalk, [0.5, 0.28, 0.4, 0.265, 0.43, 0.235, 0.4, 0.21, 0.44, 0.185, 0.46, 0.15, 0.44, 0.12, 0.475, 0.1, 0.5, 0.08]], ['r', 0.37, 0.148, 0.5, 0.154, chalk], ['p', ochre, [0.5, 0.215, 0.452, 0.215, 0.462, 0.175, 0.475, 0.165, 0.5, 0.165]], ['p', ochre, [0.38, 0.225, 0.375, 0.21, 0.4, 0.19, 0.415, 0.19, 0.39, 0.212]], ['c', 0.465, 0.232, 0.022, ochre], leaf(0.49, 0.235, 0.06, 0.03, 100, chalk, tall), ['r', 0.445, 0.217, 0.5, 0.224, '#a9aaa4'], leaf(0.495, 0.02, 0.07, 0.04, 100, chalk, tall), leaf(0.495, 0.035, 0.07, 0.03, 150, chalk, tall)]
    art = [['r', 0, 0, 1, 1, navy], *mirrored(half)]
    # tools on a string, the year above
    art += [line([(0.45, 0.68), (0.43, 0.64)], 0.006), line([(0.52, 0.68), (0.55, 0.64)], 0.006), ['p', ochre, [0.478, 0.7, 0.502, 0.7, 0.512, 0.635, 0.468, 0.635]], ['r', 0.42, 0.607, 0.56, 0.637, chalk], ['r', 0.44, 0.611, 0.54, 0.633, '#8a6a30'], ['t', '1898', 0.49, 0.622, 0.018, '#e6dfc4', 'serif', 'c', 0.09]]
    art += [line([(0.49, 0.6), (0.49, 0.545), (0.43, 0.512)], 0.008), line([(0.49, 0.545), (0.55, 0.512)], 0.008), line([(0.48, 0.6), (0.41, 0.585), (0.43, 0.565), (0.4, 0.545), (0.4, 0.52)], 0.012), line([(0.5, 0.6), (0.56, 0.585), (0.54, 0.565), (0.57, 0.545), (0.56, 0.52)], 0.012)]
    art += [['p', ochre, [0.4, 0.468, 0.56, 0.468, 0.48, 0.51]], ['p', chalk, [0.42, 0.505, 0.47, 0.512, 0.53, 0.505, 0.54, 0.46, 0.44, 0.455]], line([(0.44, 0.51), (0.46, 0.49), (0.5, 0.475), (0.55, 0.45)], 0.018), line([(0.485, 0.46), (0.485, 0.41)], 0.016), ['p', ochre, [0.415, 0.378, 0.55, 0.378, 0.54, 0.4, 0.52, 0.413, 0.45, 0.413, 0.425, 0.4]], ['p', chalk, [0.43, 0.405, 0.48, 0.39, 0.54, 0.405, 0.51, 0.382, 0.45, 0.382]], ['p', chalk, [0.47, 0.378, 0.5, 0.378, 0.487, 0.36]], line([(0.486, 0.36), (0.486, 0.328)], 0.012, '#8d8d88')]
    for k in range(1, 20):
        art.append(['r', 0, k / 20, 1, k / 20 + 0.0008, '#1e2a52'])
    for k in range(1, 10):
        art.append(['r', k / 10, 0, k / 10 + 0.0016, 1, '#1e2a52'])
    return rounded(art, tall)


def bookshop_tiles():
    """Band of glazed tiles in dark red, brown and green with bronze letters"""
    tones = ['#4a2a22', '#56322a', '#3f2c26', '#5f4538', '#565a4c', '#40483d', '#7d7067', '#4b2822', '#553a2e', '#6c6158', '#47322c', '#33292a']
    art = [['r', 0, 0, 1, 1, '#2a1c19']]
    for i in range(27):
        for k in range(8):
            art.append(['r', i / 27 + 0.0008, k / 8 + 0.006, (i + 1) / 27 - 0.0008, (k + 1) / 8 - 0.006, tones[(i * 7 + k * 11 + i * i * k + (i * k) // 3) % 12]])
    for dx, dy, colour in ((0.0025, -0.014, '#1d1310'), (0, 0, '#9c8571')):
        art += [['t', 'К Н И Ж Н А Я   Л А В К А', 0.5 + dx, 0.72 + dy, 0.16, colour, 'serif', 'c', 0.8], ['t', 'А Р Х И Т Е К Т О Р А', 0.5 + dx, 0.42 + dy, 0.24, colour, 'serif', 'c', 0.8]]
    return art


def bookshop_figure(side):
    """Cream relief with a standing figure at a board, seen faintly by its shadows"""
    dark, pale, flip_x = '#c2b79d', '#ece5d2', (lambda x: x if side < 0 else 1 - x)
    poly = lambda colour, points: ['p', colour, [v if i % 2 else round(flip_x(v), 4) for i, v in enumerate(points)]]
    art = [['r', 0, 0, 1, 1, '#ddd4bd']]
    art += [poly(dark, [0.38, 0.1, 0.7, 0.1, 0.68, 0.5, 0.74, 0.72, 0.58, 0.8, 0.42, 0.72, 0.4, 0.45]), poly(pale, [0.42, 0.12, 0.66, 0.12, 0.64, 0.5, 0.7, 0.7, 0.57, 0.77, 0.45, 0.7, 0.44, 0.45])]
    art += [['c', round(flip_x(0.57), 4), 0.85, 0.05, dark], ['c', round(flip_x(0.56), 4), 0.855, 0.043, pale], poly(dark, [0.46, 0.7, 0.14, 0.78, 0.15, 0.74, 0.46, 0.63]), poly(pale, [0.46, 0.69, 0.17, 0.77, 0.17, 0.75, 0.46, 0.65])]
    art += [['r', *sorted((flip_x(0.1), flip_x(0.3)))[:1], 0.3, sorted((flip_x(0.1), flip_x(0.3)))[1], 0.31, dark], poly(dark, [0.1, 0.05, 0.9, 0.05, 0.9, 0.065, 0.1, 0.065]), poly(dark, [0.14, 0.1, 0.3, 0.1, 0.3, 0.3, 0.14, 0.3]), poly(pale, [0.16, 0.11, 0.28, 0.11, 0.28, 0.29, 0.16, 0.29])]
    return art


def glazed_brick(wide, high):
    """Small cream glazed brick in dark joints, sizes in metres"""
    tones, art = ['#dccfab', '#d6c8a2', '#e0d4b3', '#d1c29b', '#dacda8'], [['r', 0, 0, 1, 1, '#564a3a']]
    rows, step = round(high / 0.071), 0.145
    for k in range(rows):
        for i in range(-1, math.ceil(wide / step) + 1):
            x0, x1 = max(0, (i + k % 2 / 2) * step + 0.012), min(wide, (i + 1 + k % 2 / 2) * step)
            if x1 > x0:
                art.append(['r', x0 / wide, (k + 0.14) / rows, x1 / wide, (k + 1) / rows, tones[(i * 5 + k * 3 + i * k) % 5]])
    return art


def bookshop_plaque():
    return [['r', 0, 0, 1, 1, '#2f2320'], ['r', 0.04, 0.05, 0.96, 0.06, '#8d7a5a'], ['r', 0.04, 0.94, 0.96, 0.95, '#8d7a5a'], ['c', 0.5, 0.82, 0.06, '#8d7a5a'], *[['r', 0.5 - w / 2, y, 0.5 + w / 2, y + 0.035, '#8d7a5a'] for y, w in ((0.66, 0.5), (0.57, 0.6), (0.46, 0.74), (0.36, 0.7), (0.24, 0.5), (0.15, 0.4))]]
