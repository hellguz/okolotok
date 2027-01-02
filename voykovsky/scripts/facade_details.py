"""Hangs the measured objects of data/reference/facade-details.json on the walls of area.json"""
import copy, json, math, os
from ground_marks import ground_shift, load_lifts

point_keys = ('path', 'corners', 'outline')

def add_facade_details(buildings, reference, ground_at):
    file = os.path.join(reference, 'facade-details.json')
    if not os.path.exists(file): return
    with open(file, encoding='utf8') as f: walls = json.load(f)['walls']
    lifts = load_lifts(os.path.join(reference, 'facade-lift.json'))
    for wall in walls:
        found = [b for b in buildings if b['id'] == wall['building'] and wall.get('part', b['part']) == b['part']]
        if len(found) != 1: raise ValueError(f"facade-details.json: building {wall['building']} matches {len(found)} parts")
        points = found[0]['rings'][0]['points']
        length = math.dist(points[wall['edge']], points[(wall['edge'] + 1) % len(points)])
        # metres are counted from a corner; the face of the model runs from the end of the edge to its start
        turn = (lambda at: round(at, 3)) if wall['origin'] == 'end' else (lambda at: round(length - at, 3))
        out = dict(ring=0, edge=wall['edge'], span=fit(sorted(map(turn, wall.get('span', [0, length]))), length), wall=wall['wall'], base=wall['base'], reveal=wall['reveal'], sill=wall.get('sill'), baseReveal=wall.get('baseReveal', wall['reveal']))
        for key in ('skin', 'crown', 'ownBands'):
            if key in wall: out[key] = wall[key]
        by = ground_shift(wall, ground_at) + lifts.get(wall['building'], 0)
        out['rows'] = [place_row(lift(r, by), turn) for row in wall['rows'] for r in expand(row)]
        out['items'] = [to_face(lift(i, by), turn) for d in wall['details'] if d['built'] and 'kind' in d for i in expand(d)]
        # raised blocks keep clear of every opening and its frame
        holes = [[h['at'][0] - h.get('trim', 0), h['at'][1] + h.get('trim', 0), h['y'][0], h['y'][1] + h.get('trim', 0) * 1.3] for row in out['rows'] for h in row['holes']]
        for item in out['items']:
            if item['kind'] == 'masonry': item['cuts'] = [[round(v, 3) for v in cut] for cut in item.get('cuts', []) + holes if cut[1] > item['at'][0] and cut[0] < item['at'][1]]
        found[0].setdefault('details', []).append(out)

def fit(span, length):
    """A measured wall may be a hand longer than the mapped one"""
    if span[0] < -.15 or span[1] > length + .15: raise ValueError(f'facade-details.json: {span} does not fit on a wall of {length:.2f} m')
    return [max(span[0], 0), min(span[1], round(length, 3))]

def expand(detail):
    """One object, or a stack of equal ones"""
    base = {k: v for k, v in detail.items() if k not in ('photo', 'built', 'note', 'name', 'repeat')}
    repeat = detail.get('repeat', dict(count=1, step=0))
    return [lift(copy.deepcopy(base), i * repeat['step']) for i in range(repeat['count'])]

def lift(item, by):
    """Moves every world height of an object or a row"""
    if not by: return item
    up = lambda v: round(v + by, 3)
    if 'y' in item: item['y'] = [up(v) for v in item['y']] if isinstance(item['y'], list) else up(item['y'])
    for key in (*point_keys, 'line'):
        if key in item: item[key] = [[a, up(y), d] for a, y, d in item[key]]
    if 'lines' in item: item['lines'] = [[a, up(y), d, b, up(z), e] for a, y, d, b, z, e in item['lines']]
    for hole in item.get('holes', []):
        for part in (hole, *hole.get('lights', [])): part['y'] = [up(v) for v in part['y']]
    for key in ('spring', 'crown'):
        if key in item: item[key] = up(item[key])
    if 'profile' in item: item['profile'] = [[up(y), d] for y, d in item['profile']]
    if 'courses' in item: item['courses'] = [[up(low), up(high)] for low, high in item['courses']]
    if 'cuts' in item: item['cuts'] = [[a, b, up(low), up(high)] for a, b, low, high in item['cuts']]
    if 'chains' in item: item['chains'] = [up(v) for v in item['chains']]
    if 'dent' in item: item['dent'] = [up(item['dent'][0]), up(item['dent'][1]), item['dent'][2]]
    if 'floor' in item: item['floor'] = up(item['floor'])
    if item.get('kind') == 'lantern': item['at'] = [item['at'][0], up(item['at'][1]), item['at'][2]]
    return item

def to_face(item, turn):
    if item['kind'] == 'lantern': item['at'] = [turn(item['at'][0]), *item['at'][1:]]
    elif 'at' in item: item['at'] = sorted(map(turn, item['at'])) if isinstance(item['at'], list) else turn(item['at'])
    if 'opening' in item: item['opening'] = sorted(map(turn, item['opening']))
    for key in point_keys:
        if key in item: item[key] = [[turn(a), round(y, 3), d] for a, y, d in item[key]]
    if 'lines' in item: item['lines'] = [[turn(a), y, d, turn(b), z, e] for a, y, d, b, z, e in item['lines']]
    # surfaces are listed in the direction of the face
    if turn(1) < turn(0):
        if 'corners' in item: item['corners'] = [item['corners'][k] for k in (1, 0, 3, 2)]
        if item['kind'] == 'pavement': item['path'].reverse(); item['outline'].reverse()
        if item['kind'] == 'door': item['handle'] = dict(left='right', right='left')[item['handle']]
    # a stair that climbs away from the corner falls along a face that runs towards it
    if turn(1) < turn(0) and item['kind'] == 'stairs': item['isDown'] = not item.get('isDown', False)
    if 'cuts' in item: item['cuts'] = [[*sorted(map(turn, c[:2])), *c[2:]] for c in item['cuts']]
    if 'gaps' in item: item['gaps'] = [sorted(map(turn, g)) for g in item['gaps']]
    return item

def place_row(row, turn):
    return dict(row, holes=sorted((place_hole(h, turn) for h in row['holes']), key=lambda h: h['at'][0]))

def place_hole(hole, turn):
    out = dict(hole, at=sorted(map(turn, hole['at'])))
    if 'lights' in hole: out['lights'] = [dict(light, at=sorted(map(turn, light['at']))) for light in hole['lights']]
    return out
