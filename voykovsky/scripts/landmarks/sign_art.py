"""Pictures of signs for Front.add_sign: shapes in shares of the board from its lower left corner, as in sign-posters.json. Letters with a slant become polygons, which needs fontTools; logos are own simple drawings"""
import math
from functools import lru_cache
from pathlib import Path
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

fonts = Path(__file__).resolve().parents[2] / 'data/fonts'


def ground(colour, edge=None, size=(1, 1), rim=0.02):
    """Board, with a rim in metres in another colour"""
    if not edge:
        return [['r', 0, 0, 1, 1, colour]]
    x, y = rim / size[0], rim / size[1]
    return [['r', 0, 0, 1, 1, edge], ['r', x, y, 1 - x, 1 - y, colour]]


def line(text, x, y, tall, colour, font, widest=0.92, align='c'):
    """One line; y is the foot of its capitals and tall their height"""
    return ['t', text, x, y, tall, colour, font, align, widest]


def spaced(text, x0, x1, y, tall, colour, font):
    """Letters set apart, their middles spread evenly from x0 to x1"""
    step = (x1 - x0) / (len(text) - 1)
    return [['t', letter, x0 + step * i, y, tall, colour, font, 'c', 1] for i, letter in enumerate(text) if letter != ' ']


def blend(colours, x0=0, x1=1, y0=0, y1=1, steps=24):
    """Colours that run into each other from left to right"""
    parts = [[int(colour[i:i + 2], 16) for i in (1, 3, 5)] for colour in colours]
    found = []
    for k in range(steps):
        at = (k + 0.5) / steps * (len(parts) - 1)
        a, b, share = parts[int(at)], parts[int(at) + 1], at % 1
        paint = '#' + ''.join(f'{round(p + (q - p) * share):02x}' for p, q in zip(a, b))
        found.append(['r', x0 + (x1 - x0) * k / steps, y0, x0 + (x1 - x0) * (k + 1) / steps, y1, paint])
    return found


def strokes(text, x0, x1, y, tall, colour, size, pen, letters):
    """Letters painted by hand with one brush: letters gives lines of points in a square per letter"""
    step, found = (x1 - x0) / len(text), []
    for i, letter in enumerate(text):
        for path in letters.get(letter, []):
            points = [((x0 + step * (i + 0.14 + 0.72 * u)) * size[0], (y + tall * v) * size[1]) for u, v in path]
            for a, b in zip(points, points[1:]):
                long = math.dist(a, b)
                side, along = ((a[1] - b[1]) / long * pen / 2, (b[0] - a[0]) / long * pen / 2), ((b[0] - a[0]) / long * pen / 2, (b[1] - a[1]) / long * pen / 2)
                corners = [(a[0] - along[0] + side[0], a[1] - along[1] + side[1]), (b[0] + along[0] + side[0], b[1] + along[1] + side[1]), (b[0] + along[0] - side[0], b[1] + along[1] - side[1]), (a[0] - along[0] - side[0], a[1] - along[1] - side[1])]
                found.append(['p', colour, [round(value / size[k], 4) for corner in corners for k, value in enumerate(corner)]])
    return found


@lru_cache(None)
def open_font(name, weight):
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    font = TTFont(fonts / f'{name}.ttf')
    return instantiateVariableFont(font, {'wght': weight}) if weight else font


def slanted(text, x0, x1, y, tall, colour, size, file='playfair', weight=800, lean=0.22):
    """Line in an upright font pushed over, stretched from x0 to x1; every letter is cut into pieces without holes"""
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    font = open_font(file, weight)
    glyphs, names = font.getGlyphSet(), font.getBestCmap()
    shapes, at = [], 0
    for letter in text:
        pen = DecomposingRecordingPen(glyphs)
        glyphs[names[ord(letter)]].draw(pen)
        shape = Polygon()
        for ring in flat_rings(pen.value):
            shape = shape.symmetric_difference(Polygon(ring).buffer(0))
        shapes.append((shape, at))
        at += glyphs[names[ord(letter)]].width
    cap = font['OS/2'].sCapHeight
    place = lambda px, py, start: (px + start + py * lean, py)
    lows = [place(px, py, start)[0] for shape, start in shapes for part in parts_of(shape) for px, py in part.exterior.coords]
    low, wide = min(lows), max(lows) - min(lows)
    found = []
    for shape, start in shapes:
        for piece in without_holes(shape):
            points = [place(px, py, start) for px, py in list(piece.exterior.coords)[:-1]]
            found.append(['p', colour, [round(value, 4) for px, py in points for value in (x0 + (px - low) / wide * (x1 - x0), y + py / cap * tall)]])
    return found


def flat_rings(commands):
    """Closed rings of points from the outline of a letter"""
    rings, ring = [], []
    for kind, points in commands:
        if kind == 'moveTo':
            ring = [points[0]]
        elif kind == 'lineTo':
            ring.append(points[0])
        elif kind == 'qCurveTo':
            middles = [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in zip(points[:-1], points[1:-1])] + [points[-1]]
            for control, end in zip(points, middles):
                start = ring[-1]
                ring += [tuple((1 - s) ** 2 * start[i] + 2 * s * (1 - s) * control[i] + s * s * end[i] for i in (0, 1)) for s in (0.25, 0.5, 0.75, 1)]
        elif kind == 'curveTo':
            start, (a, b, end) = ring[-1], points
            ring += [tuple((1 - s) ** 3 * start[i] + 3 * s * (1 - s) ** 2 * a[i] + 3 * s * s * (1 - s) * b[i] + s ** 3 * end[i] for i in (0, 1)) for s in (0.2, 0.4, 0.6, 0.8, 1)]
        elif len(ring) > 2:
            rings.append(ring)
    return rings


