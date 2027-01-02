"""Yards rebuilt from photos (data/reference/yards.json) for bake-area.py and bake-parked-cars.py. Every function takes all yards, so another yard only needs data:
asphalt, lawns (where the map or the rules have asphalt), paving (strips with a width), plazas (round paving at a point; rings are [radius, tone] from the outside in, red also stands for the rubber of playgrounds), parkingGaps (strips with a width through a row of parked cars that stay free to walk), footways (asphalt with a kerb of their own towards the lawn on its left) and parking are ground; noKerb are edges without a kerb; plainKerbs are circles without yellow and green paint; noParking keeps the ruled cars away; sunkKerbs are kerbs level with the asphalt;
zebras are bars on service roads, which get none by rule; wrongFences and guessedPlaygrounds are OSM ways that the photos contradict, and such a playground has no bare ground either, wrongBars are points on mapped bars; cracks, patches and covers lie on the asphalt; bay and height of a fence, the kerb of a footway and the kind of a lamp (else slim) are optional; lines are white bay lines from [x, z] to [x, z]; cables hang from [x, z, height] to [x, z, height];
wrongDetails and wrongLamps are points; bareGround is where only the listed trees stand; trees are [kind, x, z, height, crown radius]."""
import json, math, os
import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from street_objects import add, footprint, sizes, turned_to

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../data/reference/yards.json'), encoding='utf8') as f: yards = json.load(f)['yards']

def listed(field): return [entry for yard in yards for entry in yard.get(field, [])]

def yard_asphalt(): return unary_union([Polygon(points) for points in listed('asphalt')])

def yard_lawns(): return unary_union([Polygon(points) for points in listed('lawns')])

def with_yards(drive):
    """The mapped asphalt joined with that of the yards; slivers between them close, everything farther away stays as it is"""
    near = yard_asphalt().buffer(2); joined = unary_union([drive, yard_asphalt()])
    return unary_union([joined, joined.intersection(near).buffer(.3).buffer(-.3)]).difference(yard_lawns())

def yard_paving(): return [LineString(p['points']).buffer(p['width'] / 2, cap_style='flat') for p in listed('paving')] + [Point(p['at']).buffer(p['rings'][0][0]) for p in listed('plazas')]

# green in the kinds map, see bake-area.py
tones = dict(warm=128, brown=190, red=255)

def paving_tones(): return [(tones[tone], Point(p['at']).buffer(radius)) for p in listed('plazas') for radius, tone in p['rings']]

def parking_gaps(): return unary_union([LineString(p['points']).buffer(p['width'] / 2, cap_style='flat') for p in listed('parkingGaps')])

def yard_parking(): return [(Polygon(p['outline']), {k: v for k, v in p.items() if k != 'outline'}) for p in listed('parking')]

def without_kerb(): return [LineString(points).buffer(1.6, cap_style='flat') for points in listed('noKerb')]

def yard_footways(): return [Polygon(f['outline']) for f in listed('footways')]

def footway_kerbs(): return [f['kerb'] for f in listed('footways') if 'kerb' in f]

def no_parking(): return [Polygon(points) for points in listed('noParking')]

def zebra_marks():
    """Bay lines, then the zebras: white and yellow bars in turn, from the middle of the first to the middle of the last"""
    marks = [[round((ax + bx) / 2, 2), round((az + bz) / 2, 2), round((bx - ax) / math.dist((ax, az), (bx, bz)), 3), round((bz - az) / math.dist((ax, az), (bx, bz)), 3), round(math.dist((ax, az), (bx, bz)), 2), .1] for (ax, az), (bx, bz) in listed('lines')]
    for zebra in listed('zebras'):
        (ax, az), (bx, bz), (dx, dz), count = zebra['from'], zebra['to'], zebra['along'], zebra['bars']
        width = round(abs((bx - ax) * dz - (bz - az) * dx) / (count - 1), 2)
        for k in range(count):
            t = k / (count - 1); marks.append([round(ax + (bx - ax) * t, 2), round(az + (bz - az) * t, 2), dx, dz, zebra['barLength'], width] + [1] * (k % 2))
    return marks

