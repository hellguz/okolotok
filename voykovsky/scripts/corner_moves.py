"""Corners of buildings that solved photos place better than the map: solved-cameras.json, written by match-cameras.py, and outline-moves.json, for outlines that a photo shows to be longer"""
import json, os
import shapely
from shapely.geometry import Polygon

def load_corner_moves(reference):
    solved, seen = read(os.path.join(reference, 'solved-cameras.json')), read(os.path.join(reference, 'outline-moves.json'))
    moves = {}
    for c in [c for group in solved.get('groups', {}).values() for c in group['corners']] + seen.get('corners', []):
        moves.setdefault(c['building'], {})[c['corner']] = c['move']
    return moves

def load_replaced_points(reference):
    """Mapped points of small buildings whose place a photo corrects; the object itself is in street-objects.json"""
    return [p['at'] for p in read(os.path.join(reference, 'outline-moves.json')).get('replacedPoints', [])]

def read(file):
    if not os.path.exists(file): return {}
    with open(file, encoding='utf8') as f: return json.load(f)

def move_corners(poly, moves):
    """Corner numbers follow ring 0 of area.json; the holes stay"""
    if not moves or poly.geom_type != 'Polygon': return poly
    ring = shapely.geometry.polygon.orient(poly, 1)
    points = [(x + moves.get(k, [0, 0])[0], z + moves.get(k, [0, 0])[1]) for k, (x, z) in enumerate(list(ring.exterior.coords)[:-1])]
    return Polygon(points, [i.coords for i in ring.interiors])
