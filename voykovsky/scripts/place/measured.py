"""House heights, roof forms and roof colours measured from survey data (data/reference/houses-measured.json), put into the tags of the map"""
from place_settings import number

def add_measured(place, pieces, terrain):
    """Tags of the map stay in force; what they lack comes from the survey. piece['top'] is the wall top in heights of the model"""
    found = place.corrections('houses-measured', {}).get('buildings', {})
    rules = place.rules.get('measured', {})
    for piece in pieces:
        seen, t = found.get(str(piece['id'])), dict(piece['tags'])
        if not seen: continue
        piece['tags'] = t
        ground = max(terrain.at(x, z) for x, z in piece['poly'].exterior.coords)
        height = seen['eaves'] - terrain.base - ground
        if height > 2: piece['top'] = seen['eaves'] - terrain.base
        t.setdefault('roof:shape', seen.get('shape') or 'gabled')
        if t['roof:shape'] not in ('flat', 'mansard', 'gambrel') and seen.get('pitch', 0) > 8: t.setdefault('roof:angle', str(min(seen['pitch'], 62)))
        tagged = number(t.get('building:levels'))
        if height > 2 and not (tagged and 2.3 < height / tagged < 5.2): t['building:levels'] = str(max(round(height / rules.get('storey', 3.3)), 1))
        if seen.get('roof'): add_roof_colour(t, seen['roof'], rules)

def add_roof_colour(t, colour, rules):
    """The photo is bright and hazy: it only tells the kind of roof and which colour of the list comes closest in brightness"""
    r, g, b = (int(colour[k:k + 2], 16) for k in (1, 3, 5)); light = (r + g + b) / 3
    if t.get('roof:shape') == 'flat': t.setdefault('roof:colour', grey(light * .6)); return
    if r - b >= 14 and rules.get('tiles'):
        order = rules['tiles']; t.setdefault('roof:colour', order[min(int(max(light - 90, 0) / 110 * len(order)), len(order) - 1)])
    elif light < 165 and 'roof:material' not in t: t['roof:material'] = 'slate'; t.setdefault('roof:colour', grey(min(max(light * .7, 72), 112)))

def grey(value): return '#' + f'{int(min(max(value, 60), 165)):02x}' * 3
