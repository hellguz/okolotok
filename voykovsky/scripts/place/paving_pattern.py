"""paving-pattern.json and paving-cells.png: which paving lies where, which way its rows run and the straight lines between two of them; from data/reference/ground-pattern.json"""
import json, math, re
from itertools import combinations
import numpy as np
import shapely
from PIL import Image
from scipy.ndimage import distance_transform_edt
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union
from place_settings import polygons_of

cell, samples, margin = .5, 8, .08
# further from the middle of a street its rows do not follow it
beside = 12
# a line that no spot reaches: the cell has less than two borders
nowhere = 1000

def paving_pattern(place, ground, osm):
    """Writes both files and the mark ground.pattern in place.json; without fields and layings in the reference nothing changes"""
    given = place.corrections('ground-pattern', {})
    if 'layings' not in given: return
    kinds, parts = [], []
    def lay(laying, turn, shape):
        """A number for every paving with its own direction, and its shape on top of all before"""
        if laying not in given['layings']: raise ValueError(f'ground-pattern.json has no laying {laying}')
        key = (laying, round(turn % 180, 1))
        if key not in kinds: kinds.append(key)
        if not shape.is_empty: parts.append((kinds.index(key), shape))
    tones = {made: shape.simplify(.04).buffer(0) for made, shape in ground.tones.items() if not shape.is_empty}
    paved = ground.paved.simplify(.04).buffer(.3, join_style='mitre')
    for made, shape in tones.items(): lay(given['usual'][made], place.settings['ground']['streetTurn'] + 90, shape.buffer(.3, join_style='mitre'))
    # where two streets meet the one named first runs through
    for street in reversed(given.get('streets', [])):
        for piece, heading in along(street, osm):
            for made, shape in tones.items(): lay(street.get('layings', given['usual'])[made], turned(street['turn'], heading), shape.intersection(piece))
    areas = {i: g for i, g, _ in osm.areas}
    for field in given.get('fields', []):
        shape = areas[field['area']] if 'area' in field else Polygon(field['points']).buffer(0)
        if 'surfaces' in field: shape = shape.intersection(unary_union([tones[m] for m in field['surfaces'] if m in tones]))
        lay(field['laying'], field['turn'], shape)
    for band in [*given.get('gutters', []), *given.get('bands', [])]:
        line = LineString(band['points']).simplify(.08)
        for piece, heading in quads(list(line.coords), band['width'] / 2): lay(band['laying'], turned(band.get('turn', 'along'), heading), piece)
    write(place, given['layings'], kinds, regions(parts, paved))

def turned(turn, heading): return heading + 90 if turn == 'across' else heading if turn == 'along' else turn

def along(street, osm):
    """The ground beside each straight piece of a street, with its heading"""
    for _, points, tags in osm.ways:
        if tags.get('name') != street['name'] or 'highway' not in tags or tags.get('area') == 'yes' or len(points) < 2: continue
        yield from quads(list(LineString(points).simplify(.6).coords), beside)

def quads(points, half):
    """Strips along a line that meet in mitres, with the heading of each"""
    ways = [np.subtract(b, a) / math.dist(a, b) for a, b in zip(points, points[1:])]
    for i, way in enumerate(ways):
        sides = []
        for spot, other in ((points[i], ways[max(i - 1, 0)]), (points[i + 1], ways[min(i + 1, len(ways) - 1)])):
            middle = way + other; middle = middle / (np.hypot(*middle) or 1); across = np.array([-middle[1], middle[0]])
            sides.append((spot, across * half / max(float(np.dot(middle, way)), .5)))
        (a, m), (b, n) = sides
        yield Polygon([a - m, b - n, b + n, a + m]).buffer(0), math.degrees(math.atan2(way[0], -way[1]))

def regions(parts, paved):
    """What is left to see of every shape under those above it, joined by kind"""
    above, seen = Polygon(), {}
    for kind, shape in reversed(parts):
        left = shape.intersection(paved).difference(above)
        above = unary_union([above, shape])
        if left.area > .01: seen.setdefault(kind, []).append(left)
    return {kind: unary_union([p for s in shapes for p in polygons_of(s, .01)]) for kind, shapes in seen.items()}

