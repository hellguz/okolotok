"""Designs of the small service buildings in the yards (data/reference/outbuildings.json): transformer houses, garages, vents and stores"""
import math

floor, foot = 3.4, .2
grille = ['#53585b', '#24272a']

def outbuilding(entry, whole):
    """Turns one entry into a design like those in facade-designs.json; edges are numbered as in the footprint and seen from outside"""
    points = list(whole.exterior.coords)
    lengths = [math.dist(a, b) for a, b in zip(points, points[1:])]
    height = entry.get('height', 3.7)
    ends = short_ends(lengths) if 'ridge' in entry else []
    design = {'levels': entry.get('levels', 1), 'height': height, 'roofColour': entry.get('roof', '#6f7172'), 'sides': [wall(entry, k, length, lengths[k - 1] / 2 if k in ends else 0) for k, length in enumerate(lengths)]}
    if 'ridge' in entry: design['ridge'] = entry['ridge']
    else: design['flat'] = not entry.get('isHipped', False)
    if 'eaves' in entry: design['cornice'] = {'isEaves': True, 'height': .22, 'depth': entry.get('overhang', .3), 'colour': entry['eaves']}
    if entry.get('hasDentils'): design['belts'] = [{'level': (height - .35 - foot) / floor, 'height': .1, 'depth': .16, 'dentils': True, 'colour': entry['eaves']}]
    return design

def short_ends(lengths):
    return [1, 3] if lengths[0] >= lengths[1] else [0, 2]

def wall(entry, edge, length, gable_depth):
    side = {'walls': [edge], 'isPlain': True, 'wall': entry['wall'], 'plinth': entry.get('foot', '#77756f'), 'plinthHeight': entry.get('footHeight', .3)}
    if 'skin' in entry: side['skin'] = entry['skin']
    side.update(entry.get('walls', {}).get(str(edge), {}))
    if gable_depth: side['roofline'] = {'gables': [{'at': .5, 'width': length, 'height': entry['ridge'], 'depth': round(gable_depth, 2)}]}
    side['fittings'] = [strip for strip in corner_strips(entry, length)]
    if 'course' in entry: side['fittings'].append({'kind': 'strip', 'at': length / 2, 'width': length, 'from': entry['course'], 'to': entry['course'] + .12, 'depth': .1, 'colours': [entry.get('eaves', entry['wall'])]})
    for item in entry.get('fittings', []):
        if edge in item['edges']: side['fittings'] += [round_all(f) for f in placed(item, length)]
    side['fittings'] = [round_all(f) for f in side['fittings']]
    if not side['fittings']: del side['fittings']
    return side

def corner_strips(entry, length):
    if 'strip' not in entry: return []
    width = min(entry.get('stripWidth', .7), length / 4)
    return [{'kind': 'strip', 'at': at, 'width': width, 'from': -.5, 'to': entry.get('stripTop', entry.get('height', 3.7) - .6), 'depth': .05, 'colours': [entry['strip']]} for at in (width / 2, length - width / 2)]

def placed(item, length):
    """One fitting at each share of the wall, or a row with the given spacing whose colours alternate"""
    kind = item['kind']
    base = {'kind': kind, 'width': item['width'], 'from': item.get('from', 0), 'to': item['to']}
    colours = item.get('colours', grille)
    if 'every' not in item: return [{**base, 'at': length * share, 'colours': colours} for share in item['at']]
    count = max(int((length - .4) / item['every']), 1)
    start = (length - count * item['every']) / 2
    # a fixed sequence without a visible period
    return [{**base, 'at': start + (n + .5) * item['every'], 'colours': [colours[(n * n + n // 3) % len(colours)]]} for n in range(count)]

def round_all(fitting):
    return {k: round(v, 2) if isinstance(v, float) else v for k, v in fitting.items()}
