"""Shop signs of houses that are built piece by piece: these have no walls for signs.json, so the letters hang before the front as boards"""
import math

# metres before the outline of the house, so that ledges and pillars do not cover the letters
before = .38

def landmark_signs(items, designs):
    found = []
    for item in items:
        design = designs.get(item['id'])
        if not design or design.get('look') != 'photo' or not item.get('position') or item.get('facing') is None: continue
        found.append({'id': f"landmark-{item['id']}", 'x': item['position'][0], 'z': item['position'][1], 'angle': round(math.pi - math.radians(item['facing']), 4),
                      'spot': [0, design['y'], before], 'size': [design['w'], design['h']], 'glow': design.get('glow', 0), 'art': draw(design)})
    return found

def draw(design):
    lines = design['lines']
    ground = [['r', 0, 0, 1, 1, design['back']]] if 'back' in design else []
    tall = 1 / len(lines)
    return ground + [['t', text, .5, round(1 - (i + .82) * tall, 3), round(tall * .72, 3), colour, font, 'c', .94] for i, row in enumerate(lines) for text, colour, font in row]
