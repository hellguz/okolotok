"""Railway of a place from OSM: tracks, points, ballast, platforms, footbridge, overhead line, signals and standing trains.

    from railway import bake_railway, level_ground, merge_railway
    heights, level = level_ground(heights, elements=osm['elements'], place=place, step=step)
    halls = json.loads(Path('data/reference/station-hall.json').read_text('utf8'))    # optional: stations by OSM id
    result = bake_railway(elements=osm['elements'], place=place, level=level, halls=halls)      # pure: reads nothing, writes nothing
    merge_railway(area=area, signs=signs, result=result)              # adds it to area.json and signs.json in memory

What OSM does not say (heights of platforms, trains, signals, masts) comes from place.json -> "railway" or from the defaults below. Metres, x east, z south.
"""
import math
from collections import defaultdict

import numpy as np
from shapely import constrained_delaunay_triangles
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import substring, unary_union

metres_per_degree = 111320
defaults = {
    # above the ground: top of the ballast and of the rails
    'bed': 0.15, 'railTop': 0.38,
    # how far from the middle tracks are drawn at all, and how far beyond the edge of the place sleepers and wires go
    'reach': 1000, 'margin': 110, 'wireMargin': 330,
    # over how many metres the levelled ground meets the terrain
    'levelRun': 40,
    'mastSpacing': 58, 'contactHeight': 5.85, 'systemHeight': 1.8,
    # above the rails
    'platformHeight': 1.1, 'name': '', 'nameEvery': 62,
    # false when the general bake already brings the fences of the map
    'fences': True,
    # roofs over high platforms: {at: [x, z] of their middle, length}; without them three pieces at usual places
    'canopies': None,
    'extraPlatforms': [], 'trains': [], 'woodenSleepers': ['siding', 'spur', 'yard'],
}
# middle of the track to the edge of a high platform; to the edge of a low one
platform_gap = {'high': 1.92, 'low': 1.745}
half_bed = 1.75
slope = 0.6
step_rise = 0.15


def bake_railway(elements, place, level=0, halls=None):
    """level: height of the ground at the station in the terrain of the place, which has to be flat under the tracks. halls: designs by OSM id of the building; those whose building is not in elements are left out"""
    settings = {**defaults, **place.get('railway', {})}
    centre, half = place['centre'], place['half']
    project = projection(centre)
    lines = join_tracks(elements, project, settings['reach'])
    switches = place_switches(lines)
    near = box(-half['x'] - settings['margin'], -half['z'] - settings['margin'], half['x'] + settings['margin'], half['z'] + settings['margin'])
    platforms = [*mapped_platforms(elements, project, lines, settings, half), *extra_platforms(lines, settings)]
    bridge = footbridge(elements, project, lines, platforms, half, settings)
    houses = unary_union([Polygon(ring).buffer(0) for ring in rings_of(elements, project, lambda tags: 'building' in tags)])
    portals, wires = overhead_line(lines, platforms, bridge, houses, half, settings)
    signals, cabinets = signals_of(lines, platforms, bridge, settings, portals, half)
    trains = [place_train(train, lines, settings) for train in settings['trains']]
    bed = ballast(lines, near)
    raise_decks(platforms, bridge, level)
    mapped = {str(e['id']) for e in elements if e['type'] == 'way'}
    halls = {key: hall for key, hall in (halls or {}).items() if key in mapped}
    railway = {
        'bed': settings['bed'], 'railTop': settings['railTop'], 'contactHeight': settings['contactHeight'], 'systemHeight': settings['systemHeight'],
        'ballast': bed,
        'tracks': [{'points': rounded(line['points']), 'sleepers': 'wood' if line['service'] in settings['woodenSleepers'] else 'concrete', 'isMain': line['usage'] == 'main', 'sleeperSpans': sleeper_spans(line, near), 'detail': span_in(line, box(-half['x'] - 30, -half['z'] - 30, half['x'] + 30, half['z'] + 30))} for line in lines],
        'switches': [strip_keys(switch, near) for switch in switches if near.contains(Point(switch['at']))],
        'platforms': [{key: value for key, value in platform.items() if key != 'shape'} for platform in platforms],
        'footbridges': bridge['drawn'], 'portals': portals, 'wires': wires, 'signals': signals, 'cabinets': cabinets, 'trains': trains,
        'halls': [{'at': hall['at'], 'angle': hall_angle(hall), 'base': round(level + hall.get('lift', 0), 2), 'colours': hall['colours'], 'blocks': hall['blocks']} for hall in halls.values()],
    }
    street = {'decks': [*platform_decks(platforms), *bridge['decks']], 'barriers': [*platform_barriers(platforms), *bridge['barriers'], *(line_fences(elements, project, lines, half) if settings['fences'] else [])], 'ledges': [ledge for platform in platforms for ledge in platform_ledges(platform)], 'solids': [car_outline(car) for train in trains for car in train['cars']], 'objects': [item for platform in platforms for item in platform_objects(platform)]}
    for platform in railway['platforms']: [platform.pop(key) for key in ('middle', 'level')]
    return {'railway': railway, 'street': street, 'lamps': [lamp for platform in platforms for lamp in platform_lamps(platform)], 'benches': [bench for platform in platforms for bench in platform_benches(platform)], 'boards': [board for platform in platforms for board in name_boards(platform, settings, half)] + [hall_letters(key, hall, letters, i) for key, hall in halls.items() for i, letters in enumerate(hall.get('letters', []))], 'walls': [wall_sign(sign) for sign in settings.get('wallSigns', [])], 'replaced': list(halls)}


def raise_decks(platforms, bridge, level):
    # sections are shared between the platforms, the decks and the drawn bridge, so each is lifted once
    sections = {id(section): section for owner in [*platforms, *bridge['decks']] for section in owner['sections']}
    for section in sections.values(): section[4] += level
    for platform in platforms: platform['level'] = level
    for drawn in bridge['drawn']:
        for column in drawn['columns']: column[3] += level


def merge_railway(area, signs, result):
    """Adds the result to the finished area.json and signs.json; running it twice on the same files would add everything twice"""
    area['railway'] = result['railway']
    for key, items in result['street'].items(): area['street'][key] = [*area['street'].get(key, []), *items]
    for key in ('lamps', 'benches'): area[key] = [*area.get(key, []), *result[key]]
    signs['boards'] = [*signs.get('boards', []), *result['boards']]
    signs['walls'] = [*signs.get('walls', []), *result['walls']]
    # the engine draws the detailed hall instead of these buildings but still walks around their outlines
    area['street']['replaced'] = [*area['street'].get('replaced', []), *(i for i, building in enumerate(area['buildings']) if str(building.get('id')) in result['replaced'])]


