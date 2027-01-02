"""Doors, shops and ways through houses, each fixed to a wall as ring, edge and metres from the start of that edge"""
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree
from place_settings import number, r2
from road_net import foot_kinds

trades = ('bank', 'pharmacy', 'cafe', 'fast_food', 'restaurant', 'bar', 'pub', 'ice_cream', 'post_office')

class Walls:
    def __init__(self, buildings):
        self.free = [(k, r, e, LineString([a, b])) for k, house in enumerate(buildings) for r, ring in enumerate(house['rings']) for e, (a, b) in enumerate(zip(ring['points'], ring['points'][1:] + ring['points'][:1])) if not ring['party'][e] and a != b]
        self.tree = STRtree([w[3] for w in self.free])

    def spot(self, p, reach):
        """The house and the place on its nearest free wall, or nothing within reach"""
        if not self.free: return None, None
        k, ring, edge, line = self.free[int(self.tree.nearest(p))]
        return (k, dict(ring=ring, edge=edge, at=r2(line.project(p)))) if line.distance(p) < reach else (None, None)

    def end(self, k, p, line, half):
        """Where a passage cuts the wall, or nothing where it does not fit"""
        _, ring, edge, wall = min((w for w in self.free if w[0] == k), key=lambda w: w[3].distance(p), default=(0, 0, 0, None))
        if wall is None: return None
        (x0, z0), (x1, z1) = wall.coords; (a0, c0), (a1, c1) = line.coords[0], line.coords[-1]
        lean = abs((x1 - x0) * (c1 - c0) - (z1 - z0) * (a1 - a0)) / wall.length / line.length
        if wall.distance(p) > 1.2 or lean < .6: return None
        middle, reach = wall.project(p), half / lean
        if middle - reach < .3 or middle + reach > wall.length - .3: return None
        return dict(ring=ring, edge=edge, at=[r2(middle - reach), r2(middle + reach)])

def add_doors(place, osm, buildings):
    walls, words = Walls(buildings), place.rules['shopWords']
    areas = [(Point(shape.representative_point()), t, shape) for _, shape, t in osm.areas if is_shop(t) and 'building' in t]
    for _, p, t in osm.nodes:
        if t.get('railway') or not place.world.contains(p): continue
        if t.get('entrance') not in (None, 'no', 'emergency', 'garage'):
            k, spot = walls.spot(p, 1.5)
            if k is not None: buildings[k]['doors'].append(dict(**spot, main=t['entrance'] != 'yes'))
        if is_shop(t) and (number(t.get('level'), 0) or 0) == 0:
            k, spot = walls.spot(p, 9)
            if k is not None: buildings[k]['shops'].append(shop(spot, t, words))
    # a whole house that is a shop has it on its longest wall to the street
    for _, t, shape in areas:
        found = [w for w in walls.free if shape.buffer(.3).contains(w[3]) and not buildings[w[0]]['shops']]
        if not found: continue
        k, ring, edge, line = max(found, key=lambda w: w[3].length * (1 + buildings[w[0]]['rings'][w[1]]['street'][w[2]]))
        if line.length > 3: buildings[k]['shops'].append(shop(dict(ring=ring, edge=edge, at=r2(line.length / 2)), t, words))
    for b in buildings:
        design = place.corrections('facade-designs', {}); own = design.get('buildings', design).get(str(b['id']), {})
        b['doors'] += [dict(ring=0, edge=d['edge'], at=d['at'], main=d.get('main', False)) for d in own.get('doors', [])]
        b['shops'] += [dict(ring=0, edge=s['edge'], at=s['at'], name=s['name'], kind=s.get('kind', 'other')) for s in own.get('shops', [])]
    return walls

def is_shop(t): return bool(t.get('shop') and t['shop'] != 'vacant' or t.get('craft') or t.get('amenity') in trades)

def shop(spot, t, words):
    """Signs name the trade; names from photos come with the sign files"""
    kind = t.get('shop') or t.get('craft') or t['amenity']
    return dict(**spot, name=words.get(kind, words['other']), kind=kind)

def ways_through(net, walls, buildings, footprints):
    """(passages, their floors); positions are mapped, widths and heights are estimates"""
    passages, floors, failed = [], [], 0
    for _, line, t in net.passages:
        on_foot = t['highway'] in foot_kinds
        half, height = (3.0 if on_foot else 4.2) / 2, number(t.get('maxheight')) or (3.0 if on_foot else 3.7)
        whole = max(range(len(footprints)), key=lambda k: footprints[k].intersection(line).length, default=None)
        if whole is None or footprints[whole].intersection(line).length < 1: continue
        inside = footprints[whole].intersection(line)
        inside = max(getattr(inside, 'geoms', [inside]), key=lambda g: g.length)
        if inside.length < 2: continue
        straight = LineString([inside.coords[0], inside.coords[-1]])
        ends = [walls.end(whole, Point(p), straight, half) for p in straight.coords]
        # a way that turns inside the house cannot be opened as one straight tunnel
        if None in ends or ends[0]['edge'] == ends[1]['edge'] or inside.length > 1.15 * straight.length: failed += 1; continue
        if any(o['building'] == whole and any(e['edge'] == f['edge'] and e['at'][0] < f['at'][1] + .3 and f['at'][0] < e['at'][1] + .3 for e in o['ends'] for f in ends) for o in passages): failed += 1; continue
        passages.append(dict(building=whole, height=min(height, buildings[whole]['height'] - .6), arched=False, ends=ends))
        floors.append(straight.buffer(half + .1, cap_style='flat'))
    if failed: print(f'{failed} of {len(net.passages)} ways through houses do not run straight from wall to wall and stay closed')
    return passages, floors