def parts_of(shape):
    return [part for part in getattr(shape, 'geoms', [shape]) if part.geom_type == 'Polygon' and part.area > 1]


def without_holes(shape):
    found = []
    for part in parts_of(shape):
        if not part.interiors:
            found.append(part)
            continue
        middle = Polygon(part.interiors[0]).centroid.x
        x0, y0, x1, y1 = part.bounds
        for half in (box(x0 - 1, y0 - 1, middle, y1 + 1), box(middle, y0 - 1, x1 + 1, y1 + 1)):
            found += without_holes(part.intersection(half))
    return found


def tilted(art, degrees, size):
    """Shapes without words turned in the plane of the board, left end down"""
    c, s = math.cos(math.radians(degrees)), math.sin(math.radians(degrees))
    found = []
    for part in art:
        x0, y0, x1, y1 = part[1:5] if part[0] == 'r' else (0, 0, 0, 0)
        colour, flat = (part[5], [x0, y0, x1, y0, x1, y1, x0, y1]) if part[0] == 'r' else part[1:3]
        points = [((x - 0.5) * size[0], (y - 0.5) * size[1]) for x, y in zip(flat[::2], flat[1::2])]
        found.append(['p', colour, [round(value, 4) for x, y in points for value in ((x * c - y * s) / size[0] + 0.5, (x * s + y * c) / size[1] + 0.5)]])
    return found


def star(x, y, radius, colour, size):
    points = [(x + math.sin(math.pi * k / 5) * radius * (1 if k % 2 == 0 else 0.4) / size[0], y + math.cos(math.pi * k / 5) * radius * (1 if k % 2 == 0 else 0.4) / size[1]) for k in range(10)]
    return ['p', colour, [round(value, 4) for point in points for value in point]]


def cross(x, y, reach, colour, size):
    """Cross of a pharmacy"""
    return [['r', x - reach / size[0], y - reach * 0.34 / size[1], x + reach / size[0], y + reach * 0.34 / size[1], colour], ['r', x - reach * 0.34 / size[0], y - reach / size[1], x + reach * 0.34 / size[0], y + reach / size[1], colour]]


def brand(name, size):
    """Board of a shop as such boards usually look; colours and letters after the chain, drawing simplified"""
    return brands[name](size)


def wildberries(size):
    return [*blend(['#a62bb4', '#8a22a8', '#5c1a86']), line('WILDBERRIES', 0.5, 0.33, 0.36, '#f4eef6', 'mont', 0.84)]


def ozon(size):
    return [['r', 0, 0, 1, 1, '#1a5fe0'], ['r', 0, 0, 1, 0.07, '#d8235c'], line('OZON', 0.34, 0.28, 0.5, '#f3f6fb', 'mont', 0.4), line('пункт выдачи', 0.6, 0.38, 0.22, '#f3f6fb', 'sans', 0.34, 'l'), line('заказов', 0.6, 0.16, 0.22, '#f3f6fb', 'sans', 0.34, 'l')]


brands = {
    'magnit': lambda size: [['r', 0, 0, 1, 1, '#c81e25'], line('МАГНИТ', 0.5, 0.26, 0.48, '#f6f2ef', 'mont', 0.86)],
    'wildberries': wildberries,
    'ozon': ozon,
    'shtof': lambda size: [*ground('#3c1d22', '#a98a4e', size, 0.025), line('ШтофМаркет', 0.5, 0.42, 0.34, '#dcc07e', 'serif', 0.86), line('ВИНО · КРЕПКОЕ · ПИВО', 0.5, 0.16, 0.13, '#dcc07e', 'sans', 0.7)],
    'pharmacy': lambda size: [*ground('#eef0ea', '#2b8a4f', size, 0.03), *cross(size[1] * 0.5 / size[0], 0.5, size[1] * 0.28, '#2b8a4f', size), line('АПТЕКА', 0.58, 0.29, 0.42, '#2b8a4f', 'mont', 0.68)],
    'invitro': lambda size: [*ground('#eef1f0'), ['c', size[1] * 0.5 / size[0], 0.5, 0.26, '#1a9aa6'], ['c', size[1] * 0.5 / size[0], 0.5, 0.14, '#eef1f0'], line('ИНВИТРО', 0.58, 0.31, 0.38, '#17808c', 'sans', 0.7)],
    'hairdresser': lambda size: [*ground('#efe7e4', '#8c4058', size, 0.025), line('Парикмахерская', 0.5, 0.33, 0.42, '#8c4058', 'script', 0.88)],
    'army': lambda size: [*ground('#3f5138'), star(size[1] * 0.55 / size[0], 0.5, size[1] * 0.33, '#b6352d', size), line('ВОЕНТОРГ', 0.56, 0.27, 0.46, '#e3dcc0', 'heavy', 0.74)],
    'food': lambda size: [*ground('#eee9dc', '#a8322b', size, 0.03), line('ПРОДУКТЫ', 0.5, 0.28, 0.44, '#a8322b', 'mont', 0.86)],
    'bar': lambda size: [*ground('#40261f', '#c9a35e', size, 0.02), line('Бар', 0.5, 0.26, 0.52, '#d9b674', 'script', 0.8)],
    'hotel': lambda size: [*ground('#552527'), *spaced('ГОСТИНИЦА', 0.1, 0.9, 0.28, 0.44, '#d9c48f', 'serif')],
    'marshal': lambda size: [line('МАРШАЛ', 0.5, 0.14, 0.72, '#d9c48f', 'serif', 0.9)],
}