def in_pieces(points):
    """Pieces of about a metre along a line as [x, z, angle]"""
    line = LineString(points); count = max(round(line.length), 1); found = []
    for k in range(count):
        a, b = line.interpolate(k / count, normalized=True), line.interpolate((k + 1) / count, normalized=True); found.append([round((a.x + b.x) / 2, 2), round((a.y + b.y) / 2, 2), round(math.atan2(b.x - a.x, b.y - a.y), 3)])
    return found

def furnish(ways, barriers, objects, solids, details, signs):
    """Take what the photos contradict out of the lists and put in what they show"""
    shapes = {i: LineString(points) for i, points, _ in ways if i in {*listed('wrongFences'), *listed('guessedPlaygrounds')}}
    wrong_details = [Point(p).buffer(1) for p in listed('wrongDetails')]
    fences, playgrounds = [shapes[i] for i in listed('wrongFences')], [Polygon(shapes[i]) for i in listed('guessedPlaygrounds')]
    # another mapped fence may run along the same line; those get plain bars
    barriers[:] = [b for b in barriers if b['kind'] == 'bars' or not any(fence.buffer(.1).contains(LineString(b['points'])) for fence in fences)]
    barriers[:] = [b for b in barriers if b['kind'] != 'bars' or not any(LineString(b['points']).distance(Point(p)) < .5 for p in listed('wrongBars'))]
    objects[:] = [o for o in objects if not any(p.contains(Point(o[1], o[2])) for p in playgrounds)]
    details[:] = [d for d in details if not any(p.contains(Point(d[1], d[2])) for p in wrong_details)]
    solids[:] = [s for s in solids if not any(p.contains(Polygon(s).centroid) for p in playgrounds + wrong_details)]
    barriers += [dict(b, onDeck=0) for b in listed('barriers')]
    for o in listed('objects'):
        width, depth, blocks = sizes[o['kind']]; angle = turned_to(o['facing'])
        if blocks == 'open': raise ValueError(f"{o['kind']} needs open walls, which yards do not support")
        add(o['kind'], o['x'], o['z'], angle, footprint(o['x'], o['z'], angle, width, depth), blocks, objects, solids, [])
    details += [['manhole', x, z, 0] for x, z in listed('covers')] + [['crack', *piece] for points in listed('cracks') for piece in in_pieces(points)] + [['sunk-kerb', *piece] for points in listed('sunkKerbs') for piece in in_pieces(points)] + [['patch', x, z, round(turned_to(heading), 3)] for x, z, heading in listed('patches')]
    signs += [[kind, x, z, round(turned_to(heading), 3)] for kind, x, z, heading in listed('signs')]

def plant(trees):
    """Clear the trees that the rules put on asphalt, on ground seen bare or on top of a seen tree, then plant the seen ones"""
    clear = unary_union([yard_asphalt().buffer(.5), *yard_paving(), *[Polygon(points) for points in listed('bareGround') + listed('lawns')], *[Point(x, z).buffer(min(.25 * h, 4)) for kind, x, z, h, _ in listed('trees') if kind != 'shrub']])
    shapely.prepare(clear)
    trees[:] = [t for t in trees if not clear.contains(Point(t[1], t[2]))] + [[kind, x, z, h, radius, 1] for kind, x, z, h, radius in listed('trees')]

def light(lamps):
    lamps[:] = [l for l in lamps if not yard_asphalt().buffer(.3).contains(Point(l[0], l[1])) and all(math.dist(l[:2], p) > 3 for p in listed('wrongLamps'))] + [[x, z, round(turned_to(heading), 3), kind[0] if kind else 'slim', 0] for x, z, heading, *kind in listed('lamps')]
