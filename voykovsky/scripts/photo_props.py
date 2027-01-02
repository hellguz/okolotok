"""Objects beside the streets that solved photos show (data/reference/photo-props.json), and what they replace"""
import json, math, os
from shapely.geometry import LineString
from shapely.ops import unary_union

def load_props(reference):
    with open(os.path.join(reference, 'photo-props.json'), encoding='utf8') as f: listed = json.load(f)
    seen = [{k: v for k, v in p.items() if k not in ('name', 'photo', 'note', 'walk')} for p in listed['props']]
    solids = [s for p in listed['props'] if p.get('walk') != 'through' for s in outlines(p)]
    trees = [t['tree'] for t in listed['trees']]
    return seen, solids, trees, listed['gone']

def without_gone(details, gone):
    """Drops small things of a kind that a photo shows not to be there"""
    return [d for d in details if not any(d[0] == g['kind'] and math.dist(d[1:3], g['at']) < g['radius'] for g in gone)]

def without_fences(barriers, gone):
    """Cuts the pieces of mapped fences that a photo shows elsewhere or in another shape"""
    cut = unary_union([LineString(g['line']).buffer(g['width'] / 2, cap_style='flat') for g in gone if g['kind'] == 'barrier'])
    kept = []
    for b in barriers:
        if not LineString(b['points']).intersects(cut): kept.append(b); continue
        rest = LineString(b['points']).difference(cut)
        kept += [dict(b, points=[[round(x, 2), round(z, 2)] for x, z in l.coords]) for l in getattr(rest, 'geoms', [rest]) if l.geom_type == 'LineString' and l.length > .5]
    return kept

def outlines(p):
    """What a walker cannot pass"""
    if p['kind'] == 'mast':
        r = max(p['profile'][0][1], .08)
        return [square(p['at'], r, r, p.get('angle', 0))]
    if p['kind'] == 'box': return [square(p['at'], p['size'][0] / 2, p['size'][2] / 2, p['angle'])]
    if p['kind'] == 'fence': return [strip((p['from'][0], 0, p['from'][1]), (p['to'][0], 0, p['to'][1]), .08)]
    if p['kind'] == 'bars': return [strip(a, b, .05) for a, b in p['lines'] if min(a[1], b[1]) < 1.2 and math.dist((a[0], a[2]), (b[0], b[2])) > .5]
    return []

def square(at, u, w, angle):
    c, s = math.cos(angle), math.sin(angle)
    return [[round(at[0] + a * c + b * s, 3), round(at[1] - a * s + b * c, 3)] for a, b in ((-u, w), (u, w), (u, -w), (-u, -w))]

def strip(a, b, half):
    dx, dz = b[0] - a[0], b[2] - a[2]; n = math.hypot(dx, dz); nx, nz = -dz / n * half, dx / n * half
    return [[round(x, 3), round(z, 3)] for x, z in ((a[0] + nx, a[2] + nz), (b[0] + nx, b[2] + nz), (b[0] - nx, b[2] - nz), (a[0] - nx, a[2] - nz))]