def level_ground(heights, elements, place, step):
    """(heights, level): makes the ground flat under and beside the tracks, as earthworks do, and lets it run out into the terrain around. heights[row, column] starts in the north-west corner; call it before anything takes its height from the ground"""
    settings = {**defaults, **place.get('railway', {})}
    half = place['half']
    lines = join_tracks(elements, projection(place['centre']), settings['reach'])
    world = box(-half['x'], -half['z'], half['x'], half['z'])
    tracks, main = [unary_union([LineString(line['points']).intersection(world) for line in chosen]) for chosen in (lines, [line for line in lines if line['usage'] == 'main'])]
    if tracks.is_empty: return heights, 0
    # the station stands on the same level as its tracks
    stations = [Polygon(ring).buffer(0) for ring in rings_of(elements, projection(place['centre']), lambda tags: tags.get('building') == 'train_station')]
    inside = unary_union([tracks, *stations])
    rows, columns = heights.shape
    away, from_main = [np.array([[shape.distance(Point(column * step - half['x'], row * step - half['z'])) for column in range(columns)] for row in range(rows)]) for shape in (inside, tracks if main.is_empty else main)]
    level = round(float(heights[from_main < step].mean()), 2)
    # a cell of the grid is flat only if all its corners are
    share = np.clip((away - half_bed - 1.5 * step) / settings['levelRun'], 0, 1)
    share = share * share * (3 - 2 * share)
    return level + (heights - level) * share, level


def projection(centre):
    lat, lon = centre['latitude'], centre['longitude']
    across = metres_per_degree * math.cos(math.radians(lat))
    return lambda spot: ((spot['lon'] - lon) * across, -(spot['lat'] - lat) * metres_per_degree)


def rings_of(elements, project, wanted):
    return [[project(spot) for spot in e['geometry']] for e in elements if e['type'] == 'way' and e.get('geometry') and wanted(e.get('tags', {})) and e['nodes'][0] == e['nodes'][-1] and len(e['nodes']) > 3]


def rounded(points, digits=2):
    return [[round(float(value), digits) for value in point] for point in points]


# ---------------------------------------------------------------- tracks

def join_tracks(elements, project, reach):
    """OSM ways joined to long lines: at each shared end the straightest pair runs on, whatever else ends there is a branch with points"""
    ways = [{'nodes': list(e['nodes']), 'points': [project(spot) for spot in e['geometry']], 'tags': e.get('tags', {})} for e in elements if e['type'] == 'way' and e.get('tags', {}).get('railway') == 'rail' and e.get('geometry')]
    ways = [way for way in ways if any(math.hypot(*point) < reach for point in way['points'])]
    ends = defaultdict(list)
    for i, way in enumerate(ways):
        ends[way['nodes'][0]].append((i, 0))
        ends[way['nodes'][-1]].append((i, -1))
    inner = {node for way in ways for node in way['nodes'][1:-1]}
    pairs = {}
    for node, here in ends.items():
        options = []
        for a in range(len(here)):
            for b in range(a + 1, len(here)):
                if here[a][0] == here[b][0]: continue
                first, second = [ways[here[k][0]] for k in (a, b)]
                turn = math.degrees(math.acos(max(-1, min(1, -float(np.dot(leaving(first, here[a][1]), leaving(second, here[b][1])))))))
                is_same = name_of(first) == name_of(second) and name_of(first)
                if turn < 12: options.append((turn - (20 if is_same else 0), a, b))
        used = set()
        if node in inner: continue
        for _, a, b in sorted(options)[:1]:
            if a in used or b in used: continue
            pairs[here[a]], pairs[here[b]] = here[b], here[a]
            used |= {a, b}
    lines, seen = [], set()
    for i in range(len(ways)):
        if i in seen: continue
        start, walked = (i, 0), {i}
        while start in pairs and pairs[start][0] not in walked:
            other = pairs[start]
            walked.add(other[0])
            start = (other[0], -1 if other[1] == 0 else 0)
        chain, at = [], start
        while True:
            chain.append(at)
            seen.add(at[0])
            far = (at[0], -1 if at[1] == 0 else 0)
            if far not in pairs or pairs[far][0] in seen: break
            at = pairs[far]
        lines.append(chain_line(ways, chain))
    lines = [clip_line(line, reach) for line in lines]
    lines = sorted([line for line in lines if len(line['points']) > 1], key=lambda line: (line['usage'] != 'main', bool(line['service']), -LineString(line['points']).length))
    for line in lines: line['points'] = smooth(line['points'])
    return hold_branches(lines)


def name_of(way):
    return way['tags'].get('railway:track_ref') or way['tags'].get('name')


def leaving(way, end):
    a, b = (way['points'][0], way['points'][1]) if end == 0 else (way['points'][-1], way['points'][-2])
    return np.subtract(b, a) / max(math.dist(a, b), 1e-6)


def chain_line(ways, chain):
    points, nodes, tags = [], [], defaultdict(float)
    values = {}
    for i, end in chain:
        way = ways[i]
        own, ids = (way['points'], way['nodes']) if end == 0 else (way['points'][::-1], way['nodes'][::-1])
        points += own[1:] if points else own
        nodes += ids[1:] if nodes else ids
        length = LineString(own).length
        for key in ('usage', 'service', 'electrified', 'name', 'railway:track_ref'): tags[key, way['tags'].get(key, '')] += length
    for key in ('usage', 'service', 'electrified', 'name', 'railway:track_ref'):
        values[key] = max((length, value) for (k, value), length in tags.items() if k == key)[1]
    return {'points': points, 'nodes': nodes, 'usage': values['usage'], 'service': values['service'], 'isWired': values['electrified'] not in ('', 'no'), 'ref': values['railway:track_ref'] or values['name'], 'ends': [nodes[0], nodes[-1]]}


def clip_line(line, reach):
    """Keeps the longest piece in reach, cut between two points"""
    inside = LineString(line['points']).intersection(box(-reach, -reach, reach, reach))
    pieces = [piece for piece in getattr(inside, 'geoms', [inside]) if piece.geom_type == 'LineString' and piece.length > 1]
    if not pieces: return {**line, 'points': []}
    piece = max(pieces, key=lambda part: part.length)
    points = list(piece.coords)
    known = [node if math.dist(points[k], line['points'][j]) < 0.01 else None for k, j, node in ((0, 0, line['nodes'][0]), (-1, -1, line['nodes'][-1]))]
    return {**line, 'points': points, 'ends': known}