def write(place, layings, kinds, seen):
    columns, rows = round(2 * place.half_x / cell), round(2 * place.half_z / cell)
    ids = sorted(seen); index = {kind: n for n, kind in enumerate(ids)}
    spots = lambda count, start, step: start + step * (np.arange(count) + .5)
    middle_x, middle_z = np.meshgrid(spots(columns, -place.half_x, cell), spots(rows, -place.half_z, cell))
    labels = label(seen, index, middle_x.ravel(), middle_z.ravel()).reshape(rows, columns)
    # the paving in the picture may reach a little further than its shape
    nearest = distance_transform_edt(labels < 0, return_distances=False, return_indices=True)
    plain = labels[tuple(nearest)]
    borders = lines_by_cell(place, seen, columns, rows)
    step = (cell + 2 * margin) / samples; offsets = spots(samples, -cell / 2 - margin, step)
    records, numbers = [], {}
    def number(record):
        if record not in numbers: numbers[record] = len(records); records.append(record)
        return numbers[record]
    cells = np.array([number((0, nowhere, 0, nowhere, n, n, n, n)) for n in range(len(ids))])[plain]
    keys = sorted(borders); at_x = np.array([middle_x[0, c] for r, c in keys]); at_z = np.array([middle_z[r, 0] for r, c in keys])
    dx, dz = (g.ravel() for g in np.meshgrid(offsets, offsets))
    xs, zs = at_x[:, None] + dx, at_z[:, None] + dz
    found = label(seen, index, xs.ravel(), zs.ravel()).reshape(xs.shape); wrong = 0
    for n, (r, c) in enumerate(keys):
        known = found[n] >= 0
        if not known.any(): continue
        if len(set(found[n][known])) == 1: cells[r, c] = number(plain_record(int(found[n][known][0]))); continue
        record, missed = split(found[n][known], xs[n][known], zs[n][known], borders[r, c]); wrong += missed
        cells[r, c] = number(record)
    if len(records) > 65535: raise ValueError(f'{len(records)} kinds of cells, there is room for 65535')
    Image.fromarray(np.stack([cells % 256, cells // 256, np.zeros_like(cells)], -1).astype('uint8')).save(place.out / 'paving-cells.png', optimize=True)
    listed = [dict({k: v for k, v in layings[name].items() if k not in ('source', 'sure')}, turn=turn) for name, turn in (kinds[i] for i in ids)]
    (place.out / 'paving-pattern.json').write_text(json.dumps(dict(cell=cell, columns=columns, rows=rows, layings=listed, records=[v for r in records for v in r]), separators=(',', ':')), 'utf8')
    mark(place)
    print('paving pattern:', len(ids), 'layings,', len(records), 'kinds of cells,', len(keys), 'cells with a border,', f'{wrong / max(len(keys), 1) / samples ** 2:.2%} of them beside its line')

def plain_record(n): return (0, nowhere, 0, nowhere, n, n, n, n)

def label(seen, index, xs, zs):
    found = np.full(len(xs), -1)
    for kind, shape in seen.items():
        shapely.prepare(shape); west, north, east, south = shape.bounds
        near = np.flatnonzero((xs >= west) & (xs <= east) & (zs >= north) & (zs <= south))
        found[near[shapely.contains_xy(shape, xs[near], zs[near])]] = index[kind]
    return found

def lines_by_cell(place, seen, columns, rows):
    """For every cell the straight lines that run through it, as angle of the normal and distance from the middle of the place"""
    found = {}
    for shape in seen.values():
        for polygon in polygons_of(shape):
            for ring in (polygon.exterior, *polygon.interiors):
                for a, b in zip(ring.coords, ring.coords[1:]):
                    length = math.dist(a, b)
                    if length < .02: continue
                    angle = round(math.atan2(b[0] - a[0], a[1] - b[1]) % math.pi, 4)
                    line = (angle, round(math.cos(angle) * (a[0] + b[0]) / 2 + math.sin(angle) * (a[1] + b[1]) / 2, 3))
                    steps = np.linspace(0, 1, max(int(length / .1), 1) + 1)
                    x, z = a[0] + (b[0] - a[0]) * steps + place.half_x, a[1] + (b[1] - a[1]) * steps + place.half_z
                    touched = {(int(r), int(c)) for i in (-margin, margin) for j in (-margin, margin) for r, c in zip((z + i) // cell, (x + j) // cell)}
                    for r, c in touched:
                        if 0 <= r < rows and 0 <= c < columns: found.setdefault((r, c), {}).setdefault(line, 0); found[r, c][line] += min(length, cell)
    return {k: sorted(v, key=v.get, reverse=True)[:7] for k, v in found.items()}

def split(labels, xs, zs, lines):
    """The one or two lines that part the pavings of a cell best, and the number of samples on the wrong side"""
    sides = [np.cos(a) * xs + np.sin(a) * zs > o for a, o in lines]; best = None
    for pair in [*((i,) for i in range(len(lines))), *combinations(range(len(lines)), 2)]:
        corner = sum(sides[i].astype(int) << n for n, i in enumerate(pair)); ids, missed = [], 0
        for k in range(2 ** len(pair)):
            inside = labels[corner == k]
            if not len(inside): ids.append(None); continue
            values, counts = np.unique(inside, return_counts=True); ids.append(int(values[counts.argmax()])); missed += len(inside) - counts.max()
        # a second line has to be worth it
        score = missed + 1.5 * (len(pair) - 1)
        if best is None or score < best[0]: best = (score, pair, ids, int(missed))
    _, pair, ids, missed = best
    usual = next(i for i in ids if i is not None)
    # a corner without samples is taken for the one across the first line, else across the second
    whole = [i if i is not None else next((ids[k ^ s] for s in (2, 1) if k ^ s < len(ids) and ids[k ^ s] is not None), usual) for k, i in enumerate(ids)]
    if len(pair) == 1: return (*lines[pair[0]], 0, nowhere, *whole, *whole), missed
    return (*lines[pair[0]], *lines[pair[1]], *whole), missed

def mark(place):
    """Changes only ground.pattern in place.json, which tells the app to load the two files"""
    if place.settings.get('ground', {}).get('pattern'): return
    path = place.folder / 'place.json'
    text, count = re.subn(r'"ground"\s*:\s*\{', '"ground": { "pattern": true,', path.read_text('utf8'), count=1)
    if count == 0: raise ValueError('place.json has no "ground" to take the mark of paving-pattern.json')
    path.write_text(text, 'utf8')
