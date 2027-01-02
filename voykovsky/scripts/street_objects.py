"""Street objects for bake-area.py: which barrier, lamp or object stands where. Hand-placed ones come from data/reference/street-objects.json."""
import json, math
import numpy as np, shapely
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import nearest_points, unary_union
from street_bridges import beside_tram, bridge_length, cos_road, crown_east, deck_west, edge_half, footway_half, footway_offsets, middle_of_avenue, road_half, stair_half, stair_landing, stair_line, stairs, station, table, tram_axis, tram_line, tram_spot, west_crown

# what photos show for each mapped fence and wall; the others get plain bars
barrier_kinds = {52646988: 'park', 69855690: 'institution', 87171525: 'whitewashed', 1436115243: 'whitewashed', 100649065: 'concrete', 248890918: 'balustrade', 1418274615: 'panels', 178941074: 'pavement', 451109842: 'pavement',
                 161024687: 'mesh', 451113091: 'cage', 714385846: 'mesh', 733117110: 'mesh', 312131694: 'mesh', 161024737: 'low', 162174678: 'low', 1277939866: 'pavement'}
# mapped lines without a tag that photos show as a fence or wall: the white wall goes on up to the green fence (1296690294117334, 916755545535361)
untagged_barriers = {1436115243}
# this outline is a metro pavilion, not a wall
not_barriers = {484971181}
# kiosks and toilets that are modelled as objects; 0 stands for the ones mapped as a point
kiosk_buildings = {0, 531822851, 312131697, 1092721253}
# width, depth and what stops a walker: a closed box, a round basin, three walls, a thin post or nothing
# the fountain is drawn from src/world/street/fountain-shape.ts; its width here is twice the radius there
sizes = {'flower-fountain': (5.2, 5.2, 'round'), 'pergola': (3, 5, 'none'), 'waste-yard': (8.2, 4.2, 'box'), 'tram-shelter': (4, 1.5, 'open'), 'glass-shelter': (4, 1.7, 'open'), 'bus-shelter': (4, 1.5, 'open'), 'arched-shelter': (4, 1.5, 'open'), 'helsinki-shelter': (4, 1.5, 'open'), 'kiosk': (3.4, 3, 'box'), 'press-kiosk': (3.4, 3, 'box'), 'ticket-kiosk': (2.6, 2.6, 'box'), 'toilet': (3.2, 2.4, 'box'), 'waste-shelter': (6, 2.5, 'open'), 'garage': (9.6, 6, 'box'),
         'advert-column': (1.4, 1.4, 'box'), 'billboard': (.6, .6, 'post'), 'billboard-led': (.6, .6, 'post'), 'city-panel': (1.4, .3, 'box'), 'sign-board': (.3, .3, 'post'), 'direction-board': (.4, .4, 'post'), 'bin': (.4, .4, 'post'), 'park-bin': (.4, .4, 'post'), 'stele': (1.2, .5, 'box'), 'cabinet': (1, .5, 'box'), 'recycling': (1.5, 1.2, 'box'),
         'island-post': (1, 1, 'post'), 'gate-pillar': (.8, .8, 'box'), 'warrior': (2.4, 2.4, 'box'), 'warrior-mirrored': (2.4, 2.4, 'box'), 'winged': (3, 3, 'box'), 'bust': (5.2, 5.2, 'box'), 'mushroom': (.6, .6, 'post'), 'deer': (1.4, .6, 'box'),
         'slide': (1, 3.4, 'box'), 'swing': (3, .4, 'box'), 'carousel': (1.8, 1.8, 'box'), 'toy-train': (2.6, 1.3, 'box'), 'bars': (2.6, .2, 'box'), 'flower-bed': (5, 5, 'none'), 'bike-stand': (2, .6, 'box'),
         'white-bench': (1.9, .7, 'box'), 'spring-rocker': (.9, .4, 'box'), 'play-house': (2, 1.6, 'box'), 'play-roof': (1.6, 1.2, 'box'), 'play-column': (.4, .4, 'post'), 'log-sandbox': (4.4, 4.4, 'none'), 'play-edging': (6, .3, 'none'), 'play-towers': (8, 3.4, 'box'), 'climbing-frame': (4.2, .3, 'box'),
         'vent-column': (.6, .6, 'box'), 'green-block': (1.2, .6, 'box'), 'stone-sphere': (.6, .6, 'post'), 'half-sphere': (.5, .5, 'post'), 'swing-bin': (.6, .5, 'box'), 'notice': (.3, .1, 'none'), 'wire-pole': (.32, .32, 'post'), 'trunk-wrap': (.2, .2, 'none'), 'striped-post': (.12, .12, 'post'), 'lime-foot': (.3, .3, 'none'),
         # an old German town square, see src/world/street/add-square-item.ts; the poets measure their lowest step
         'slat-bench': (2, .75, 'box'), 'iron-bollard': (.22, .22, 'post'), 'tree-grate': (1.5, 1.5, 'none'), 'litfass-column': (1.5, 1.5, 'round'), 'bike-rack': (3.2, 1.8, 'box'), 'cafe-table': (1.9, 1.9, 'box'), 'planter': (.9, .6, 'box'), 'post-bin': (.45, .45, 'post'), 'stone-fountain': (3, 3, 'round'), 'menu-board': (.7, .6, 'box'), 'name-post': (.08, .08, 'post'), 'poets': (6.6, 5.7, 'box'),
         # the middle of Moscow, see src/world/street/add-moscow-item.ts
         'granite-post': (.42, .42, 'post'), 'granite-stub': (.38, .38, 'post'), 'granite-tub': (2.5, 1.2, 'box'), 'parking-terminal': (.4, .3, 'box'), 'square-bin': (.44, .44, 'post'), 'antenna-mast': (.4, .4, 'post'), 'trunk-cage': (.9, .9, 'post'), 'granite-bed': (5, 2.2, 'box'), 'concrete-bench': (2.8, .7, 'box'), 'map-stele': (.8, .4, 'box'), 'chain-post': (.3, .3, 'post'), 'light-strings': (.1, .1, 'none'), 'slat-seat': (2.9, 1.5, 'box'), 'granite-step': (2.9, 1.9, 'box'), 'ring-post': (.14, .14, 'post'), 'side-parasol': (.3, .3, 'none'), 'signal-arm': (.24, .24, 'post'), 'signal-plates': (.1, .1, 'none'), 'fir-tub': (.48, .48, 'box'), 'flower-door': (3.4, .5, 'none'), 'tulip-tub': (1, .64, 'box')}