def smooth(points):
    """Even points every 4 m with the corners of the map rounded; ends stay where they are"""
    line = LineString(points)
    count = max(int(line.length / 4), 2)
    even = np.array([line.interpolate(k / count, normalized=True).coords[0] for k in range(count + 1)])
    reach = min(6, count // 2)
    if reach < 1: return even.tolist()
    # mirrored through the ends, so that these keep their place and direction
    long = np.concatenate([2 * even[0] - even[reach:0:-1], even, 2 * even[-1] - even[-2:-reach - 2:-1]])
    weights = np.exp(-0.5 * (np.arange(-reach, reach + 1) / (reach / 2)) ** 2)
    weights /= weights.sum()
    return np.stack([np.convolve(long[:, axis], weights, 'valid') for axis in (0, 1)], 1).tolist()


def hold_branches(lines):
    """Rounding moves a line a little, so the ends of branches are put back onto the line they leave"""
    for i, line in enumerate(lines):
        line['parents'] = [None, None]
        for k, node in enumerate(line['ends']):
            if node is None: continue
            others = [j for j, other in enumerate(lines) if j != i and node in other['nodes']]
            # of two lines that both end at a place only one is the branch
            others = [j for j in others if node not in lines[j]['ends'] or j < i]
            if not others: continue
            index = 0 if k == 0 else -1
            parent = min(others, key=lambda j: LineString(lines[j]['points']).distance(Point(line['points'][index])))
            track = LineString(lines[parent]['points'])
            end = Point(line['points'][index])
            if track.distance(end) > 4: continue
            line['parents'][k] = parent
            shift = np.subtract(track.interpolate(track.project(end)).coords[0], line['points'][index])
            points = np.array(line['points'])
            share = np.clip(1 - np.arange(len(points)) * 4 / 28, 0, 1)
            line['points'] = (points + np.outer(share if k == 0 else share[::-1], shift)).tolist()
    return lines


# ---------------------------------------------------------------- points

def place_switches(lines):
    """Where a branch leaves its parent: the blades start once both rails are a head apart; long timbers carry both tracks up to 2.4 m"""
    switches = []
    for line in lines: line['gaps'] = []
    for i, line in enumerate(lines):
        trims = [0, 0]
        whole = LineString(line['points'])
        for k, parent in enumerate(line['parents']):
            if parent is None: continue
            track = LineString(lines[parent]['points'])
            at = (lambda s: s) if k == 0 else (lambda s: whole.length - s)
            apart = [(s, track.distance(whole.interpolate(at(s)))) for s in np.arange(0, min(whole.length, 90), 0.5)]
            toe = next((s for s, d in apart if d > 0.075), None)
            end = next((s for s, d in apart if d > 2.4), None)
            frog = next((s for s, d in apart if d > 1.52), None)
            if toe is None or end is None or frog is None: continue
            trims[k] = toe
            along = sorted([track.project(whole.interpolate(at(toe))), track.project(whole.interpolate(at(end)))])
            lines[parent]['gaps'].append([along[0] - 1.2, along[1]])
            line['gaps'].append(sorted([at(0), at(end)]))
            bearers = []
            for s in np.arange(along[0] - 1.2, along[1], 0.55):
                here = track.interpolate(s)
                there = whole.interpolate(whole.project(here))
                apart_here = min(here.distance(there), 2.4) if along[0] < s else 0
                direction = tangent(track, s)
                middle = ((here.x + there.x) / 2, (here.y + there.y) / 2) if apart_here else (here.x, here.y)
                bearers.append([round(middle[0], 2), round(middle[1], 2), round(math.atan2(-direction[1], direction[0]), 3), round(1.38 + apart_here / 2, 2)])
            start = track.interpolate(track.project(whole.interpolate(at(toe))))
            crossing = whole.interpolate(at(frog))
            there = track.interpolate(track.project(crossing))
            side = np.subtract((crossing.x, crossing.y), (there.x, there.y))
            nose = np.array((there.x, there.y)) + side / np.linalg.norm(side) * 0.76
            away = tangent(whole, at(toe)) * (1 if k == 0 else -1)
            hand = np.sign(np.cross([*away, 0], [*side, 0])[2])
            switches.append({'at': rounded([(start.x, start.y)])[0], 'angle': round(math.atan2(-away[1], away[0]), 3), 'hand': int(hand), 'frog': rounded([nose])[0], 'bearers': bearers, 'isWood': line['service'] != '' })
        line['trims'] = trims
    for line in lines:
        whole = LineString(line['points'])
        start, end = line['trims']
        line['points'] = resampled(substring(whole, start, whole.length - end))
        line['gaps'] = [[a - start, b - start] for a, b in line['gaps']]
    taken = []
    for switch in switches:
        kept = [bearer for bearer in switch['bearers'] if not any(math.dist(bearer[:2], other[:2]) < 0.4 for other in taken)]
        taken += kept
        switch['bearers'] = kept
    return switches


def resampled(line):
    count = max(int(line.length / 4), 1)
    return [line.interpolate(k / count, normalized=True).coords[0] for k in range(count + 1)]


def tangent(line, s):
    a, b = line.interpolate(max(s - 1, 0)), line.interpolate(min(s + 1, line.length))
    direction = np.array([b.x - a.x, b.y - a.y])
    return direction / max(np.linalg.norm(direction), 1e-9)


def strip_keys(switch, near):
    return {**switch, 'bearers': [bearer for bearer in switch['bearers'] if near.contains(Point(bearer[:2]))]}


def span_in(line, shape):
    """From and to along the line where it runs through the shape"""
    whole = LineString(line['points'])
    inside = whole.intersection(shape)
    if inside.is_empty: return [0, 0]
    ends = [whole.project(Point(point)) for part in getattr(inside, 'geoms', [inside]) for point in (part.coords[0], part.coords[-1])]
    return [round(min(ends), 1), round(max(ends), 1)]


def sleeper_spans(line, near):
    """Where usual sleepers lie: everywhere near the place but not under points"""
    start, end = span_in(line, near)
    spans, at = [], start
    for a, b in sorted(line['gaps']):
        if a > at: spans.append([at, min(a, end)])
        at = max(at, b)
    spans.append([at, end])
    return [[round(a, 1), round(b, 1)] for a, b in spans if b - a > 0.5]


def ballast(lines, near):
    """One bed under all tracks as triangles: corners as x, z and the share of the full height, which is 0 at the foot of the slope"""
    tracks = [LineString(line['points']) for line in lines]
    top = unary_union([track.buffer(half_bed, cap_style='flat') for track in tracks])
    # neighbours in a yard lie in one bed
    top = top.buffer(1.7, join_style='mitre').buffer(-1.7, join_style='mitre').simplify(0.06)
    whole = top.buffer(slope, join_style='mitre')
    corners, index, triangles = [], {}, []
    tiles = [(near, 9), (box(-1100, -1100, 1100, 1100).difference(near), 60)]
    for shape, size in tiles:
        flat, side = top.intersection(shape), whole.difference(top).intersection(shape)
        for part, is_top in ((flat, True), (side, False)):
            for tile in cut_to_tiles(part, size):
                for triangle in constrained_delaunay_triangles(tile).geoms:
                    spots = list(triangle.exterior.coords)[:3]
                    if triangle.area < 0.002: continue
                    # counter-clockwise seen from above, where z points down the page
                    (ax, az), (bx, bz), (cx, cz) = spots
                    if (bx - ax) * (cz - az) - (bz - az) * (cx - ax) > 0: spots.reverse()
                    for x, z in spots:
                        share = 1 if is_top else round(max(0, 1 - top.distance(Point(x, z)) / slope), 2)
                        key = (round(x, 2), round(z, 2), share)
                        if key not in index:
                            index[key] = len(corners) // 3
                            corners.extend(key)
                        triangles.append(index[key])
    return {'corners': corners, 'triangles': triangles}


def cut_to_tiles(shape, size):
    if shape.is_empty: return []
    west, north, east, south = shape.bounds
    found = []
    for x in np.arange(math.floor(west / size) * size, east, size):
        column = shape.intersection(box(x, north - 1, x + size, south + 1))
        if column.is_empty: continue
        _, first, _, last = column.bounds
        for z in np.arange(math.floor(first / size) * size, last, size):
            found += polygons_of(column.intersection(box(x, z, x + size, z + size)))
    return found


def polygons_of(shape):
    if isinstance(shape, Polygon): return [shape] if shape.area > 0.002 else []
    return [part for piece in getattr(shape, 'geoms', []) for part in polygons_of(piece)]


# ---------------------------------------------------------------- platforms

def mapped_platforms(elements, project, lines, settings, half):
    """Railway platforms of the map; their long edges are moved to the clearance of the tracks beside them"""
    found = []
    for ring in rings_of(elements, project, lambda tags: tags.get('railway') == 'platform'):
        shape = Polygon(ring)
        if not shape.intersects(box(-half['x'], -half['z'], half['x'], half['z'])): continue
        corners = list(shape.minimum_rotated_rectangle.exterior.coords)[:4]
        sides = sorted(zip(corners, corners[1:] + corners[:1]), key=lambda side: math.dist(*side))
        ends = [np.mean(side, axis=0) for side in sides[:2]]
        if ends[0][0] > ends[1][0]: ends.reverse()
        length, width = math.dist(*ends), math.dist(*sides[0])
        along = (ends[1] - ends[0]) / length
        right = np.array([-along[1], along[0]])
        sections, faces = [], [False, False]
        for s in np.linspace(0, length, max(int(length / 5), 1) + 1):
            middle = ends[0] + along * s
            reaches = []
            for k, side in enumerate((right, -right)):
                track = nearest_across(lines, middle, side, width / 2 + 6)
                faces[k] |= track is not None
                reaches.append(track - platform_gap['high'] if track is not None else width / 2)
            sections.append([*(middle + right * reaches[0]), *(middle - right * reaches[1])])
        found.append(platform_of({'kind': 'high', 'sections': sections, 'faces': faces, 'above': settings['platformHeight'], 'settings': settings, 'name': settings['name'], 'along': along}))
    return found


def extra_platforms(lines, settings):
    """Platforms of place.json beside one track: {track, from, to, side ('north' or 'south'), width, height, name}, with inner, a line of x and z, instead of from, to and width where the platform reaches up to a building. look says what it is paved with, see PlatformLook in src/world/railway/railway.ts"""
    found = []
    for wanted in settings['extraPlatforms']:
        if 'inner' in wanted:
            found.append(platform_up_to(wanted, lines, settings))
            continue
        line = LineString(track_named(lines, wanted['track'], wanted['from'])['points'])
        a, b = sorted([line.project(Point(wanted['from'])), line.project(Point(wanted['to']))])
        kind = 'high' if wanted['height'] > 0.8 else 'low'
        flip = tangent(line, (a + b) / 2)[0] < 0
        sections = []
        for s in np.linspace(a, b, max(int((b - a) / 5), 1) + 1):
            here, along = np.array(line.interpolate(s).coords[0]), tangent(line, s) * (-1 if flip else 1)
            right = np.array([-along[1], along[0]])
            near, far = here + right * platform_gap[kind], here + right * (platform_gap[kind] + wanted['width'])
            # seen eastwards the right-hand edge is the southern one
            if wanted['side'] == 'north': near, far = here - right * (platform_gap[kind] + wanted['width']), here - right * platform_gap[kind]
            sections.append([*far, *near])
        if flip: sections.reverse()
        faces = [False, True] if wanted['side'] != 'north' else [True, False]
        middle_along = np.subtract(sections[-1][:2], sections[0][:2])
        found.append(platform_of({'kind': kind, 'sections': ordered(sections, middle_along), 'faces': faces, 'above': wanted['height'], 'settings': settings, 'name': wanted.get('name', ''), 'look': wanted.get('look'), 'along': middle_along / np.linalg.norm(middle_along)}))
    return found


def platform_up_to(wanted, lines, settings):
    """Platform between a track and a given line, whose points lie from the west to the east; two of them side by side make a step"""
    line = LineString(track_named(lines, wanted['track'], wanted['inner'][0])['points'])
    kind = 'high' if wanted['height'] > 0.8 else 'low'
    points = [np.array(point, float) for point in wanted['inner']]
    inner = [points[0]]
    for a, b in zip(points, points[1:]):
        count = max(round(math.dist(a, b) / 6), 1)
        inner += [a + (b - a) * (i + 1) / count for i in range(count)]
    sections = []
    for spot in inner:
        middle = np.array(line.interpolate(line.project(Point(spot))).coords[0])
        away = (spot - middle) / math.dist(spot, middle)
        sections.append([*spot, *(middle + away * platform_gap[kind])])
    along = np.subtract(sections[-1][:2], sections[0][:2])
    isRight = wanted['side'] != 'north'
    return platform_of({'kind': kind, 'sections': ordered(sections, along), 'faces': [not isRight, isRight], 'above': wanted['height'], 'settings': settings, 'name': wanted.get('name', ''), 'look': wanted.get('look')})


def ordered(sections, along):
    """The first edge of each section lies on the right-hand side of the walk through them"""
    x0, z0, x1, z1 = sections[0]
    right = (-along[1], along[0])
    if (x0 - x1) * right[0] + (z0 - z1) * right[1] >= 0: return sections
    return [[*section[2:], *section[:2]] for section in sections]


def platform_of(given):
    settings = given['settings']
    height = round(settings['railTop'] + given['above'], 2)
    sections = [[*rounded([section[:2]])[0], *rounded([section[2:]])[0], height] for section in given['sections']]
    middle = [((ax + bx) / 2, (az + bz) / 2) for ax, az, bx, bz, _ in sections]
    shape = Polygon([(s[0], s[1]) for s in sections] + [(s[2], s[3]) for s in sections[::-1]])
    canopies = []
    if given['kind'] == 'high':
        line = LineString(middle)
        for at, length in canopy_places(line, settings):
            spot, along = line.interpolate(at), tangent(line, at)
            canopies.append([round(spot.x, 2), round(spot.y, 2), round(math.atan2(-along[1], along[0]), 3), length])
    return {'kind': given['kind'], 'name': given['name'], **({'look': given['look']} if given.get('look') else {}), 'sections': sections, 'faces': [bool(face) for face in given['faces']], 'canopies': canopies, 'middle': middle, 'shape': shape}


def canopy_places(line, settings, reach=6):
    """Middle along the platform and length of every roof on it"""
    if settings['canopies'] is None: return [(line.length * share, length) for share, length in ((0.36, 24), (0.62, 48), (0.86, 24))]
    known = [(Point(canopy['at']), canopy['length']) for canopy in settings['canopies']]
    return [(line.project(at), length) for at, length in known if line.distance(at) < reach]


def nearest_across(lines, start, side, reach):
    ray = LineString([start, np.add(start, np.multiply(side, reach))])
    hits = []
    for line in lines:
        cut = ray.intersection(LineString(line['points']))
        hits += [Point(start).distance(point) for point in getattr(cut, 'geoms', [cut]) if not cut.is_empty]
    return min(hits) if hits else None


def track_named(lines, ref, at):
    """The line of that number or name in OSM which runs nearest to a place"""
    named = [line for line in lines if line['ref'] == ref]
    if not named: raise ValueError(f'No track {ref!r} in OSM, only {sorted({line["ref"] for line in lines})}')
    return min(named, key=lambda line: LineString(line['points']).distance(Point(at)))


def stairs_of(platform):
    """Flight at the east end of a high platform down to the ground, beside its middle"""
    height = platform['sections'][-1][4]
    line = LineString(platform['middle'])
    along = tangent(line, line.length)
    right = np.array([-along[1], along[0]])
    top = np.array(platform['middle'][-1])
    foot = top + along * (height - platform['level']) / step_rise * 0.31
    return [[*(foot - right * 1.1), *(foot + right * 1.1), platform['level']], [*(top - right * 1.1), *(top + right * 1.1), height]]


def platform_decks(platforms):
    decks = [{'kind': 'platform', 'thickness': round(platform['sections'][0][4] - platform['level'], 2), 'sections': platform['sections']} for platform in platforms]
    return decks + [{'kind': 'stairs', 'thickness': 0.3, 'look': 'steel', 'sections': rounded(stairs_of(platform))} for platform in platforms if platform['kind'] == 'high']


def platform_barriers(platforms):
    found = []
    for platform in platforms:
        if platform['kind'] != 'high': continue
        sections = platform['sections']
        first, last = sections[0], sections[-1]
        bottom, top = stairs_of(platform)
        line = LineString(platform['middle'])
        step = tangent(line, line.length) * 0.12
        inset = lambda section, share: (section[0] + (section[2] - section[0]) * share, section[1] + (section[3] - section[1]) * share)
        start = tangent(line, 0) * 0.12
        found.append([np.add(inset(first, 0.05), start), np.add(inset(first, 0.95), start)])
        found.append([np.subtract(inset(last, 0.05), step), np.subtract(top[2:4], step), np.subtract(bottom[2:4], -step)])
        found.append([np.subtract(inset(last, 0.95), step), np.subtract(top[0:2], step), np.subtract(bottom[0:2], -step)])
        # an open side without a track gets a railing along it
        for k, face in enumerate(platform['faces']):
            if not face: found.append([np.add(section[k * 2:k * 2 + 2], np.subtract(section[(1 - k) * 2:(1 - k) * 2 + 2], section[k * 2:k * 2 + 2]) * 0.03) for section in sections])
    return [{'kind': 'green-bars', 'points': rounded(points), 'onDeck': 1} for points in found]


def platform_ledges(platform):
    """Both long edges of a high platform with the height of its top: walkers step down over them but not in below"""
    if platform['kind'] != 'high': return []
    sections = platform['sections']
    return [rounded([[*section[k:k + 2], section[4]] for section in sections]) for k in (0, 2)]


def platform_lamps(platform):
    if platform['kind'] != 'high': return []
    line = LineString(platform['middle'])
    count = max(round(line.length / 26), 1)
    found = []
    for i in range(count):
        s = (i + 0.5) * line.length / count
        spot, along = line.interpolate(s), tangent(line, s)
        if any(math.dist((spot.x, spot.y), canopy[:2]) < canopy[3] / 2 + 1 for canopy in platform['canopies']): continue
        found.append([round(spot.x, 2), round(spot.y, 2), round(math.atan2(-along[1], along[0]), 3), 'slim', 1])
    return found


def platform_benches(platform):
    """Two back to back under every canopy piece of 24 m"""
    found = []
    for x, z, angle, length in platform['canopies']:
        for k in range(int(length / 24)):
            along = (k + 0.5) * 24 - length / 2
            for side in (1, -1):
                found.append([round(x + math.cos(angle) * along + math.sin(angle) * side * 0.55, 2), round(z - math.sin(angle) * along + math.cos(angle) * side * 0.55, 2), round(angle + (0 if side > 0 else math.pi), 3)])
    return found


def platform_objects(platform):
    return [['bin', round(x + math.cos(angle) * (length / 2 - 1.5), 2), round(z - math.sin(angle) * (length / 2 - 1.5), 2), angle] for x, z, angle, length in platform['canopies']]


def wall_sign(sign):
    """Raised letters on a wall of a building, such as the name of the station; edge counts as in facade-designs.json"""
    return {'id': f"railway-{sign['building']}-{sign['edge']}", 'building': str(sign['building']), 'part': 1, 'edge': sign['edge'], 'at': sign['at'], 'y': sign['y'], 'size': sign['size'],
            'isPhoto': False, 'isPlaced': True, 'make': 'letters', 'stand': 0.05, 'lines': [[[sign['text'], sign.get('colour', '#2c4a63'), 'sans']]], 'glow': sign.get('glow', 0.5), 'look': 'guess', 'window': None, 'hours': None}


def hall_angle(hall):
    (x0, z0), (x1, z1) = hall['at'], hall['towards']
    return round(math.atan2(z0 - z1, x1 - x0), 4)


def hall_letters(key, hall, letters, number):
    """Letters that stand on the eaves; u, v and y count like the blocks of the hall"""
    angle, (x, z) = hall_angle(hall), hall['at']
    right, out = (math.cos(angle), -math.sin(angle)), (math.sin(angle), math.cos(angle))
    spot = [x + right[0] * letters['u'] + out[0] * letters['v'], z + right[1] * letters['u'] + out[1] * letters['v']]
    return {'id': f'station-{key}-{number}', 'x': round(spot[0], 2), 'z': round(spot[1], 2), 'angle': round(angle + (math.pi if letters['faces'] == 'platform' else 0), 4), 'spot': [0, round(hall.get('lift', 0) + letters['y'] + letters['size'][1] / 2, 2), 0], 'size': letters['size'], 'structure': 'roof-letters', 'glow': 0.6,
            'art': [['t', letters['text'], 0.5, 0, 1, letters['colour'], 'sans', 'c', 1]]}


def name_boards(platform, settings, half):
    """Name of the station on posts, seen from both sides; heights count from the ground, so the platform is added"""
    if not platform['name']: return []
    line = LineString(platform['middle'])
    height = platform['sections'][0][4] - platform['level']
    count = max(round(line.length / settings['nameEvery']), 1)
    found = []
    for i in range(count):
        s = (i + 0.22) * line.length / count
        spot, along = line.interpolate(s), tangent(line, s)
        if abs(spot.x) > half['x'] or abs(spot.y) > half['z']: continue
        found.append({'id': f'station-name-{i}', 'x': round(spot.x, 2), 'z': round(spot.y, 2), 'angle': round(math.atan2(-along[1], along[0]), 3), 'spot': [0, round(height + 2.45, 2), 0], 'size': [3.4, 0.62], 'glow': 0.5, 'both': True, 'case': 0.1,
                      'art': [['r', 0, 0, 1, 1, '#eceff0'], ['r', 0, 0, 1, 0.07, '#c5281f'], ['t', platform['name'], 0.5, 0.26, 0.5, '#20262b', 'sans', 'c', 0.9]]})
    return found


# ---------------------------------------------------------------- footbridge

def footbridge(elements, project, lines, platforms, half, settings):
    """Footways on a bridge over the tracks with the flights that touch them. Heights follow the number of steps in OSM"""
    paths = [{'points': [np.array(project(spot)) for spot in e['geometry']], 'tags': e['tags']} for e in elements if e['type'] == 'way' and e.get('geometry') and e.get('tags', {}).get('bridge') == 'yes' and e['tags'].get('highway') in ('footway', 'steps')]
    inside = box(-half['x'], -half['z'], half['x'], half['z'])
    tracks = unary_union([LineString(line['points']) for line in lines])
    spans = [path for path in paths if path['tags']['highway'] == 'footway' and LineString(path['points']).intersects(tracks) and LineString(path['points']).intersects(inside)]
    result = {'decks': [], 'barriers': [], 'drawn': [], 'shape': Polygon()}
    for span in spans:
        line = LineString(span['points'])
        flights = []
        for path in paths:
            if path['tags']['highway'] != 'steps': continue
            points = path['points']
            near = [line.distance(Point(points[0])), line.distance(Point(points[-1]))]
            if min(near) > 0.6: continue
            points = points if near[1] <= near[0] else points[::-1]
            base = next((platform['sections'][0][4] for platform in platforms if platform['shape'].distance(Point(points[0])) < 1.2 and platform['kind'] == 'high'), 0)
            flights.append({'points': points, 'base': base, 'count': int(path['tags'].get('step_count', 0))})
        counted = [flight['count'] * step_rise for flight in flights if flight['base'] == 0 and flight['count']]
        height = round(max(min(counted, default=8.25), 7.2), 2)
        half_width = 1.6
        ends = extended(span['points'], half_width)
        deck = ribbon(ends, half_width, [height] * len(ends))
        shape = LineString(ends).buffer(half_width, cap_style='flat', join_style='mitre')
        blocked = [shape]
        result['decks'].append({'kind': 'platform', 'thickness': 0.5, 'sections': deck})
        drawn = {'deck': deck, 'flights': [], 'columns': [], 'screens': []}
        openings = []
        for flight in flights:
            pieces, outline = flight_pieces(flight, height, half_width, shape)
            for piece in pieces: result['decks'].append({'kind': 'platform', 'thickness': 0.3, 'sections': piece['sections']} if piece['isLanding'] else {'kind': 'stairs', 'thickness': 0.3, 'look': 'steel', 'sections': piece['sections']})
            drawn['flights'] += pieces
            openings.append(outline)
            walked = [section for piece in pieces for section in piece['sections']]
            for side in (0, 2):
                inner = [np.add(section[side:side + 2], np.subtract(section[2 - side:4 - side], section[side:side + 2]) * 0.06) for section in walked]
                rail = LineString([inner[0]] + [b for a, b in zip(inner, inner[1:]) if math.dist(a, b) > 0.12])
                # a post beside the steps would stand on the ground below
                result['barriers'].append({'kind': 'white-bars', 'points': rounded(substring(rail, 0.04, rail.length - 0.04).coords), 'onDeck': 1})
            drawn['columns'] += flight_columns([piece['sections'] for piece in pieces if piece['isLanding']], tracks)
        edge = shape.buffer(-0.08, join_style='mitre').exterior.difference(unary_union(openings).buffer(0.12))
        merged = [part for part in lines_of(edge) if part.length > 0.4]
        result['barriers'] += [{'kind': 'white-bars', 'points': rounded(part.coords), 'onDeck': 1} for part in join_ring(merged)]
        drawn['screens'] = bridge_screens(merged, lines)
        for s in np.arange(1.5, line.length, 1.5):
            spot = line.interpolate(s)
            far = all(math.dist((spot.x, spot.y), column[:2]) > 9 for column in drawn['columns'] if column[3] > height - 0.7)
            if far and tracks.distance(spot) > 2.5:
                along = tangent(line, s)
                drawn['columns'].append([round(spot.x, 2), round(spot.y, 2), round(math.atan2(-along[1], along[0]), 3), round(height - 0.62, 2), half_width])
        result['drawn'].append(drawn)
        result['shape'] = unary_union([result['shape'], *blocked, *openings])
    return result


def bridge_screens(edges, lines):
    """x, z, angle and length of the sheets that keep hands off the wires, one over each track on both sides"""
    found = []
    for edge in edges:
        if edge.length < 6: continue
        for line in lines:
            hit = edge.intersection(LineString(line['points']))
            if hit.geom_type != 'Point': continue
            s = min(max(edge.project(hit), 1.4), edge.length - 1.4)
            spot, along = edge.interpolate(s), tangent(edge, s)
            if all(math.dist((spot.x, spot.y), other[:2]) > 3 for other in found): found.append([round(spot.x, 2), round(spot.y, 2), round(math.atan2(-along[1], along[0]), 3), 2.6])
    return found


def extended(points, by):
    first = points[0] + (points[0] - points[1]) / np.linalg.norm(points[0] - points[1]) * by
    last = points[-1] + (points[-1] - points[-2]) / np.linalg.norm(points[-1] - points[-2]) * by
    return [first, *points[1:-1], last]


def ribbon(points, half_width, heights):
    """Cross-sections along a line with its right-hand edge first; corners are mitred"""
    found = []
    for i, point in enumerate(points):
        before = np.subtract(point, points[i - 1]) if i else np.subtract(points[1], point)
        after = np.subtract(points[i + 1], point) if i < len(points) - 1 else before
        before, after = before / np.linalg.norm(before), after / np.linalg.norm(after)
        along = (before + after) / np.linalg.norm(before + after)
        right = np.array([-along[1], along[0]]) * half_width / max(float(np.dot(along, after)), 0.5)
        found.append([*rounded([point + right])[0], *rounded([point - right])[0], round(float(heights[i]), 2)])
    return found


def flight_pieces(flight, height, deck_half, deck):
    """Flights with a level landing at each corner and in the middle of long ones, from the foot up to the edge of the deck"""
    half_width, landing = 1.15, 1.25
    whole = LineString(flight['points'])
    inside = whole.intersection(deck)
    length = whole.length - (0 if inside.is_empty else inside.length)
    corners = [whole.project(Point(point)) for point in flight['points'][1:-1]]
    stops = [corner for corner in corners if corner < length - 2]
    edges = [0, *stops, length]
    if len(stops) == 0 and length > 9: stops = [length / 2]
    level = [(stop - landing, stop + landing) for stop in stops]
    run = length - sum(b - a for a, b in level)
    pieces, at, walked = [], 0, 0
    rise = height - flight['base']
    for a, b in [*level, (length, length)]:
        low = flight['base'] + rise * walked / run
        walked += a - at
        high = flight['base'] + rise * walked / run
        pieces.append(('steps', at, a, low, high))
        if b > a: pieces.append(('landing', a, b, high, high))
        at = b
    found = []
    for kind, a, b, low, high in pieces:
        part = substring(whole, a, b)
        points = [np.array(point) for point in part.coords]
        if kind == 'steps': found.append({'isLanding': False, 'sections': ribbon([points[0], points[-1]], half_width, [low, high])})
        else: found.append({'isLanding': True, 'sections': ribbon(points, half_width, [low] * len(points))})
    outline = substring(whole, 0, min(length + 0.3, whole.length)).buffer(half_width, cap_style='flat')
    return found, outline


def flight_columns(landings, tracks):
    found = []
    for piece in landings:
        x, z = [np.mean([section[k] for section in piece] + [section[k + 2] for section in piece]) for k in (0, 1)]
        along = np.subtract(piece[-1][:2], piece[0][:2])
        if tracks.distance(Point(x, z)) > 2.4: found.append([round(float(x), 2), round(float(z), 2), round(math.atan2(-along[1], along[0]), 3), round(piece[0][4] - 0.3, 2), 0.95])
    return found


fence_kinds = {'wall': 'concrete', 'corrugated': 'panels', 'metal': 'bars', 'chain_link': 'mesh', 'wire': 'mesh'}


def line_fences(elements, project, lines, half):
    """Fences of the map that stand along the tracks; the rest of the place has its own"""
    tracks = unary_union([LineString(line['points']) for line in lines])
    inside = box(-half['x'], -half['z'], half['x'], half['z'])
    found = []
    for e in elements:
        tags = e.get('tags', {})
        if e['type'] != 'way' or not e.get('geometry') or tags.get('barrier') not in ('fence', 'wall'): continue
        points = [project(spot) for spot in e['geometry']]
        line = LineString(points)
        if line.distance(tracks) > 25 or not line.intersects(inside): continue
        height = float(str(tags.get('height', '2')).split()[0])
        kind = 'concrete' if tags['barrier'] == 'wall' else fence_kinds.get(tags.get('material'), fence_kinds.get(tags.get('fence_type'), 'bars'))
        if height < 1.5: kind = 'low-bars'
        found.append({'id': e['id'], 'kind': kind, 'points': rounded(points), 'onDeck': 0, 'height': height})
    return found


def lines_of(shape):
    if shape.geom_type in ('LineString', 'LinearRing'): return [LineString(shape.coords)]
    return [part for piece in getattr(shape, 'geoms', []) for part in lines_of(piece)]


def join_ring(parts):
    """Two pieces that meet where the outline started become one"""
    for a in parts:
        for b in parts:
            if a is not b and a.coords[-1] == b.coords[0]: return join_ring([part for part in parts if part is not a and part is not b] + [LineString([*a.coords, *b.coords[1:]])])
    return parts


# ---------------------------------------------------------------- overhead line and signals

def overhead_line(lines, platforms, bridge, houses, half, settings):
    """Portals across all wired tracks at even distances, and for every track the places where they hold its wires"""
    wired = [line for line in lines if line['isWired']]
    if not wired: return [], []
    main = LineString(max(wired, key=lambda line: (line['usage'] == 'main', LineString(line['points']).length))['points'])
    centre = main.project(Point(0, 0))
    reach = box(-half['x'] - settings['wireMargin'], -half['z'] - settings['wireMargin'], half['x'] + settings['wireMargin'], half['z'] + settings['wireMargin'])
    portals, held = [], defaultdict(list)
    all_tracks = [LineString(line['points']) for line in lines]
    count = int(1500 / settings['mastSpacing'])
    for i in range(-count, count + 1):
        for shift in (0, 5, -5, 10, -10, 14, -14):
            s = centre + i * settings['mastSpacing'] + shift
            if not 0 < s < main.length: break
            here, along = np.array(main.interpolate(s).coords[0]), tangent(main, s)
            if not reach.contains(Point(here)): break
            portal = place_portal(here, along, wired, all_tracks, houses, bridge['shape'])
            if portal: break
        else:
            continue
        if not 0 < s < main.length or not reach.contains(Point(here)): continue
        portals.append({'feet': rounded(portal['feet']), 'spots': rounded([spot for _, spot in portal['spots']])})
        for index, spot in portal['spots']: held[index].append((s, spot))
    wires = []
    for index, spots in held.items():
        line = LineString(wired[index]['points'])
        along = sorted((line.project(Point(spot)), k) for k, (_, spot) in enumerate(spots))
        points = []
        for k, (s, _) in enumerate(along):
            here, direction = np.array(line.interpolate(s).coords[0]), tangent(line, s)
            points.append([*(here + np.array([-direction[1], direction[0]]) * (0.3 if k % 2 else -0.3)), 1])
        for end, s in ((0, 0), (len(points), line.length)):
            spot = line.interpolate(s)
            nearest = along[0][0] if end == 0 else along[-1][0]
            if reach.contains(spot) and abs(nearest - s) > 8: points.insert(end, [spot.x, spot.y, 0])
        if len(points) > 1: wires.append({'points': rounded(points), 'isMain': wired[index]['usage'] == 'main'})
    return portals, wires


def place_portal(here, along, wired, tracks, houses, bridge):
    across = np.array([-along[1], along[0]])
    ray = LineString([here - across * 60, here + across * 60])
    spots = []
    for index, line in enumerate(wired):
        cut = ray.intersection(LineString(line['points']))
        for point in getattr(cut, 'geoms', [cut]):
            if point.is_empty or point.geom_type != 'Point': continue
            spots.append((float(np.dot(np.subtract((point.x, point.y), here), across)), index, (point.x, point.y)))
    spots.sort()
    # far away the tracks part, each group of neighbours then has its own portal; only the one of the main line is kept
    groups = [[spots[0]]]
    for spot in spots[1:]:
        if spot[0] - groups[-1][-1][0] > 16: groups.append([])
        groups[-1].append(spot)
    group = next(group for group in groups if any(abs(spot[0]) < 0.5 for spot in group))
    feet = []
    for side, outer in ((-1, group[0][0]), (1, group[-1][0])):
        for extra in np.arange(3.2, 14, 0.4):
            foot = here + across * (outer + side * extra)
            if min(track.distance(Point(foot)) for track in tracks) >= 2.9: break
        else:
            return None
        if houses.distance(Point(foot)) < 0.6 or (not bridge.is_empty and bridge.distance(Point(foot)) < 2): return None
        feet.append(foot)
    if not bridge.is_empty and bridge.distance(LineString(feet)) < 3: return None
    return {'feet': feet, 'spots': [(index, spot) for _, index, spot in group]}


def signals_of(lines, platforms, bridge, settings, portals, half):
    """Light signals to the right of each track before it leaves the station (a guess by rule: OSM has none here), with a cabinet beside every second one"""
    signals, cabinets = [], []
    solids = unary_union([bridge['shape'], *[platform['shape'].buffer(1) for platform in platforms], *[Point(foot).buffer(1.5) for portal in portals for foot in portal['feet']]])
    inside = box(-half['x'], -half['z'], half['x'], half['z'])
    tracks = [LineString(line['points']) for line in lines]
    for i, line in enumerate(lines):
        if not line['isWired']: continue
        track, (start, end) = tracks[i], span_in(line, box(-half['x'] + 12, -half['z'] - 90, half['x'] - 12, half['z'] + 90))
        if end - start < 120: continue
        for s, forward in ((end, 1), (start, -1)):
            for back in np.arange(0, 60, 3):
                at = s - forward * back
                here, along = np.array(track.interpolate(at).coords[0]), tangent(track, at) * forward
                foot = here + np.array([-along[1], along[0]]) * 2.45
                room = min((other.distance(Point(foot)) for k, other in enumerate(tracks) if k != i), default=9)
                if room > 2.2 and solids.distance(Point(foot)) > 0.5: break
            else:
                continue
            angle = round(math.atan2(-along[0], -along[1]), 3)
            is_tall = line['usage'] == 'main'
            signals.append([*rounded([foot])[0], angle, 'mast' if is_tall else 'dwarf', len(signals) % 3])
            aside = foot + np.array([-along[1], along[0]]) * 1.6
            if min(other.distance(Point(aside)) for other in tracks) > 2.6 and solids.distance(Point(aside)) > 0.8: cabinets.append([*rounded([aside])[0], angle])
    return signals, cabinets


# ---------------------------------------------------------------- trains

car_lengths = {'commuter-head': 22.05, 'commuter-car': 21.95, 'locomotive': 17.4, 'tank': 12.02, 'gondola': 13.92, 'hopper': 14.72, 'box-car': 16.0}


def place_train(train, lines, settings):
    """Cars one behind the other along a track; at is the middle of the train. Each car stands on the chord between its bogies"""
    line = LineString(track_named(lines, train['track'], train['at'])['points'])
    names = train['cars']
    total = sum(car_lengths[name.lstrip('-')] for name in names)
    along = line.project(Point(train['at'])) - total / 2
    cars = []
    for name in names:
        model = name.lstrip('-')
        length = car_lengths[model]
        a, b = [np.array(line.interpolate(along + length * share).coords[0]) for share in (0.18, 0.82)]
        middle, direction = (a + b) / 2, (b - a) / np.linalg.norm(b - a)
        angle = math.atan2(-direction[1], direction[0]) + (math.pi if name.startswith('-') else 0)
        cars.append([model, round(float(middle[0]), 3), round(float(middle[1]), 3), round(angle, 4)])
        along += length
    return {'cars': cars}


def car_outline(car):
    model, x, z, angle = car
    half, side = car_lengths[model] / 2, 1.7
    along, right = (math.cos(angle), -math.sin(angle)), (math.sin(angle), math.cos(angle))
    return rounded([(x + along[0] * u * half + right[0] * w * side, z + along[1] * u * half + right[1] * w * side) for u, w in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
