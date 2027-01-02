"""place_landmarks.py area.json landmarks.json out.json : puts landmarks into a baked area in place of the plain houses"""
import json
import math
import sys


def main():
    area, reference = (json.load(open(path, encoding='utf8')) for path in sys.argv[1:3])
    place_landmarks(area, reference['landmarks'])
    json.dump(area, open(sys.argv[3], 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))


def place_landmarks(area, landmarks):
    """Passages count the buildings, so plain houses stay in the list as replaced and the bodies come after them"""
    area['landmarks'] = []
    for landmark in landmarks:
        # a wing with the number of its house leaves the body of that house alone
        gone = [i for i, house in enumerate(area['buildings']) if house['id'] in landmark['buildings'] and 'landmark' not in house]
        # a house beyond the edge is not in the list and lends its number only; one without mapped buildings stands on free ground
        is_beyond = landmark.get('beyond', False)
        if not gone and landmark['buildings'] and not is_beyond:
            raise ValueError(f"No building of {landmark['id']} in the area")
        pattern = area['buildings'][gone[0] if gone else 0]
        if is_beyond:
            pattern = {**pattern, 'id': landmark['buildings'][0]}
        area['street']['replaced'] += gone
        area['buildings'] += [make_body(landmark, mass, pattern) for mass in landmark['masses']]
        area['street']['solids'] += [[to_world(landmark, spot) for spot in ring] for ring in landmark['solids']]
        area['landmarks'].append({key: value for key, value in landmark.items() if key not in ('buildings', 'masses', 'solids', 'rises', 'beyond')})


def make_body(landmark, mass, pattern):
    points = [to_world(landmark, spot) for spot in mass['ring']]
    if find_area(points) * find_area(pattern['rings'][0]['points']) < 0:
        points.reverse()
    count = len(points)
    ring = dict(points=points, street=[0] * count, side=[-1] * count, party=[0] * count)
    top = landmark['base'] + mass['top']
    roof = [number for piece in mass['roof'] for number in triangles(landmark, piece, mass['top'])]
    plain = dict(id=pattern['id'], name='', style=pattern['style'], levels=1, brick=False, hipped=False, look=None, part='', sides=[], design={}, doors=[], shops=[])
    plain |= {key: pattern[key] for key in ('wall', 'trim', 'roofColour', 'roofShape', 'town') if key in pattern}
    ground = landmark['base'] + mass['bottom']
    return plain | dict(landmark=landmark['id'], height=round(mass['top'] - mass['bottom'], 2), ground=round(ground, 2), groundTop=round(ground, 2), rings=[ring], roof=roof)


def triangles(landmark, piece, top):
    """Flat piece as triangles in the order of the baked roofs; heights count from the top of the walls"""
    points = [[*to_world(landmark, spot[:2]), spot[2] - top] for spot in piece]
    if find_area([point[:2] for point in points]) < 0:
        points.reverse()
    for b, c in zip(points[1:], points[2:]):
        for x, z, y in (points[0], b, c):
            yield from (round(x, 2), round(y, 2), round(z, 2))


def to_world(landmark, spot):
    (x, z), (rx, rz), (ox, oz) = landmark['origin'], landmark['right'], landmark['out']
    return [round(x + rx * spot[0] + ox * spot[1], 2), round(z + rz * spot[0] + oz * spot[1], 2)]


def find_area(points):
    return math.fsum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1])) / 2


if __name__ == '__main__':
    main()