bank_edge = edge_half / cos_road - .3
# where the bank fence on the east opens for the stairs, by z
stairs_gap = 218.4, 221.7

def east_railing(z): return table(footway_offsets, z) + footway_half + .1
def east_fence(z): return crown_east(z) - .3

def street_objects(listed, avoid, play, targets):
    """Objects as [kind, x, z, angle], the closed outlines and the open walls that stop a walker, and one shape around them all"""
    objects, outlines, screens, shapes = [], [], [], []
    for o in listed['objects']:
        x, z = o['x'], o['z']; width, depth, blocks = sizes[o['kind']]
        if 'facing' in o: angle = turned_to(o['facing'])
        else:
            p = nearest_points(targets[o.get('towards', 'road')], Point(x, z))[0]; angle = math.atan2(p.x - x, p.y - z)
        shape = footprint(x, z, angle, width, depth)
        if not o.get('isFixed') and avoid.intersects(shape):
            x, z = free_spot(x, z, angle, width, depth, unary_union([avoid, *shapes]), o); shape = footprint(x, z, angle, width, depth)
        add(o['kind'], x, z, angle, shape, blocks, objects, outlines, screens); shapes.append(shape.buffer(4 if o['kind'] == 'bust' else .3))
        if 'design' in o: objects[-1].append(o['design'])
    # nobody photographed the equipment closely, so each mapped playground gets a simple guessed set
    for k, ground in enumerate(play):
        spot = ground.representative_point(); kinds = ('slide', 'swing', 'carousel', 'toy-train', 'bars')
        for n in range(min(int(ground.area / 45), 5)):
            turn = n * 2.4 + k; reach = 0 if n == 0 else 5.5
            x, z = spot.x + math.cos(turn) * reach, spot.y + math.sin(turn) * reach; kind = kinds[(n + k) % 5]; width, depth, blocks = sizes[kind]
            shape = footprint(x, z, turn, width, depth)
            if ground.contains(shape) and not any(s.distance(shape) < 1.2 for s in shapes): add(kind, x, z, turn, shape, blocks, objects, outlines, screens); shapes.append(shape.buffer(.3))
    return objects, outlines, screens, unary_union(shapes)

