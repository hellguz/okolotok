"""Pedestrian finger posts of a German town as boards for signs.json: dark blue plates that point the way, read from both sides. The pole is the object 'name-post' of design 2 at the same place."""
import math
blue, white, pale, light, orange = '#13264c', '#f3f4f2', '#a9c4dc', '#6fbfe6', '#d9562c'
# metres, estimated from photos
wide, tall, gap, reach = .84, .285, .02, .045

def finger_boards(posts):
    return [board for post in posts for arm in post['arms'] for i, plate in enumerate(arm['plates']) for board in both_sides(post, arm, i, plate)]

def both_sides(post, arm, row, plate):
    """The two printed sides lie back to back; on each the words start at the pole and the arrow stands at the far end"""
    middle = post.get('top', 3.42) - tall / 2 - row * (tall + gap)
    turned = math.radians(90 - arm['toward'])
    name = f"{post['id']}-{arm['toward']}-{row}"
    sides = [('a', turned, 1), ('b', turned + math.pi, -1)]
    return [{'id': f'{name}-{side}', 'x': post['x'], 'z': post['z'], 'angle': round(angle, 4), 'spot': [round(way * (reach + wide / 2), 3), round(middle, 3), .004], 'size': [wide, tall], 'glow': 0, 'art': draw(plate, way)} for side, angle, way in sides]

def draw(plate, way):
    from_pole = lambda share: share if way > 0 else 1 - share
    align = 'l' if way > 0 else 'r'
    lines = plate['lines']
    art = [['r', 0, 0, 1, 1, blue], ['r', 0, 0, 1, .06, orange if plate.get('service') else light]]
    first = .8 if len(lines) > 1 else .7
    art += [['t', line, from_pole(.06), first - i * .22, .15, white, 'narrow', align, .74] for i, line in enumerate(lines)]
    if plate.get('english'): art.append(['t', plate['english'], from_pole(.06), first - len(lines) * .22 + .03, .1, white, 'narrow', align, .6])
    if plate.get('metres'): art.append(['t', f"{plate['metres']} m", from_pole(.06), .14, .075, pale, 'narrow', align, .3])
    for i in range(plate.get('symbols', 0)):
        left, right = sorted((from_pole(.96 - i * .095), from_pole(.875 - i * .095)))
        art.append(['r', left, .06, right, .27, orange if plate.get('service') else light])
    tip, back, thin = .955, .915, .014
    corners = [(back, .9), (back + thin, .9), (tip, .78), (back + thin, .66), (back, .66), (tip - thin, .78)]
    art.append(['p', white, [value for x, y in corners for value in (round(from_pole(x), 4), y)]])
    return art