def add(kind, x, z, angle, shape, blocks, objects, outlines, screens):
    objects.append([kind, round(x, 2), round(z, 2), round(angle, 3)])
    if blocks == 'round': shape = shape.centroid.buffer(math.dist(*shape.exterior.coords[:2]) / 2, quad_segs=4)
    ring = [[round(a, 2), round(b, 2)] for a, b in list(shape.exterior.coords)[:-1]]
    if blocks in ('box', 'post', 'round'): outlines.append(ring)
    if blocks == 'open': screens.append([ring[3], ring[0], ring[1], ring[2]])

def turned_to(heading):
    h = math.radians(heading); return math.atan2(math.sin(h), -math.cos(h))
def footprint(x, z, angle, width, depth):
    """Corners front left to front right, over the back: the front looks along the angle"""
    c, s = math.cos(angle), math.sin(angle)
    return Polygon([(x + a * c + b * s, z - a * s + b * c) for a, b in ((-width / 2, -depth / 2), (width / 2, -depth / 2), (width / 2, depth / 2), (-width / 2, depth / 2))])
def free_spot(x, z, angle, width, depth, avoid, o):
    for reach in np.arange(.5, 9, .5):
        for turn in np.arange(0, 2 * math.pi, math.pi / 8):
            spot = x + math.cos(turn) * reach, z + math.sin(turn) * reach
            if not avoid.intersects(footprint(*spot, angle, width, depth)): return spot
    raise ValueError(f'no room for {o}')

def side_rails():
    """Guard rail between the through lanes and the side carriageway on the park side: it goes on past the camera of photo 1513600923299534 and has ended in 2090786318455871. The strips on the west side have a kerb and grass, no rail (519732602720807, 345696543772483, 822060268681758)"""
    return [dict(kind='guardrail', points=[beside_avenue(z, 7.25) for z in range(-92, -304, -8)], onDeck=0)]

def beside_avenue(z, offset):
    """Point on the park side of the northbound avenue, where the map lets the through lanes and the side carriageway touch (photo 2567070303730619)"""
    x = -241.1 + (z + 67.5) * .4508
    return [round(x + .9116 * offset, 2), round(z - .411 * offset, 2)]

def strip_middle(p, d, w, drive):
    """Middle of a strip up to 7 m wide between a carriageway and the next asphalt on its right"""
    ray = LineString([(p.x - d[1] * (w / 2 + .3), p.y + d[0] * (w / 2 + .3)), (p.x - d[1] * (w / 2 + 8.5), p.y + d[0] * (w / 2 + 8.5))])
    free = [g for g in parts(ray.difference(drive)) if g.distance(Point(ray.coords[0])) < .6]
    if not free or not 1 < free[0].length < 7: return None
    m = free[0].interpolate(.5, normalized=True); return m.x, m.y

def street_lamps(roads, ways, drive, solid, decked, world, park):
    """Lamps as [x, z, angle to the road, kind, stands on a deck]; the kinds are seen in photos, the spacing is a guess"""
    lamps = []
    def add_lamp(p, q, kind, gap, is_high=False):
        on_deck = int(decked.intersects(q))
        if world.contains(q) and is_high >= on_deck and not solid.intersects(q.buffer(.25)) and all(math.hypot(q.x - l[0], q.y - l[1]) > gap * .55 for l in lamps):
            lamps.append([round(q.x, 2), round(q.y, 2), round(math.atan2(p.x - q.x, p.y - q.y), 3), kind, on_deck])
    for line, w, _, h, _ in sorted(roads, key=lambda r: r[3] != 'primary'):
        # photo 867794307169617: here the masts stand on the south side
        if h == 'tertiary' and line.distance(Point(-300, 240.7)) < 2 and line.coords[0][0] > line.coords[-1][0]: line = line.reverse()
        # photo 4551850628166461: here they stand on the north side
        if h == 'secondary' and line.distance(Point(300, 232)) < 8 and line.coords[0][0] < line.coords[-1][0]: line = line.reverse()
        # the masts of this side carriageway stand between it and the through lanes
        if h == 'service' or h == 'secondary' and line.distance(Point(-285, -197)) < 6: continue
        for s in np.arange(15, line.length, 33 if h == 'primary' else 30):
            p, d = at(line, s); spot = strip_middle(p, d, w, drive) if h == 'primary' else None
            q = Point(spot) if spot else Point(p.x - d[1] * (w / 2 + .8), p.y + d[0] * (w / 2 + .8))
            kind = 'triple' if spot else 'double' if h == 'primary' else 'twin' if p.x < -150 and 200 < p.y < 285 and h in ('secondary', 'tertiary') else 'single'
            add_lamp(p, q, kind, 30, h == 'primary')
    for side in (-1, 1):
        for z in (258, 291, 324): x = middle_of_avenue(z); add_lamp(Point(x, z), Point(x + side * (road_half + .7) / cos_road, z), 'double', 30, True)
    for z in range(-100, -262, -32):
        x, y = beside_avenue(z, 7.7); lamps.append([x, y, round(math.atan2(-.9116, .411), 3), 'triple', 0])
    # the one before the wing wall in photo 548904689620181
    add_lamp(Point(-68, 262), Point(-71.5, 254.3), 'single', 8)
    # on the mast at the tram stop, and farther north behind the kiosk (456602712075093, 112972284166235)
    for x, z in ((-65.5, -61), (-78, -87)): add_lamp(Point(x + 9.2, z - 4), Point(x, z), 'single', 8)
    for _, points, t in ways:
        if t.get('highway') not in ('footway', 'pedestrian') or t.get('lit') != 'yes' or t.get('footway') == 'crossing' or t.get('bridge') == 'yes': continue
        line = LineString(points)
        for s in np.arange(12, line.length, 24):
            p, d = at(line, s); q = Point(p.x - d[1] * 1.9, p.y + d[0] * 1.9)
            kind = 'bell' if park.contains(q) else 'bent' if q.x < -300 and -60 < q.y < 40 else 'slim'
            add_lamp(p, q, kind, 24)
    return lamps

def pavilions_of(listed, buildings):
    """Metro entrances as [outline, index of the front edge, number, roof colour], and which plain building boxes they replace"""
    found, replaced = [], [k for k, b in enumerate(buildings) if b['id'] in kiosk_buildings]
    for p in listed['pavilions']['entrances']:
        ring = p.get('outline')
        if not ring:
            k = next(k for k, b in enumerate(buildings) if b['id'] == p['building']); replaced.append(k); ring = buildings[k]['rings'][0]['points']
        edges = [LineString([a, b]) for a, b in zip(ring, ring[1:] + ring[:1])]
        found.append(dict(outline=ring, front=min(range(len(edges)), key=lambda k: edges[k].distance(Point(p['front']))), number=p['number'], roof=p['roof']))
    return found, replaced

def bridge_barriers():
    """Railings, stone parapets and the steel barrier on the avenue bridge and its banks"""
    def along(side, *zs): return [[round(middle_of_avenue(z) + side * bank_edge, 2), z] for z in zs]
    def rail(kind, points): return dict(kind=kind, points=points, onDeck=1)
    # the west stairs reach the pavement between the railing and the parapet
    found = [rail('bridge', along(1, 345, 320, 300, 280, 254.9, 234)), rail('parapet', along(1, 233.6, 225, 215, 203)),
             rail('bridge', along(-1, 345, 320, 300, 280, 254.9, 241.4)), rail('parapet', along(-1, 237.9, 225, 215, 203)),
             rail('guardrail', [[round(middle_of_avenue(z), 2), z] for z in (345, 320, 300, 280, 254.9, 248)])]
    # photos 736605917006496 and 198690105244472: cast iron with ovals between white end posts, broken by a pole in the middle of the bridge
    start, end = station(251), bridge_length - .5
    for offset in (.15 - deck_west, east_railing): found += [rail('oval-railing', tram_line(offset, start, end)), rail('end-posts', tram_line(offset, start - 2.6, start))]
    # photo 5844944695547457: a solid parapet on the open side of the west stairs and round their landing; the handrail along the wing wall is a guess
    inner, outer = stair_half[444071743] - .25, .2 - stair_half[444071743]
    corner = stair_line(outer)[-1]
    found += [rail('parapet', [*stair_line(outer), [round(corner[0] + (inner - outer) / cos_road, 2), corner[1]]]), rail('handrail', stair_line(inner, .3, 19.6 - stair_landing))]
    steel = LineString(stairs[358536192])
    return found + [rail('handrail', [[round(x, 2), round(z, 2)] for x, z in shapely.segmentize(steel.offset_curve(side), 2).coords]) for side in (-1.35, 1.35)]

def track_rail(rails, gaps):
    """Low rail between the tram bed and the road on the tram street (photo 968823457206624 from 2016)"""
    south = max((l for l, k in rails if k == 'tram' and l.length > 450), key=lambda l: l.interpolate(l.project(Point(100, -200))).y)
    line = south.offset_curve(3.4 if south.coords[0][0] < south.coords[-1][0] else -3.4).intersection(box(-20, -345, 400, -120)).difference(gaps)
    return [dict(kind='low', points=[[round(x, 2), round(z, 2)] for x, z in l.coords], onDeck=0) for l in parts(line) if l.length > 4]

def tram_masts(rails, paved, world):
    """Masts as [x, z, x and z of the wire], on the ground beside the tram bed and never in asphalt or between tracks; the spacing is a guess"""
    trams = [l for l, k in rails if k == 'tram']; every = unary_union(trams)
    # seen on the asphalt of the tram stop (3957477011015295)
    masts = [[-65.5, -61, -61, -63]]
    for line in trams:
        for s in np.arange(14, line.length, 32):
            p, d = at(line, s)
            if not world.contains(p) or any(math.hypot(p.x - m[2], p.y - m[3]) < 20 for m in masts): continue
            spots = ((reach, Point(p.x - d[1] * reach * side, p.y + d[0] * reach * side)) for reach in np.arange(2.5, 11, .5) for side in (1, -1))
            spot = next((q for reach, q in spots if every.distance(q) > min(reach, 2.4) - .1 and not paved.intersects(q.buffer(.3))), None)
            if spot: masts.append([round(v, 2) for v in (spot.x, spot.y, p.x, p.y)])
    return masts

def stop_zigzags(trams):
    """Yellow zigzag lines on both sides of the tracks at the stop, as marks (166877735349166, 156782536292474)"""
    dx, dz = .4024, .9155; marks = []
    for side, outer in ((-1, min), (1, max)):
        corners = []
        for k in range(12):
            z = -65.6 + 2.5 * k; x = outer(shapely.get_coordinates(trams.intersection(LineString([(-90, z), (-20, z)])))[:, 0]); reach = side * (2.2 + 1.6 * (k % 2))
            corners.append((x + dz * reach, z - dx * reach))
        for (ax, az), (bx, bz) in zip(corners, corners[1:]):
            length = math.hypot(bx - ax, bz - az); marks.append([round((ax + bx) / 2, 2), round((az + bz) / 2, 2), round((bx - ax) / length, 3), round((bz - az) / length, 3), round(length + .08, 2), .12, 1])
    return marks

def tram_fence():
    """Low green bar fences along both edges of the tram bank, from the crossing to the bridge (photos 736605917006496, 234483818539290)"""
    runs = [(.3 - west_crown, 97, 248.4), (east_fence, 97, stairs_gap[0]), (east_fence, stairs_gap[1], 248.4)]
    return [dict(kind='green-bars', points=tram_line(offset, station(first), station(last), 5), onDeck=0) for offset, first, last in runs]

def tram_bank_masts():
    """Poles on the west side of the bank and on both sides of the bridge; which side carries which wire is a guess"""
    spots = [(-4.1, z, -1.5) for z in (127, 157, 187, 217, 243)] + [(.15 - deck_west, 285, -1.8), (5.6, 285, 1.8)]
    return [[round(v, 2) for v in (*tram_spot(station(z), offset), *tram_spot(station(z), wire))] for offset, z, wire in spots]

def off_tram_bank(trees):
    """Trees that would stand on the tracks, the footway or the stairs of the tram bank, moved onto its slopes"""
    flight = LineString(stairs[358536192])
    return [[t[0], *beside_bank(t[1], t[2], flight), *t[3:]] for t in trees]

def beside_bank(x, z, flight):
    s, off, near_z = beside_tram(x, z)
    # behind the bridge only the footway is wider than the room that the map leaves between the trees
    if bridge_length < s < tram_axis.project(Point(35, 336.7)) and 0 < off < 7.8: return tuple(round(v, 2) for v in tram_spot(s, 7.8))
    if not 92 < near_z < 262: return x, z
    x, z = (round(v, 2) for v in tram_spot(s, max(off, crown_east(near_z) + .7) if off > 0 else min(off, -west_crown - .6))) if -west_crown - .6 < off < crown_east(near_z) + .7 else (x, z)
    return (x, round(z + 3.6, 2)) if flight.distance(Point(x, z)) < 2.4 else (x, z)

def bank_shrubs(rng, avoid):
    """Dense bushes on the slopes of the tram bank and beside the abutment, seen in every photo; each single place is a guess"""
    found = []
    for z in np.arange(98, 256, .9).tolist():
        for side in (-1, 1):
            edge = crown_east(z) if side > 0 else west_crown; share = .3 if z < 150 else .55 if z < 205 else .8
            if rng.random() > share: continue
            x, y = tram_spot(station(z), side * (edge + rng.uniform(1.2, 4 if z < 205 else 9)))
            h = rng.uniform(1.1, 2.6)
            # west of the track the hill with the playground is open lawn (photos 754059171939619, 4659504927398986)
            if side < 0 and 135 < z < 200: continue
            if avoid.distance(Point(x, y)) > .5 * h and all(math.hypot(x - t[1], y - t[2]) > .9 for t in found): found.append(['shrub', round(x, 2), round(y, 2), round(h, 2), round(.55 * h, 2), 1])
    return found

def at(line, s):
    a, b = line.interpolate(max(s - .3, 0)), line.interpolate(min(s + .3, line.length)); d = math.hypot(b.x - a.x, b.y - a.y) or 1
    return line.interpolate(s), ((b.x - a.x) / d, (b.y - a.y) / d)
def parts(g): return [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'LineString' and not p.is_empty]
