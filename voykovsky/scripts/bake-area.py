"""Turn data/raw (OSM, canopy, terrain) and data/reference (facades, heights, trees) into public/data; run: python scripts/bake-area.py [--out folder] [--facades file]"""
import argparse, colorsys, json, math, os, random, re
from collections import Counter
from pathlib import Path
import numpy as np, rasterio, shapely
from PIL import Image, ImageDraw
from rasterio.warp import transform
from scipy.ndimage import gaussian_filter, map_coordinates, maximum_filter, percentile_filter, distance_transform_edt
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union, linemerge
from shapely.strtree import STRtree
from added_asphalt import added_asphalt
from corner_moves import load_corner_moves, load_replaced_points, move_corners
from outbuildings import outbuilding
from street_bridges import decked, bridge_ends, columns, decks, lane_marks, masonry, on_ground, avenue_pavement, bank_cut, outline, rise_grid, side_road, tram_parts
from sports_grounds import infields, sports_grounds
from street_details import is_unseen, more_signs, street_details
from tree_feet import foot_outline
from yards import footway_kerbs, furnish, light, listed as from_yards, paving_tones, plant, with_yards, without_kerb, yard_footways, yard_lawns, yard_paving, zebra_marks
from street_objects import barrier_kinds, bridge_barriers, not_barriers, pavilions_of, side_rails, stop_zigzags, street_lamps, street_objects, track_rail, tram_bank_masts, bank_shrubs, off_tram_bank, tram_fence, tram_masts, untagged_barriers
from facade_details import add_facade_details
from fine_ground import fine_grounds
from ground_marks import load_marks, load_tops, lift_design, load_lifts
from photo_props import load_props, without_fences, without_gone
from facade_designs import building_keys, party_heights, split_footprint, wall_designs
from lift_ground import lift_ground

random.seed(7)
W, S, E, N = 37.497559, 55.814979, 37.507698, 55.819952
lon0, lat0 = (W + E) / 2, (S + N) / 2
kx, kz = 111320 * math.cos(math.radians(lat0)), 111320.0
half_x, half_z = 420, 380
here = os.path.dirname(os.path.abspath(__file__))
reference = os.path.join(here, '../data/reference')
options = argparse.ArgumentParser()
options.add_argument('--out', default=os.path.join(here, '../public/data'))
options.add_argument('--raw', default=os.path.join(here, '../data/raw'))
options.add_argument('--facades', default=os.path.join(reference, 'facades.json'))
options = options.parse_args()
raw = options.raw
out = options.out
os.makedirs(out, exist_ok=True)
world = box(-half_x, -half_z, half_x, half_z)

def local(p): return ((p['lon'] - lon0) * kx, -(p['lat'] - lat0) * kz)
def r2(v): return round(float(v), 2)
def num(v, d=None):
    try: return float(str(v).split(';')[0].replace('m', ''))
    except ValueError: return d

els = json.load(open(os.path.join(raw, 'osm-pad.json'), encoding='utf8'))['elements']
nodes = [(Point(local(e)), e.get('tags', {})) for e in els if e['type'] == 'node']
ways = [(e['id'], [local(p) for p in e['geometry'] if p], e.get('tags', {})) for e in els if e['type'] == 'way']
ways = [w for w in ways if len(w[1]) > 1]

def poly_of(pts):
    if len(pts) < 4 or pts[0] != pts[-1]: return None
    p = shapely.make_valid(Polygon(pts))
    return p if p.geom_type in ('Polygon', 'MultiPolygon') else None
areas = [(i, poly_of(p), t) for i, p, t in ways]
areas = [a for a in areas if a[1] is not None]
near = world.buffer(300)
for e in els:
    if e['type'] != 'relation' or e.get('tags', {}).get('type') != 'multipolygon': continue
    rings = {'outer': [], 'inner': []}
    for m in e['members']:
        g = [local(p) for p in m.get('geometry', []) if p]
        if len(g) > 1: rings['inner' if m['role'] == 'inner' else 'outer'].append(LineString(g))
    polys = [unary_union(list(polygonize(unary_union(rings[k])))) if rings[k] else Polygon() for k in ('outer', 'inner')]
    if not polys[0].is_empty: areas.append((e['id'], polys[0].difference(polys[1]), e['tags']))

# ---------- terrain: surface model -> ground (drop roofs/crowns with a low percentile, then smooth)
with rasterio.open(os.path.join(raw, 'terrain.tif')) as d: dsm, dt = d.read(1).astype(float), d.transform
ground = gaussian_filter(percentile_filter(dsm, 25, size=5), 1.3)
step = 10
gx, gz = np.meshgrid(np.arange(-half_x, half_x + 1, step), np.arange(-half_z, half_z + 1, step))
col, row = (gx / kx + lon0 - dt.c) / dt.a - .5, (lat0 - gz / kz - dt.f) / dt.e - .5
heights = map_coordinates(ground, [row, col], order=3, mode='nearest')
base = heights.min(); heights -= base
heights = lift_ground(heights, os.path.join(reference, 'ground-lift.json'), half_x, half_z, step)
own_kerbs, no_trees = load_marks(os.path.join(reference, 'ground-marks.json'))
def ground_at(x, z): return float(map_coordinates(heights, [[(z + half_z) / step], [(x + half_x) / step]], order=1, mode='nearest')[0])
bases = {int(i): base['y'] for i, base in json.loads(Path(reference, 'ground-lift.json').read_text('utf8')).get('bases', {}).items()} if os.path.exists(os.path.join(reference, 'ground-lift.json')) else {}
wall_tops = load_tops(os.path.join(reference, 'ground-marks.json'), ground_at)
bridge_decks, raised = decks(ground_at), bridge_ends(ways)
# the bed on the tram bank lies on the ground, so it covers nothing
deck_area = unary_union([outline(d) for d in bridge_decks if d['kind'] not in ('slabs', 'ballast', 'path')])

# ---------- roads and paths
defaults = dict(primary=14, primary_link=7, secondary=7, secondary_link=5, tertiary=7, tertiary_link=5, residential=6.5,
                living_street=6, unclassified=6, service=4.2, pedestrian=5, footway=2.4, path=1.6, cycleway=2.4, steps=2.6, track=3)
foot = {'footway', 'path', 'cycleway', 'steps', 'pedestrian', 'track'}
paving = {'paving_stones', 'sett', 'concrete:plates', 'paving_stones:lanes'}
loose = {'ground', 'dirt', 'gravel', 'fine_gravel', 'sand', 'earth', 'unpaved', 'compacted'}
drive, walk_asphalt, walk_paved, walk_dirt, foot_lines, roads, rails, high_rails = [], [], [], [], [], [], [], []
for i, pts, t in ways:
    if t.get('tunnel') in ('yes', 'building_passage') and t.get('highway') in foot or (num(t.get('layer'), 0) or 0) < 0: continue
    line = LineString(pts)
    if not line.intersects(world): continue
    # photo 304783617953452 shows smooth parallel tracks without this siding
    if i in (236632733, 1171450215): continue
    if t.get('railway') in ('tram', 'rail'): (high_rails if t.get('bridge') == 'yes' else rails).append((line, t['railway']))
    h = t.get('highway')
    if h not in defaults: continue
    line = on_ground(i, pts, t, raised)
    if line is None or not line.intersects(world): continue
    if line.geom_type != 'LineString': line = max(line.geoms, key=lambda l: l.intersection(world).length)
    if t.get('area') == 'yes' or (h == 'pedestrian' and pts[0] == pts[-1]):
        g = poly_of(pts)
        if g is not None: (walk_paved if t.get('surface') in paving else walk_asphalt).append(g)
        continue
    if i == 100651940: line = LineString([(138, -233), (133, -244), (107, -300), (97.5, -317), (92.2, -322.5), (66.2, -381.3), (34, -456)])  # close along the park fence (787352038593041)
    if i == 488482942: line = LineString([(-396, 10), (-358, -.5), (-322, -22)])  # the boulevard path as photo 134286138658282 shows it
    if i == 758903457: line = side_road(line)
    lanes = num(t.get('lanes'))
    w = 3.4 if i == 488482942 else 2.4 if i == 100651940 else num(t.get('width')) or (lanes * 3.4 + .6 if lanes and h not in foot else defaults[h])
    if h == 'service' and t.get('service') == 'parking_aisle': w = 6
    shape = line.buffer(w / 2, cap_style='round', join_style='round')
    # the round end of a road that carries on over a bridge would show under it
    if any((round(x, 1), round(z, 1)) in raised for x, z in (pts[0], pts[-1])): shape = shape.difference(decked)
    # on the tram bank the footway is drawn with straight edges on top, so its place in the mask stays narrower there
    if i == 100649064: bank = box(0, 91, 100, 300); shape = unary_union([line.difference(bank).buffer(w / 2), line.intersection(bank).buffer(.8)])
    # both end at the old corner of the road that moved east
    if i in (248890906, 358536191): shape = shape.difference(bank_cut())
    if h in foot:
        if t.get('footway') == 'crossing' or t.get('cycleway') == 'crossing': foot_lines.append(line); continue
        foot_lines.append(line)
        s = 'asphalt' if i == 100651940 else t.get('surface', 'asphalt')  # asphalt along the park fence (787352038593041)
        (walk_paved if s in paving else walk_dirt if s in loose else walk_asphalt).append(shape)
    else:
        drive.append(shape); roads.append((line, w, lanes, h, t))
# where the wheels of cars run, for snow and puddles
json.dump([dict(width=r2(w), lanes=max(int(lanes or 2), 1), points=[[r2(x), r2(z)] for x, z in line.coords]) for line, w, lanes, h, _ in roads if h != 'service' and line.length > 8], open(os.path.join(out, 'lanes.json'), 'w'), separators=(',', ':'))
for i, g, t in areas:
    if t.get('amenity') == 'parking' and t.get('parking') not in ('underground', 'multi-storey'): drive.append(g)
    if t.get('area:highway') in ('footway', 'pedestrian'): walk_paved.append(g)
# asphalt that photos show and the map lacks: beside the rails of the side street (373056524176954) and the parking by Волкова 3 (404659251092301)
drive += [Polygon(points) for points in added_asphalt.values()]
# rules with a random part keep working on the mapped asphalt, so that a new yard changes nothing elsewhere
mapped_drive = unary_union(drive).buffer(2).buffer(-2).difference(bank_cut()).intersection(world)
drive = with_yards(mapped_drive)
# what bake-car-ways.py needs: asphalt for cars, road lines, rails and the places where people cross
def rounded(points): return [[r2(x), r2(z)] for x, z in points]
baked = os.path.join(here, '../data/baked'); os.makedirs(baked, exist_ok=True)
json.dump(dict(
    drive=[[rounded(ring.coords) for ring in (p.exterior, *p.interiors)] for p in getattr(drive, 'geoms', [drive]) if p.geom_type == 'Polygon'],
    roads=[dict(kind=h, width=r2(w), lanes=lanes and int(lanes), isOneWay=t.get('oneway') == 'yes', service=t.get('service'), points=rounded(l.coords)) for l, w, lanes, h, t in roads],
    rails=[rounded(l.coords) for l, kind in rails if kind == 'tram'],
    crossings=[rounded(p) for _, p, t in ways if t.get('footway') == 'crossing' and LineString(p).intersects(world)],
    crossingPoints=[dict(at=rounded(g.coords)[0], hasSignals='traffic_signals' in (t.get('crossing'), t.get('crossing:signals')) or t.get('crossing:signals') == 'yes') for g, t in nodes if t.get('highway') == 'crossing' and g.within(world)],
    signals=[rounded(g.coords)[0] for g, t in nodes if t.get('highway') == 'traffic_signals' and g.within(world)],
), open(os.path.join(baked, 'drive.json'), 'w'), separators=(',', ':'))

# ---------- buildings
def style_of(t, levels):
    b, ref = t['building'] if 'building' in t else 'part', t.get('design:ref', '')
    if t.get('building:architecture') == 'stalinist_neoclassicism': return 'stalinist'
    if ref.startswith(('II-49', '1605', 'П-', 'П44')): return 'panel'
    if ref.startswith(('II-29', 'Башня', 'СМ', 'II-18', 'II-68')): return 'brick'
    if levels <= 2: return 'small'
    if b in ('school', 'kindergarten', 'university', 'office', 'public', 'retail', 'commercial'): return 'public'
    return 'brick' if t.get('building:material') in ('brick', None) else 'stalinist' if levels in (7, 8, 9) else 'panel'
palette = dict(beige='#cdbb9d', white='#dcd9d0', grey='#aaa79f', gray='#aaa79f', brown='#8d6c55', yellow='#d9c29a',
               red='#9d5a49', blue='#6f8fae', lightgrey='#b5b5b2', green='#7d9079', darkgreen='#3d5a43')
default_wall = dict(stalinist='#cfbfa3', panel='#c9c6bc', brick='#c7b79c', small='#c4bba8', public='#cdbf9f')
def colour(v, d): return v if v and v.startswith('#') else palette.get((v or '').lower(), d)
# what street photos show (data/reference/facades.json) wins over the rules; doubtful sightings are ignored
with open(options.facades, encoding='utf8') as f:
    photos = {int(i): p for i, p in json.load(f)['buildings'].items() if p['confidence'] != 'low'}
# these two carry the same tags (service, brick, 7 m, hipped) as 377298916, the only one of the three that a photo shows
for i in (483081943, 483081944): photos.setdefault(i, photos[377298916])
def mute(v):
    """Strong colours sampled in photos come out too vivid; hand-written designs are judged in the scene and stay as they are."""
    if not v: return ''
    h, l, s = colorsys.rgb_to_hls(*(int(v[k:k + 2], 16) / 255 for k in (1, 3, 5)))
    return '#' + ''.join(f'{round(c * 255):02x}' for c in colorsys.hls_to_rgb(h, l, s - max(s - .2, 0) * .5))
def look_of(p):
    """Details seen in photos; an empty value means not seen, so the style decides."""
    material, windows, note = (p.get(k, '') for k in ('material', 'windows', 'note'))
    word = re.search('brick|tile|panel|plaster|concrete|glass', material)
    skin = 'tile' if material.startswith('brick or tile') else {'concrete': 'plaster', 'glass': 'plaster'}.get(word[0], word[0]) if word else ''
    ribbon = 'windowBand' in p
    has_piers = re.search('piers|vertical fins', windows)
    loggias = p.get('balconies', '')
    return dict(skin=skin, base=mute(p.get('base')), baseLevels=2 if re.search('lower|2-3', note) else 1, plinth=mute(p.get('plinth')),
        yardWall=mute(p.get('yardWall')), yardBase=mute(p.get('yardBase')), crown=mute(p.get('upperStorey')), balcony=mute(p.get('balcony')), door=p.get('door', ''),
        windows='glazed' if material.startswith('glass') or 'and glass' in material and p.get('floors') == 1 or 'glazed ground floor' in material else 'strip' if 'one long strip' in windows else 'ribbon' if ribbon else 'dark' if 'windowFrame' in p or 'dark frames' in windows else '', band=p.get('windowBand', ''),
        pier=mute(p.get('strip')) or (mute(p['wall']) if has_piers else ''), seam=p['trim'] if 'seams' in note and 'trim' in p else '', recess=p.get('accent', ''),
        balconies='none' if loggias == 'none' else 'bands' if 'loggia bands' in loggias else '', hasBlankEnds='end wall' in material + note)
# floors counted in photos or registers win over the map tag; its heights are not used, the storey heights per style fit the photos better
with open(os.path.join(reference, 'building-heights.json'), encoding='utf8') as f:
    counted = {int(i): b['levels']['value'] for i, b in json.load(f)['buildings'].items() if b['levels']['value'] and b['footprint']}
# how the photographed facades are built up: patterns, belts, parts of different height
with open(os.path.join(reference, 'facade-designs.json'), encoding='utf8') as f: designs = {int(i): d for i, d in json.load(f)['buildings'].items()}
with open(os.path.join(reference, 'outbuildings.json'), encoding='utf8') as f: outbuildings = {int(i): o for i, o in json.load(f)['buildings'].items()}
cands = []
for i, g, t in areas:
    if ('building' in t or 'building:part' in t) and not (t.get('disused') == 'yes' or t.get('building') in ('roof', 'construction', 'no')) and g.intersects(world):
        cands.append((i, g, t, counted.get(i) or num(t.get('building:levels'), None)))
replaced_points = load_replaced_points(reference)
for i, by in load_lifts(os.path.join(reference, 'facade-lift.json')).items(): lift_design(designs[i], by)
for p, t in nodes:
    if t.get('building') and world.contains(p) and not any(math.hypot(p.x - x, p.y - z) < 2 for x, z in replaced_points): cands.append((0, p.buffer(1.7, cap_style='square'), t, 1))
# a building:part takes the tags and photos of the building around it
def with_parent(i, g, t, lv):
    if 'building' in t: return i, g, t, lv, i
    parent = next((c for c in cands if 'building' in c[2] and c[1].intersection(g).area > .9 * g.area), None)
    return (i, g, {**parent[2], **t}, lv, parent[0]) if parent else (i, g, t, lv, i)
cands = [with_parent(*c) for c in cands]
def roof_mesh(poly, inset, slope):
    """Hip roof: slopes from the eaves to an inset plateau (constrained triangulation, so any footprint works)."""
    inner = poly.buffer(-inset, join_style='mitre', mitre_limit=3)
    while inner.is_empty and inset > .5: inset *= .7; inner = poly.buffer(-inset, join_style='mitre', mitre_limit=3)
    tris, edge = [], poly.boundary
    for region in (poly.difference(inner), inner):
        for tri in shapely.constrained_delaunay_triangles(region).geoms:
            c = list(tri.exterior.coords)[:3]
            if not tri.exterior.is_ccw: c.reverse()
            for x, z in c: tris += [r2(x), r2(min(edge.distance(Point(x, z)), inset) * slope), r2(z)]
    return tris
def ridge_roof(poly, rise):
    """Two slopes over a four-cornered footprint; the ridge runs between the middles of its short sides."""
    c = list(shapely.geometry.polygon.orient(poly, 1).exterior.coords)[:-1]
    if len(c) != 4: raise ValueError('a ridge roof needs four corners')
    if math.dist(c[0], c[1]) < math.dist(c[1], c[2]): c = c[1:] + c[:1]
    middle = lambda a, b: ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    m, n = middle(c[1], c[2]), middle(c[3], c[0])
    corners = [c[0], c[1], m, c[0], m, n, c[2], c[3], n, c[2], n, m]
    return [v for p in corners for v in (r2(p[0]), rise if p in (m, n) else 0, r2(p[1]))]
buildings, taken, outlines, footprints = [], [], [], {}
corner_moves = load_corner_moves(reference)
for i, g, t, lv, seen in sorted(cands, key=lambda c: -(c[3] or 2)):
    if any(o.intersection(g).area > .6 * g.area for o in [*taken, *footprints.values()]): continue
    # what is left beside parts that are already standing
    inside = [o for o in taken if o.intersection(g).area > 1]
    if inside: g = g.difference(unary_union(inside)).buffer(-.3, join_style='mitre').buffer(.3, join_style='mitre')
    for poly in (g.geoms if g.geom_type == 'MultiPolygon' else [g]):
        poly = move_corners(shapely.remove_repeated_points(poly.simplify(.12), .15), corner_moves.get(i))
        if poly.area < 5 or poly.geom_type != 'Polygon': continue
        if any(o.intersection(poly).area > .6 * poly.area for o in taken): continue
        whole = shapely.geometry.polygon.orient(poly, 1)
        if i in outbuildings: designs.setdefault(i, outbuilding(outbuildings[i], whole))
        design = designs.get(i, {})
        footprints[i or len(footprints)] = whole
        whole_edges = list(zip(whole.exterior.coords, whole.exterior.coords[1:]))
        for poly, design in split_footprint(poly, design) if design.get('parts') else [(poly, design)]:
          taken.append(poly); outlines.append(None)
          b = t.get('building', 'part')
          levels = int(design.get('levels') or lv or dict(kindergarten=2, school=4, apartments=9).get(b, 1))
          photo = photos.get(i) or photos.get(seen, {})
          style = style_of(t, levels)
          if style == 'brick' and photo.get('material', '').startswith('panel'): style = 'panel'
          lh = 3.3 if style == 'stalinist' else 3.4 if style in ('public', 'small') else 3.0
          cs = (t.get('building:colour') or '').split(';')
          height = design.get('height') or not design and num(t.get('height')) or levels * lh + (1.0 if levels > 2 else .3) + design.get('attic', 0)
          hipped = t.get('roof:shape') in ('hipped', 'gabled', 'pyramidal') or (style == 'stalinist' and t.get('roof:shape') != 'flat')
          seen_roof = re.match('hipped|low hipped|pitched|gabled|low gabled|flat', photo.get('roof', ''))
          if seen_roof: hipped = seen_roof[0] != 'flat'
          if 'flat' in design: hipped = not design['flat']
          rings = [shapely.geometry.polygon.orient(poly, 1).exterior] + list(shapely.geometry.polygon.orient(poly, 1).interiors)
          p0 = poly.representative_point()
          ys = [map_coordinates(heights, [[(z + half_z) / step], [(x + half_x) / step]], order=1, mode='nearest')[0] for x, z in whole.exterior.coords]
          # a long house on a slope keeps the level of its street side, the higher ground covers its foot
          if i in bases: ys = [min(y, bases[i]) for y in ys]
          # the ground rises behind the cinema, and its height is meant from the street in front
          if i == 28609004: height -= max(ys) - min(ys)
          if i in wall_tops: height = wall_tops[i] - max(ys)
          if 'top' in design: height = design['top'] - max(ys)
          edges = []
          for ring in rings:
              c = list(ring.coords)[:-1]
              streets = [int(any(l.distance(Point((a[0]+b2[0])/2, (a[1]+b2[1])/2)) < 38 and h in ('primary','secondary','tertiary') for l,_,_,h,_ in roads)) for a, b2 in zip(c, c[1:] + c[:1])]
              edges.append(dict(points=[[r2(x), r2(z)] for x, z in c], street=streets))
          sides, edges[0]['side'] = wall_designs(list(zip(edges[0]['points'], edges[0]['points'][1:] + edges[0]['points'][:1])), edges[0]['street'], whole_edges, design)
          outlines[-1] = [(len(buildings), r, k, LineString([a, b2])) for r, e in enumerate(edges) for k, (a, b2) in enumerate(zip(e['points'], e['points'][1:] + e['points'][:1]))]
          inset = min(5.0, math.sqrt(poly.area) / 3)
          buildings.append(dict(id=i, name=' '.join(filter(None, [t.get('addr:street'), t.get('addr:housenumber')])) or t.get('name', ''), style=style, levels=levels, height=r2(height),
              ground=r2(min(ys)), groundTop=r2(max(ys)), wall=mute(photo.get('wall')) or colour(cs[0], default_wall[style]), trim=mute(photo.get('trim')) or colour(cs[1] if len(cs) > 1 else None, '#ddd6c6'),
              brick=t.get('building:material') == 'brick' or style == 'brick', roofColour=design.get('roofColour') or photo.get('roofColor') or colour(t.get('roof:colour'), '#8e908e'), hipped=hipped, rings=edges,
              look=look_of(photo) if photo else None, part=design.get('name', ''), sides=sides, design={k: design[k] for k in building_keys if k in design}, roof=ridge_roof(poly, design['ridge']) if 'ridge' in design else roof_mesh(poly, inset, math.tan(math.radians(num(t.get('roof:angle'), 24) * .8)) if hipped else 0)))
          if 'foot' in design: buildings[-1]['below'] = design['foot']
          if 'below' in design: buildings[-1]['below'] = r2(max(ys) + design['below'] * lh + 1 + design.get('attic', 0))
blocks = unary_union(taken)
party_heights(buildings, taken)
add_facade_details(buildings, reference, ground_at)

# ---------- mapped entrances and shops, attached to the nearest wall as {ring, edge, at: metres from the edge start}
walls = [w for o in outlines if o for w in o if not buildings[w[0]]['rings'][w[1]]['party'][w[2]]]
wall_tree = STRtree([w[3] for w in walls])
def attach(p, reach):
    b, ring, edge, line = walls[int(wall_tree.nearest(p))]
    return (b, dict(ring=ring, edge=edge, at=r2(line.project(p)))) if line.distance(p) < reach else (None, None)
# signs name the trade, not the brand
shop_words = dict(convenience='Продукты', pharmacy='Аптека', florist='Цветы', fast_food='Кафе', beauty='Салон красоты', bank='Банк', outpost='Пункт выдачи', clothes='Одежда', hairdresser='Парикмахерская',
    pawnbroker='Ломбард', butcher='Мясо', alcohol='Вина', supermarket='Супермаркет', cafe='Кафе', bakery='Пекарня', mobile_phone='Связь', furniture='Мебель', tobacco='Табак', seafood='Рыба', optician='Оптика',
    shoemaker='Ремонт обуви', dry_cleaning='Химчистка', copyshop='Копировальный центр', newsagent='Печать', gift='Подарки', toys='Игрушки', electronics_repair='Ремонт', hardware='Хозтовары', hearing_aids='Слуховые аппараты',
    greengrocer='Овощи Фрукты', massage='Массаж', doityourself='Всё для ремонта', deli='Деликатесы', medical_supply='Медтехника', outdoor='Спорттовары', dairy='Молоко', photo='Фото', car_parts='Автозапчасти',
    confectionery='Кондитерская', nuts='Орехи Сухофрукты', curtain='Шторы', handicraft='Рукоделие', restaurant='Ресторан', ticket='Билеты', books='Книги')
for b in buildings: b['doors'], b['shops'] = [], []
# doors that photos show and the map lacks
for b in buildings: b['doors'] += [dict(ring=0, edge=d['edge'], at=d['at'], main=False) for d in designs.get(b['id'], {}).get('doors', [])]
for b in buildings: b['shops'] += [dict(ring=0, edge=s['edge'], at=s['at'], name=s['name'], kind='other') for s in designs.get(b['id'], {}).get('shops', [])]
for p, t in nodes:
    if t.get('railway') or not world.contains(p): continue
    if t.get('entrance') in ('staircase', 'main', 'yes', 'home'):
        b, spot = attach(p, 1.5)
        if b is not None: buildings[b]['doors'].append(dict(**spot, main=t['entrance'] != 'yes'))
    is_shop = t.get('shop') or t.get('craft') or t.get('amenity') in ('bank', 'pharmacy', 'cafe', 'fast_food', 'restaurant')
    if is_shop and (num(t.get('level'), 0) or 0) == 0:
        b, spot = attach(p, 9)
        if b is not None: buildings[b]['shops'].append(dict(**spot, name=shop_words.get(t.get('shop') or t.get('craft') or t['amenity'], 'Магазин'), kind=t.get('shop') or t.get('craft') or t['amenity']))

# ---------- ways through buildings (OSM tunnel=building_passage); positions are mapped, widths and heights are estimates
passages, passage_floors = [], []
def passage_end(b, p, line, half):
    """Where the passage cuts the outline: the edge, and the metres along it where the opening starts and ends"""
    _, ring, edge, wall = min((w for w in walls if w[0] == b), key=lambda w: w[3].distance(p))
    (x0, z0), (x1, z1) = wall.coords; (a0, c0), (a1, c1) = line.coords
    lean = abs((x1 - x0) * (c1 - c0) - (z1 - z0) * (a1 - a0)) / wall.length / line.length
    middle, reach = wall.project(p), half / lean
    if wall.distance(p) > .5 or lean < .7 or middle - reach < .3 or middle + reach > wall.length - .3: raise ValueError(f'passage does not fit its wall at {p}')
    return dict(ring=ring, edge=edge, at=[r2(middle - reach), r2(middle + reach)])
for _, pts, t in ways:
    if t.get('tunnel') != 'building_passage' or t.get('highway') not in defaults or not LineString(pts).intersects(world): continue
    line, on_foot = LineString([pts[0], pts[-1]]), t['highway'] in foot
    b = next(k for k, g in enumerate(taken) if g.buffer(.2).contains(line))
    arch = designs.get(buildings[b]['id'], {}).get('passage', {})
    half = arch.get('width', 3.0 if on_foot else 4.7) / 2
    passage_floors.append(line.buffer(half + .1, cap_style='flat'))
    passages.append(dict(building=b, height=arch.get('height', 3.0 if on_foot else 3.9), arched='height' in arch, ends=[passage_end(b, Point(p), line, half) for p in line.coords]))

# ---------- surface mask  R asphalt  G paving  B soil
px = 4096 / (2 * half_x); size = (4096, round(2 * half_z * px))
def paint(geoms, *cuts):
    ss = 2; im = Image.new('L', (size[0] * ss, size[1] * ss)); d = ImageDraw.Draw(im)
    g = unary_union(geoms).intersection(world)
    for c in cuts: g = g.difference(c)
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type != 'Polygon': continue
        m = lambda ring: [((x + half_x) * px * ss, (z + half_z) * px * ss) for x, z in ring.coords]
        if p.interiors:
            for tri in shapely.constrained_delaunay_triangles(p).geoms: d.polygon(m(tri.exterior), fill=255, outline=255)
        else: d.polygon(m(p.exterior), fill=255)
    return np.asarray(im.resize(size, Image.BOX))
# metres from the middle of an edge to where its ramp in the mask is full or empty; src/materials/create-ground-material.ts counts on it
edge_reach = .31
def paint_edges(geoms, *cuts, reach=edge_reach):
    """Like paint, but the value near an edge tells the distance to it: .5 on the edge, 1 and 0 at reach. Filtered between pixels it stays a straight line at any angle, where coverage gives a row of teeth."""
    # beyond the mapped area it goes on, or the edge of the mask would be drawn as one
    g = unary_union(geoms).intersection(world.buffer(3, join_style='mitre'))
    for c in cuts: g = g.difference(c)
    solid = paint([g]); near = Image.new('L', size, 0); d = ImageDraw.Draw(near)
    rings = [r for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' for r in (p.exterior, *p.interiors)]
    if not rings: return solid
    wide = 2 * math.ceil(reach * px) + 3; lines = []
    for ring in rings:
        c = np.asarray(ring.coords); at = [tuple(p) for p in (c + [half_x, half_z]) * px - .5]
        d.line(at, fill=255, width=wide, joint='curve')
        for x, z in at: d.ellipse((x - wide / 2, z - wide / 2, x + wide / 2, z + wide / 2), fill=255)
        lines += [LineString(pair) for pair in zip(c, c[1:])]
    rows, columns = np.nonzero(np.asarray(near)); x, z = (columns + .5) / px - half_x, (rows + .5) / px - half_z
    (which, _), far = STRtree(lines).query_nearest(shapely.points(x, z), return_distance=True, all_matches=False)
    away = np.full(len(x), reach); away[which] = far
    shapely.prepare(g)
    value = .5 + np.where(shapely.contains_xy(g, x, z), away, -away) / reach / 2
    # few steps keep the file small and still place the edge to a centimetre or two
    solid = solid.copy(); solid[rows, columns] = (value.clip(0, 1) * 20).round() * 12.75
    return solid
play = [g for _, g, t in areas if t.get('leisure') in ('playground', 'pitch', 'track', 'fitness_station', 'dog_park')]
tram_bed = [l.buffer(1.5) for l, _ in rails]
# trams run in smooth slabs level with the asphalt on the side street (373056524176954, 1180019749487786) and in concrete slabs along the tram street and the loop (tram-street-8k, tram-stop)
trams = unary_union([l for l, k in rails if k == 'tram'])
side_street = trams.intersection(LineString([(-76, -97), (8, 92)]).buffer(12, cap_style='flat')).buffer(1.9)
slab_bed = trams.intersection(box(-half_x, -half_z, half_x, -60)).difference(side_street).buffer(2.4).buffer(-.6).difference(unary_union([drive, side_street]))
# at the stop the setts run on between the tracks and up to the park fence (304783617953452)
stop_line = LineString([(-238, -165), (-208, -101)])
# no asphalt between rails that part (1046590265745657)
switches = trams.intersection(box(-226, -136, -200, -100)).convex_hull
slab_bed = slab_bed.union(trams.buffer(5).intersection(Polygon([(-238, -165), (-208, -101), (-186, -111), (-203, -181)])).difference(unary_union([drive, stop_line.buffer(2.2)]))).buffer(1).buffer(-1).union(switches).difference(drive)
# a strip of grass stays between the slabs and the park fence, and nothing of them lies behind it (1046590265745657, 921181428739076, 201469051600775)
park_fence = unary_union([LineString(pts) for i, pts, _ in ways if barrier_kinds.get(i) == 'park'])
slab_bed = unary_union([g for g in shapely.get_parts(slab_bed.difference(park_fence.buffer(1.3))) if g.intersects(trams)])
# smooth slabs with joints all along the side street (1098118354005257, 320030526160062, 348413886996231)
smooth_bed = trams.intersection(LineString([(-76, -97), (8, 92)]).buffer(12, cap_style='flat')).buffer(2.4).buffer(-.6)
# asphalt from wall to kerb instead of strips of lawn (828383297813310, 467319867703066); wider gaps only where a photo shows them closed
housing = unary_union([Polygon(b['rings'][0]['points']) for b in buildings if b['levels'] > 2])
def closed(reach, hard): return hard.buffer(reach).buffer(-reach)
seen_paved = unary_union([Point(x, z).buffer(r) for x, z, r in ((207, 176, 45), (76, 42, 28), (-300, -112, 45), (62, 130, 34), (-160, 62, 34))])
stop_platform = stop_line.buffer(6).difference(slab_bed)  # 304783617953452
boulevard = LineString([(-396, 10), (-358, -.5), (-322, -22)])
other_walks = [g for g in walk_paved if g.difference(boulevard.buffer(2)).area > 1]
boulevard_beds = boulevard.buffer(8).difference(unary_union([drive, blocks.buffer(1.1), *walk_asphalt, *other_walks]))  # bare soil under the trees (134286138658282)
# paving up to the walls of 8 к2 (2961039667500395) and the bus stop island by 13 к1 (320057743046085)
seen_paving = unary_union([Polygon(p) for p in ([(-169, 25), (-156, 25), (-140, 60), (-109, 128), (-107, 138), (-115, 141), (-152, 60)], [(-304, -132), (-296, -132), (-287, -111), (-278, -92), (-286, -92), (-294, -111)])]).difference(unary_union([drive, blocks]))
# small brown pavers from wall to kerb at the north end of 8 к2, with one strip of lawn along the road (839898056905163, 390457869077091, 195967598972827)
seen_lawn_8k2 = Polygon([(-190, -14), (-185.5, -14), (-168.5, 22), (-173.5, 22)])
brown_pavers = unary_union([Polygon([(-207, -44), (-209, -51), (-197, -57), (-184, -62), (-176, -60), (-183, -46), (-179, -35), (-185, -33), (-155, 27), (-171, 27), (-192, -19)]), seen_paving.intersection(box(-200, 0, 0, 200))]).difference(unary_union([drive, blocks, seen_lawn_8k2]))
# grey slabs all over the tips of the islands in the avenue (478429249885485, 1127220347779268, 980377726083508)
island_tips = unary_union([Polygon([(-216, -27), (-197, -27), (-189, -10), (-209, -10)]), Polygon([(-223, -58), (-217, -58), (-201, -29), (-216, -26)])]).difference(drive)
# around the west metro pavilion (166219395581433)
west_pavilion = unary_union([Polygon(b['rings'][0]['points']) for b in buildings if b['id'] in (399621628, 399621630, 100651937, 178941680, 771253523) and b['rings'][0]['points'][0][0] < -250]).buffer(4.5).difference(unary_union([drive, blocks]))
seen_paving = unary_union([seen_paving, brown_pavers, island_tips, west_pavilion])
seen_lawn = Polygon([(-200, -10), (-193, -10), (-146, 85), (-153.5, 85)])  # the lawn reaches the kerb of the service road (2961039667500395)
# the bank between the avenue and the side street is grass (262046362379399, 1923243187857277); asphalt beside the road at 2/1 (412566006862378) and between the shops of 13 к1 and the side road (320057743046085)
# the tram stop is asphalt from the house wall over the tracks to the far side of the footway (166877735349166, 456602712075093, 112972284166235)
stop_square = Polygon([(-90.5, -88.5), (-63, -28.5), (-57, -15), (-33, -19.5), (-66.5, -98), (-79, -93)])
seen_asphalt = unary_union([stop_square, LineString([(31.5, 113), (61, 175)]).buffer(2.6, cap_style='flat'), Polygon([(-336, -175), (-330, -175), (-319, -153), (-302, -115.5), (-301, -112), (-313, -112), (-326, -146)]),
    # the square around the east metro pavilion, with lawn only south of it at the kerb (819723708979261)
    Polygon([(-250, -132), (-227, -132), (-214, -105), (-203, -84), (-192, -76), (-180, -72), (-178, -66), (-209, -52), (-216, -58)]).difference(Polygon([(-236, -91), (-227, -91), (-217, -68), (-226, -68)])),
    # forecourt of the shops by the metro, from their doors to the kerb, and on to the crossing (455812255488308)
    Polygon([(-262, -309), (-230.4, -324.8), (-206.5, -336), (-207.5, -347.8), (-209, -347), (-236.5, -334.5), (-267.5, -319.3)]),
    # car park in front of the shop at 7 к1 (Commons 149985462)
    Polygon([(382.9, -358.1), (363.2, -349.5), (367.0, -340.8), (386.7, -349.4)])]).difference(unary_union([drive, blocks]))
def forecourts_beside(drive):
    hard = unary_union([drive, blocks, *walk_asphalt, *walk_paved])
    return unary_union([closed(3, hard).intersection(housing.buffer(9)), closed(6, hard).intersection(seen_paved).intersection(housing.buffer(14))]).difference(unary_union([hard, *play, slab_bed, boulevard_beds, seen_lawn_8k2])).union(unary_union([stop_platform, seen_asphalt]))
forecourts, mapped_forecourts = forecourts_beside(drive), forecourts_beside(mapped_drive)
asphalt_all = unary_union([unary_union([drive, *walk_asphalt, *passage_floors, side_street, forecourts]).difference(yard_lawns()), *yard_footways(), blocks.buffer(1.1, join_style='mitre').difference(blocks)])
# the shader draws the edge of the boulevard path, so its own mask stays inside it
# footways lie right at the kerb, without a sliver of lawn in between (2910265665904629, 109662431265606)
to_kerb = unary_union([drive, *other_walks]).buffer(1.3).buffer(-1.3).intersection(unary_union(other_walks).buffer(2.7)).difference(unary_union([drive, blocks, *walk_asphalt]))
paved = unary_union(other_walks + yard_paving() + [avenue_pavement.difference(blocks), boulevard.buffer(1.4), seen_paving, to_kerb]).difference(unary_union([drive, stop_platform, slab_bed.buffer(.2), seen_asphalt, seen_lawn, seen_lawn_8k2, yard_lawns().difference(unary_union(yard_paving()))]))
# asphalt and soil run on a little under what covers them, so no lawn shows through the seam
under_asphalt, under_paving = asphalt_all.buffer(-.4), paved.buffer(-.4)
# lawn within the running track instead of soil
bare_play = [unary_union(play).difference(infields(reference, areas)).difference(unary_union([g for i, g, _ in areas if i in from_yards('guessedPlaygrounds')]))]
mask = np.stack([paint_edges([asphalt_all], under_paving), paint_edges([paved]), paint_edges(walk_dirt + bare_play + tram_bed + [slab_bed, boulevard_beds], under_asphalt, under_paving)], -1)
# ---------- kinds within the mask  R how dark the asphalt is: avenue 255, streets 128, yards 0  B tram slabs
# G on asphalt: 128 as laid, lighter where wheels polish it, darker with oil and along the kerbs; on paving: 0 grey slabs, 128 warm slabs, 190 brown and 255 red pavers
def lanes_of(*kinds): return paint([l.buffer(w / 2 + .3) for l, w, _, h, _ in roads if h in kinds]).astype(float)
# the lanes beside the avenue are as dark as the avenue itself (2567070303730619)
main_road = unary_union([l for l, _, _, h, _ in roads if h == 'primary']).buffer(24)
beside_avenue = paint([l.buffer(w / 2 + .3) for l, w, _, h, _ in roads if h == 'secondary'], world.difference(main_road)).astype(float)
busy = np.maximum(np.maximum(lanes_of('primary', 'primary_link'), beside_avenue), .5 * lanes_of('secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'unclassified'))
def wear():
    level = np.full((size[1], size[0]), 128.0)
    level -= gaussian_filter(paint([drive.difference(drive.buffer(-.7))]).astype(float), 1.5) * .35
    # the road at 2/1 is paler than other asphalt (412566006862378)
    level = np.where(paint([LineString([(30.5, 113), (37, 126), (45.7, 142), (63.5, 180)]).buffer(3.8, cap_style='flat')], drive) > 127, 235, level)
    # painted a little too wide, so that the colour does not change at the edge of the paving
    near_avenue = unary_union([l for l, _, _, h, _ in roads if h == 'primary']).buffer(48)
    for value, shapes in ((0, [g for g in other_walks if near_avenue.contains(g.centroid) and g.area < 2500] + [avenue_pavement, to_kerb, island_tips, west_pavilion]), (190, [brown_pavers]), (255, [seen_paving.intersection(box(-306, -133, -276, -91))])):
        level = np.where(paint([unary_union(shapes).intersection(near_avenue).buffer(.6)], drive.buffer(-.4)) > 127, value, level)
    for value, ring in paving_tones(): level = np.where(paint([ring], drive.buffer(-.4)) > 127, value, level)
    return level.clip(0, 255).round().astype('uint8')
kinds = np.stack([gaussian_filter(busy, 2).round().astype('uint8'), wear(), paint_edges([slab_bed, smooth_bed], reach=2 * edge_reach)], -1)
kinds = np.asarray(Image.fromarray(kinds).resize((size[0] // 2, size[1] // 2), Image.BOX)).copy()
# what wheels polish and where oil drips is painted over this by bake-car-ways.py, which knows the ways of cars
Image.fromarray(kinds[..., 1]).save(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../data/baked/wear.png'), optimize=True)
kinds[..., 1] = ((kinds[..., 1] / 15.0).round() * 15).astype('uint8')  # few steps keep the file small
Image.fromarray(kinds).save(os.path.join(out, 'surface-kinds.png'), optimize=True)

def at(line, s):
    a, b = line.interpolate(max(s - .3, 0)), line.interpolate(min(s + .3, line.length)); d = math.hypot(b.x - a.x, b.y - a.y) or 1
    return line.interpolate(s), ((b.x - a.x) / d, (b.y - a.y) / d)

# ---------- curbs; where footways cross they stay as low ramps (street_details.py)
kerb_line = drive.boundary
gaps = unary_union([l.buffer(1.6) for l, _ in rails] + [blocks.buffer(.6), world.boundary.buffer(1), box(-125, 248.5, -80, 252), *without_kerb(), *[Polygon(p) for p in own_kerbs]])
curb = with_yards(mapped_drive.simplify(.08)).boundary.difference(gaps)
curb = linemerge(curb) if curb.geom_type == 'MultiLineString' else curb
def road_on_right(l):
    p, (dx, dz) = at(l, l.length / 2)
    return l if drive.contains(Point(p.x - dz * .3, p.y + dx * .3)) else l.reverse()
curbs = [[[r2(x), r2(z)] for x, z in road_on_right(l).coords] for l in getattr(curb, 'geoms', [curb]) if l.length > .8] + footway_kerbs()

# ---------- road markings as [x, z, dirX, dirZ, length, width], and a 7th value of 1 when yellow
ends = Counter()
for l, *_ in roads:
    if _[2] != 'service':
        ends.update({(round(x, 1), round(z, 1)) for x, z in l.coords})
junctions = unary_union([Point(p).buffer(11) for p, c in ends.items() if c > 2])
zebra_zone, marks, signs = [], [], []
road_tree = STRtree([r[0] for r in roads])
for p, t in nodes:
    if t.get('highway') != 'crossing' or not world.contains(p) or t.get('crossing') == 'unmarked': continue
    line, w, lanes, h, _ = roads[int(road_tree.nearest(p))]
    if line.distance(p) > 3 or h == 'service': continue
    _, (dx, dz) = at(line, line.project(p)); n = int((w - .6) // 1.0)
    for k in range(n):
        o = (k - (n - 1) / 2) * 1.0; marks.append([r2(p.x - dz * o), r2(p.y + dx * o), round(dx, 3), round(dz, 3), 4.0, .5])
        # white and yellow bars alternate in photos 477727643441858, 788311808768290 and 592805281708528
        if k < n - 1: marks.append([r2(p.x - dz * (o + .5)), r2(p.y + dx * (o + .5)), round(dx, 3), round(dz, 3), 4.0, .5, 1])
    for side in (1, -1):
        q = Point(p.x - dz * (w / 2 + .7) * side - dx * 2.6 * side, p.y + dx * (w / 2 + .7) * side - dz * 2.6 * side)
        if not is_unseen(q.x, q.y) and world.contains(q) and not drive.contains(q) and not blocks.contains(q): signs.append(['crossing', r2(q.x), r2(q.y), round(math.atan2(-dx * side, -dz * side), 3)])
    zebra_zone.append(LineString([(p.x - dz * w / 2, p.y + dx * w / 2), (p.x + dz * w / 2, p.y - dx * w / 2)]).buffer(3.9, cap_style='flat'))
marks += zebra_marks() + stop_zigzags(trams)
for p, t in nodes:
    if t.get('highway') == 'bus_stop' and world.contains(p) and not drive.contains(p):
        line = roads[int(road_tree.nearest(p))][0]; _, (dx, dz) = at(line, line.project(p)); signs.append(['bus', r2(p.x), r2(p.y), round(math.atan2(-dx, -dz), 3)])
# lanes, edges and stop lines follow the lanes, turn:lanes and crossing tags; dash lengths are the usual Russian ones, not surveyed
zebra = unary_union(zebra_zone); no_marks = unary_union([junctions, zebra])
avenue = unary_union([l.buffer(w / 2, cap_style='flat') for l, w, _, h, _ in roads if h == 'primary'] or [Polygon()])
# where side roads and slip lanes run into the avenue, its right-hand edge is open
openings = drive.difference(avenue.buffer(.4)).buffer(-.8)
def aside(p, d, o): return Point(p.x - d[1] * o, p.y + d[0] * o)
def add_line(line, off, dash, gap, width, skip, only=None):
    """Dashes (or a solid line when gap is 0) along a road, evenly spread so that they join up at the ends of a way."""
    n = max(round(line.length / (dash + gap)), 1); period = line.length / n
    for k in range(n):
        p, d = at(line, (k + .5) * period); q = aside(p, d, off)
        if world.contains(q) and drive.contains(q) and not skip.contains(q) and (only is None or only(p, d)):
            marks.append([r2(q.x), r2(q.y), round(d[0], 3), round(d[1], 3), r2(dash if gap else period + .05), width])
def lanes_back(lanes, t):
    """Lanes against the direction of the line, which lie on its left."""
    return 0 if t.get('oneway') == 'yes' else int(num(t.get('lanes:backward')) or (lanes - num(t.get('lanes:forward')) if t.get('lanes:forward') else lanes // 2))
for line, w, lanes, h, t in roads:
    if h in ('service', 'residential', 'living_street') or t.get('lane_markings') == 'no': continue
    lanes = int(lanes or 2); lw = (w - .6) / lanes; back = lanes_back(lanes, t); across = lambda k: (k - lanes / 2) * lw
    if h == 'primary':
        is_open = lambda p, d: openings.distance(aside(p, d, w / 2 + 1)) < 1.5
        for k in range(1, lanes):
            if k == lanes - 1 and 'lanes:psv' in t:
                add_line(line, across(k), 3, 0, .15, zebra, lambda p, d: not is_open(p, d)); add_line(line, across(k), 1.5, 1.5, .15, zebra, is_open)
            else: add_line(line, across(k), 3, 9, .15, zebra)
        add_line(line, -(w / 2 - .3), 3, 0, .15, zebra)
        add_line(line, w / 2 - .3, 3, 0, .15, zebra, lambda p, d: not is_open(p, d))
        continue
    beside = unary_union([no_marks, avenue])
    for k in range(1, lanes):
        if k != back: add_line(line, across(k), 2, 6, .12, beside)
        elif lanes >= 4:
            for o in (-.15, .15): add_line(line, across(k) + o, 3, 0, .12, beside)
        else: add_line(line, across(k), 3, 3, .12, beside)
# stop lines before crossings with traffic lights, on the lanes that arrive there
forks = [Point(p) for p, c in ends.items() if c > 2]
for p, t in nodes:
    if t.get('highway') != 'crossing' or t.get('crossing') != 'traffic_signals' or not world.contains(p): continue
    line, w, lanes, h, rt = roads[int(road_tree.nearest(p))]
    if line.distance(p) > 3 or h == 'service': continue
    lanes = int(lanes or 2); middle = (lanes_back(lanes, rt) / lanes - .5) * (w - .6); _, (dx, dz) = at(line, line.project(p))
    for side, (lo, hi) in ((1, (middle, w / 2 - .3)), (-1, (-w / 2 + .3, middle))):
        if hi - lo < 1.5: continue
        q = Point(p.x - dx * 3.7 * side, p.y - dz * 3.7 * side); before = Point(p.x - dx * 13 * side, p.y - dz * 13 * side)
        # nobody waits between a crossing and the junction it belongs to
        if any(f.distance(before) < 10 for f in forks): continue
        q = aside(q, (dx, dz), (lo + hi) / 2)
        if drive.contains(q): marks.append([r2(q.x), r2(q.y), round(dx, 3), round(dz, 3), .4, r2(hi - lo - .3)])
# arrows on the lanes with turn:lanes tags, and the row that street photo 279177443870820 shows on the avenue
arrows = []
def add_arrows(line, s, w, lanes, kinds, first):
    p, d = at(line, s)
    for k, kind in enumerate(kinds):
        q = aside(p, d, (first + k + .5 - lanes / 2) * (w - .6) / lanes)
        if kind and kind != 'none' and world.contains(q) and drive.contains(q) and not zebra.contains(q): arrows.append([r2(q.x), r2(q.y), round(d[0], 3), round(d[1], 3), kind])
for line, w, lanes, h, t in roads:
    tags = t.get('turn:lanes') or t.get('turn:lanes:forward')
    if not tags or not lanes or h == 'service': continue
    kinds = tags.split('|')
    for s in (line.length - 14, line.length - 44):
        if s > 4: add_arrows(line, s, w, lanes, kinds, int(lanes) - len(kinds))
spot = Point(-190, 56); line, w, lanes, *_ = min((r for r in roads if r[3] == 'primary' and at(r[0], r[0].project(spot))[1][1] < 0), key=lambda r: r[0].distance(spot))
add_arrows(line, line.project(spot), w, lanes, ['through'] * 3, 0)
# the steel barrier between the two directions of the avenue stands midway between them (photo 937180853683060)
north = [r[0] for r in roads if r[3] == 'primary' and at(r[0], r[0].length / 2)[1][1] < 0]
south = unary_union([r[0] for r in roads if r[3] == 'primary' and at(r[0], r[0].length / 2)[1][1] >= 0])
medians, joined = [], linemerge(north)
for l in getattr(joined, 'geoms', [joined]):
    run = []
    for s in np.arange(0, l.length + 6, 6):
        p = l.interpolate(min(s, l.length)); q = south.interpolate(south.project(p)) if south.geom_type == 'LineString' else shapely.ops.nearest_points(south, p)[0]
        middle = ((p.x + q.x) / 2, (p.y + q.y) / 2)
        if 10 < p.distance(q) < 24 and world.contains(Point(middle)): run.append([r2(middle[0]), r2(middle[1])]); continue
        if len(run) > 2: medians.append(run)
        run = []
    if len(run) > 2: medians.append(run)

# ---------- fences and walls, open at drives, gates and wherever a footway passes through
gates = [p.buffer(1.5) for p, t in nodes if t.get('barrier') in ('gate', 'lift_gate', 'entrance', 'swing_gate', 'kissing_gate')]
def gaps_in(line):
    """A path that runs along a fence must not remove it, so only the crossing points open it."""
    points = []
    for l in foot_lines:
        if l.distance(line) > .8: continue
        hit = l.intersection(line)
        points += [g for g in getattr(hit, 'geoms', [hit]) if g.geom_type == 'Point']
        points += [Point(c) for c in (l.coords[0], l.coords[-1]) if line.distance(Point(c)) < .8]
    return [p.buffer(1.3) for p in points]
def barrier(kind):
    lines = []
    for i, pts, t in ways:
        if ('fence' if i in untagged_barriers else t.get('barrier')) != kind or i in not_barriers or kind == 'guard_rail' and i not in barrier_kinds: continue
        line = LineString(pts); rest = line.intersection(world)
        if rest.is_empty: continue
        rest = rest.difference(unary_union([drive, blocks, *gates, *gaps_in(line)]))
        lines += [dict(kind=barrier_kinds.get(i, 'wall' if kind == 'wall' else 'bars'), points=[[r2(x), r2(z)] for x, z in l.coords], onDeck=0) for l in getattr(rest, 'geoms', [rest]) if l.geom_type == 'LineString' and l.length > 1]
    return lines
barriers = barrier('fence') + barrier('wall') + barrier('guard_rail') + tram_fence()
fences = [b['points'] for b in barriers]

# ---------- street objects placed from photos (data/reference/street-objects.json), the overpass and its railings
with open(os.path.join(reference, 'street-objects.json'), encoding='utf8') as f: placed = json.load(f)
pavilions, replaced = pavilions_of(placed, buildings)
pavilion_area = unary_union([Polygon(p['outline']) for p in pavilions])
no_objects = unary_union([mapped_drive.buffer(.3), blocks, pavilion_area.buffer(1), deck_area, slab_bed, *[l.buffer(1.7) for l, _ in rails], *[LineString(l).buffer(.4) for l in fences]])
playgrounds = [g for _, g, t in areas if t.get('leisure') == 'playground' and world.contains(g)]
objects, object_solids, screens, object_area = street_objects(placed, no_objects, playgrounds, dict(road=unary_union([r[0] for r in roads if r[3] != 'service']), tram=trams))
barriers += side_rails() + bridge_barriers() + track_rail(rails, unary_union([mapped_drive.buffer(.4), *[l.buffer(1.5) for l in foot_lines], object_area, pavilion_area]))
masts = tram_masts(rails, unary_union([asphalt_all.difference(stop_square), paved, slab_bed, blocks.buffer(1), object_area.buffer(.3), pavilion_area.buffer(1.8), deck_area]), world) + tram_bank_masts()
hedges = [h['points'] for h in placed['hedges']]
details, detail_solids, ramps = street_details(nodes, roads, foot_lines, world, mapped_drive, drive, unary_union([zebra, slab_bed, trams.buffer(1.2), object_area, pavilion_area, blocks]), deck_area, at)
# a tactile plate lies on paving or asphalt, never on the lawn beside it
under_foot = unary_union([asphalt_all, paved]).difference(mapped_drive)
details = [d for d in details if d[0] != 'tactile' or under_foot.contains(Point(d[1], d[2]).buffer(.3))]
# a kerb also sinks to the road where it ends at a tram crossing (photo 592805281708528)
ramps += [end for c in curbs if c[0] != c[-1] for end in (c[0], c[-1]) if world.contains(Point(end)) and trams.distance(Point(end)) < 4]
ramps = [list(p) for p in dict.fromkeys(map(tuple, ramps))]
signs += more_signs(nodes, roads, world, unary_union([mapped_drive, blocks]), at)
props, prop_solids, prop_trees, gone = load_props(reference)
details = without_gone(details, gone); barriers = without_fences(barriers, gone)
object_solids += detail_solids + prop_solids
street_area = unary_union([deck_area, *[Polygon(s).buffer(.3) for s in detail_solids], object_area, pavilion_area.buffer(1), *[LineString(h).buffer(.5) for h in hedges], *[Point(x, z).buffer(w) for x, z, w, *_ in columns(ground_at)]])
furnish(ways, barriers, objects, object_solids, details, signs)
street = dict(rise=rise_grid(ground_at, mapped_drive), decks=bridge_decks, masonry=masonry(ground_at), columns=columns(ground_at), deckMarks=lane_marks(), barriers=barriers, objects=objects, pavilions=pavilions, hedges=hedges, masts=masts,
              solids=[p['outline'] for p in pavilions[3:4]] + object_solids, screens=screens, replaced=replaced, details=details, props=props, ramps=ramps, cables=from_yards('cables'))

# ---------- trees: single crowns measured in the 2019 canopy (scripts/prepare-trees.py), at their real size
with rasterio.open(os.path.join(raw, 'canopy-v2.tif')) as d: chm, ct, crs = d.read(1).astype(float), d.transform, d.crs
with open(os.path.join(reference, 'tree-candidates.json'), encoding='utf8') as f: listed = json.load(f)
def canopy_at(x, z):
    mx, my = transform('EPSG:4326', crs, (x / kx + lon0).ravel(), (lat0 - z / kz).ravel())
    return map_coordinates(chm, [(np.array(my) - ct.f) / ct.e - .5, (np.array(mx) - ct.c) / ct.a - .5], order=1).reshape(x.shape)
res = .7
tx, tz = np.meshgrid(np.arange(-half_x, half_x, res), np.arange(-half_z, half_z, res))
canopy = canopy_at(tx, tz)
walks = unary_union([*walk_paved, *walk_asphalt, *walk_dirt])
# half a metre beside paths is the thickness of a trunk; in the asphalt before houses trunks stay within a metre of its edge, except the young row by 8 к2, which a photo shows there
young_row = LineString([(-122.3, 114), (-170.6, 9.9)]).buffer(3)
blocked = shapely.contains_xy(unary_union([mapped_drive.buffer(.7), blocks.buffer(1.8), walks.buffer(.5), slab_bed, side_street, mapped_forecourts.buffer(-1).difference(young_row), seen_asphalt, trams.buffer(2.6), *tram_bed, *play, *[LineString(l).buffer(.6) for l in fences], street_area.buffer(1.2)]), tx, tz)
dist, (iy, ix) = distance_transform_edt(blocked, sampling=res, return_indices=True)
# room for crowns that reach the ground: metres to the nearest path, road, fence or wall
low = unary_union([mapped_drive, blocks, walks, mapped_forecourts, paved, *yard_footways(), slab_bed, side_street, *tram_bed, *play, *[LineString(l).buffer(.5) for l in fences], street_area])
room = distance_transform_edt(~shapely.contains_xy(low, tx, tz), sampling=res)
canopy[shapely.contains_xy(blocks.buffer(.5), tx, tz)] = 0
cell, grid, trees = 12, {}, []
# places where a street photo shows the species (data/reference/notes.md); the outline of each place is an estimate
def strip(*pts, r): return LineString(pts).buffer(r)
def spot_of(x, z, r): return Point(x, z).buffer(r)
recorded = [
    ('topped-poplar', strip((-13, 94), (-56, 113), r=5)),     # 3116686835229405
    ('birch', strip((-90, -139), (-40, -123), r=7)),          # 4005429402851363
    ('birch', spot_of(236, 87, 20)),                          # 826708328264624, 1004875240340867
    ('birch', strip((280, 246), (345, 241), r=7)),            # 6352331531459797, 862233414362145, 1270634826687405
    ('birch', spot_of(-4, 201, 20)),                          # 845041523025251
    ('birch', spot_of(381, -88, 7)),                          # 826354721618059
    ('spruce', spot_of(285, -168, 10)),                       # 198315548686422
    ('pine', spot_of(-196, 164, 9)),                          # conifers on the slope, kind not certain
    ('poplar', spot_of(317.2, 235.2, 4)), ('poplar', spot_of(331, 233.4, 4)),  # 4551850628166461
    ('poplar', spot_of(-318, 150, 9)),                        # 177658910920078
    ('poplar', spot_of(216, 5, 12)), ('poplar', spot_of(226, 61, 9)),  # 2845505189003555, 354797646360469
    ('larch', spot_of(-171.2, 168.6, 2)),                     # 296904325410456
    ('maple or linden', spot_of(-285, -255, 24)),             # 390695842338349
    ('maple or linden', strip((-364, -4), (-380, 6), r=16)),  # 145738584237626, 936402843840415
]
park = unary_union([g for i, g, t in areas if i == 28381713])
def index_of(x, z): return min(max(round((z + half_z) / res), 0), tx.shape[0] - 1), min(max(round((x + half_x) / res), 0), tx.shape[1] - 1)
def free(x, z, radius, share=.55):
    """Trunks stand about 1.1 crown radii apart where crowns meet."""
    c, r = int(x // cell), int(z // cell)
    return all(math.hypot(x - a, z - b) >= max(share * (radius + n), 1.6) for i in (-1, 0, 1) for j in (-1, 0, 1) for a, b, n in grid.get((c + i, r + j), ()))
def open_ground(x, z, reach):
    """The nearest place where a trunk can stand, or nothing within reach."""
    j, i = index_of(x, z)
    if dist[j, i] > reach: return None
    return (x, z) if dist[j, i] == 0 else (float(tx[iy[j, i], ix[j, i]]), float(tz[iy[j, i], ix[j, i]]))
def species(x, z, h, radius):
    """Photos first, then a guess: neighbours tend to be alike, narrow crowns are more often birch, the tallest are poplars."""
    # drawn from the place itself, so that a change in one street leaves the trees of all others as they are; of 1500 tried seeds this one keeps the shares per street closest to the earlier ones
    draw = random.Random(f'{x:.1f} {z:.1f} 1494')
    wave = (math.sin(x * .021 + 1.3) + math.cos(z * .027 - x * .008) + 2) / 4 * .7 + draw.random() * .3
    slim, luck = radius / h, draw.random()
    seen = next((k for k, g in recorded if g.contains(Point(x, z))), None)
    if seen == 'maple or linden': return 'maple' if wave < .5 else 'linden'
    if seen: return seen
    # open photos show slim old spruces, pines and chestnuts in the park, but not where: the groves are guesses
    if park.contains(Point(x, z)):
        if h > 13 and math.sin(x * .06 + 2) * math.cos(z * .055) > .5 and luck < .65: return 'old-spruce' if luck < .42 else 'pine'
        if 8 <= h <= 17 and luck > .9: return 'chestnut'
    # self-sown boxelders are low and wide; their number is a guess, and they only stand where no path runs under them
    elif h <= 11 and slim > .36 and room[index_of(x, z)] > .6 * radius and luck < .25: return 'boxelder'
    if h > 21 and draw.random() < .7: return 'poplar'
    if slim < .3 and draw.random() < .45: return 'birch'
    if h < 14 and slim < .4 and draw.random() < .04: return 'spruce'
    return 'linden' if wave < .42 else 'maple' if wave < .66 else 'birch' if wave < .74 and slim < .42 else 'ash'
def roomy(x, z, reach):
    """The spot with the most room within reach, and its room."""
    (r, c), n = index_of(x, z), round(reach / res)
    r0, c0 = max(r - n, 0), max(c - n, 0); part = room[r0:r + n + 1, c0:c + n + 1]
    j, i = np.unravel_index(int(part.argmax()), part.shape)
    return float(tx[0, c0 + i]), float(tz[r0 + j, 0]), float(part[j, i])
def add_tree(kind, x, z, h, radius, guessed):
    grid.setdefault((int(x // cell), int(z // cell)), []).append((x, z, radius)); trees.append([kind, r2(x), r2(z), r2(h), r2(radius), int(guessed)])
def place_low(kind, x, z, h, radius, guessed, least):
    """Spruces and shrubs are wide at the ground, so they move to where there is room, or shrink; false when even that fails."""
    have = float(room[index_of(x, z)])
    if have < radius + .2:
        nx, nz, more = roomy(x, z, 2.1)
        if more > have and free(nx, nz, radius): x, z, have = nx, nz, more
    if have < radius + .2: h, radius = (h, have - .2) if kind == 'spruce' else (h * max(have - .2, 0) / radius, have - .2)
    if radius < least: return False
    add_tree(kind, x, z, h, radius, guessed)
    return True
def place(kind, x, z, h, radius, guessed):
    if kind == 'spruce':
        if place_low(kind, x, z, h, min(radius, .24 * h), guessed, .15 * h): return
        kind = 'linden'
    add_tree(kind, x, z, h, min(radius, {'topped-poplar': .17, 'old-spruce': .15, 'pine': .2}.get(kind, 1) * h), guessed)
# the row in front of Космодемьянских 8, 4 to 5 floors tall (371499644545292, 315423910190257); thinned out below
front = footprints[1189351060]
row_start = len(trees)
for s in np.arange(0, 110, 6.5):
    x = 214 + s; edge = front.boundary.intersection(LineString([(x, -400), (x, 0)]))
    z_front = edge.bounds[1] if not edge.is_empty else None
    if z_front is None: continue
    x, z = max(((x, z) for z in np.arange(z_front - 14, z_front - 2.5, .7)), key=lambda o: room[index_of(*o)])
    if room[index_of(x, z)] > 2.5 and free(x, z, 2.8): h = random.uniform(12, 16); place('spruce', x, z, h, .21 * h, True)
row_end = len(trees)
# the topped poplars along Ленинградское 8 к1, from their trunk bases in photo 3116686835229405, and the two young spruces by 8 к2 in 2961039667500395
for x, z in ((-15, 94.6), (-16.9, 95.8), (-19.3, 97.3), (-27.4, 101.4), (-38.8, 108.1), (-16.5, 91.5)):
    spot = open_ground(x, z, 4); h = random.uniform(13, 16)
    if spot and free(*spot, 1.6, .5): place('topped-poplar', *spot, h, .17 * h, True)
for x, z in ((-165, 61.3), (-162.1, 67.5)): place('spruce', x, z, 3.5, .85, True)
# the young trees along the avenue front of 8 к2, mostly red-leaved maples: directions and heights from photo 880962516102003, on the line of the one that the canopy shows
for kind, x, z, h in (('red-maple', -122.3, 114, 7.9), ('red-maple', -130.2, 96.9, 8.6), ('maple', -136.8, 82.6, 4.7), ('red-maple', -147.1, 60.5, 8.2), ('maple', -149.5, 55.4, 4.7), ('red-maple', -154.6, 44.4, 8), ('maple', -162.4, 27.7, 6), ('red-maple', -170.6, 9.9, 8)):
    if spot := open_ground(x, z, 3): add_tree(kind, *spot, h, .25 * h, True)
# at the foot of the west bank: a second larch and two small spruces by their bearings in photo 296904325410456, checked in 2215272865275503
place('larch', -172.7, 164.5, 12.5, 1.9, True)
for x, z in ((-172.3, 175.3), (-171, 178.1)): place('spruce', x, z, 3.5, .8, True)
# three trees low on the avenue bank before the statue: directions from photo 262046362379399, distances and heights estimated
for x, z, h in ((-104.2, 186, 5), (-101, 194.5, 5.5), (-95.6, 205, 9)):
    if (spot := open_ground(x, z, 3)) and free(*spot, .25 * h): add_tree('maple', *spot, h, .27 * h, True)
# plants recorded on iNaturalist to 3, 4 and 8 m, and a second bird cherry without a stated accuracy (tree-observations.json); sizes from the canopy and the photos
for kind, x, z, h, radius in (('poplar', -210.8, -137.9, 26, 7.5), ('bird-cherry', -180, -245.8, 6.5, 2.4), ('bird-cherry', -173.8, -235.3, 6, 2.3)):
    if spot := open_ground(x, z, 4): add_tree(kind, *spot, h, radius, True)
place_low('shrub', -216.9, 48.7, .9, .7, True, .4)
counts = dict(from_photos=len(trees))
row = [(x, z, r) for _, x, z, _, r, _ in trees]
dropped = 0
for t in listed['trees']:
    spot = open_ground(t['x'], t['z'], 2.5)
    # listed trees are already spaced among themselves, so only the row can be in the way
    if not spot or any(math.hypot(spot[0] - a, spot[1] - b) < .55 * (t['radius'] + r) for a, b, r in row): dropped += 1; continue
    place(species(*spot, t['height'], t['radius']), *spot, t['height'], t['radius'], t['guessed'])
counts.update(listed=len(trees) - counts['from_photos'], dropped=dropped)
# canopy without a listed tree, mostly where the crown top hangs over a road or path: the trunk goes to open ground near by
def uncovered():
    bare = canopy >= 3
    for _, x, z, _, r, _ in trees:
        (j, i), n = index_of(x, z), math.ceil(r / res); a, b = max(j - n, 0), max(i - n, 0)
        part = np.s_[a:j + n + 1, b:i + n + 1]; bare[part] &= np.hypot(tx[part] - x, tz[part] - z) > r
    return bare
before = len(trees)
print('canopy above 3 m without a crown', round(float(uncovered().sum() / (canopy >= 3).sum()), 3))
for _ in range(4):
    depth, added = distance_transform_edt(uncovered(), sampling=res), 0
    # equal depths are common: only a stable order keeps a change in one street from moving trees in all others
    for k in np.argsort(-depth.ravel(), kind='stable'):
        j, i = divmod(int(k), tx.shape[1])
        if depth[j, i] < 2.4: break # smaller gaps are the ragged edges between round crowns
        spot = open_ground(float(tx[j, i]), float(tz[j, i]), 6); near = canopy[max(j - 4, 0):j + 5, max(i - 4, 0):i + 5]
        h = float(near.max()); radius = min(max(depth[j, i] * 1.25, .24 * h), .2 * h + 2.5)
        if h < 3.5 or not spot or not free(*spot, radius): continue
        place(species(*spot, h, radius), *spot, h, radius, True); added += 1
    if not added: break
counts['gaps'] = len(trees) - before
print('after filling', round(float(uncovered().sum() / (canopy >= 3).sum()), 3))
def nearest_tree(x, z, reach): return min((t for t in trees if t[0] in ('linden', 'maple', 'birch', 'ash', 'poplar') and math.hypot(t[1] - x, t[2] - z) < reach), key=lambda t: math.hypot(t[1] - x, t[2] - z) - .8 * t[3], default=None)
# photos show these poplars, but place them only to within the error of the camera position: the tallest tree near by takes the part
for x, z, h in ((-318, 150, 25), (226, 61, 15)):
    if any(t[0] == 'poplar' and math.hypot(t[1] - x, t[2] - z) < 15 for t in trees): continue
    found, spot = nearest_tree(x, z, 15), open_ground(x, z, 15)
    if found: found[0] = 'poplar'; found[3] = max(found[3], h)
    elif spot: add_tree('poplar', *spot, h, .2 * h, True)
    counts['poplars from photos'] = counts.get('poplars from photos', 0) + 1
# the birch row of photo 4005429402851363; spacing and sizes are estimated
for s in np.arange(2, 52, 5.5):
    p = LineString([(-90, -139), (-40, -123)]).interpolate(s); spot = open_ground(p.x, p.y, 6); h = random.uniform(12, 16)
    if spot and free(*spot, 2.9): add_tree('birch', *spot, h, .23 * h, True); counts['birch row'] = counts.get('birch row', 0) + 1
# shrubs: canopy of 1.3 to 3 m that no tree covers and that is not just the edge of a taller crown
before, soft = len(trees), gaussian_filter(canopy, .8)
soft[maximum_filter(canopy, 7) >= 3.5] = 0
for _, x, z, _, r, _ in trees:
    (j, i), n = index_of(x, z), math.ceil(r / res); a, b = max(j - n, 0), max(i - n, 0)
    part = np.s_[a:j + n + 1, b:i + n + 1]; soft[part][np.hypot(tx[part] - x, tz[part] - z) < .8 * r] = 0
for k in np.argsort(-(soft + np.random.default_rng(3).random(soft.shape) * .8).ravel(), kind='stable'):
    j, i = divmod(int(k), tx.shape[1]); h = float(soft[j, i])
    if h < 1.3 or not (spot := open_ground(float(tx[j, i]), float(tz[j, i]), 2)) or not free(*spot, .62 * h, .8): continue
    place_low('shrub', *spot, h, .62 * h, False, .6)
counts['shrubs'] = len(trees) - before
# that row by bearing from 811827242771361, 349910363281631, 3142628259304508 and the summer photo 968823457206624: three spruces by the west wing, open arches, a group on each side
row = [t for t in trees[row_start:row_end] if 245 < t[1] < 262 or t[1] > 296]
row = [['spruce', x, z, h, round(.21 * h, 2), 1] for x, z, h in ((218, -237.8, 13.5), (223.6, -240.3, 9), (227.4, -242, 11.5))] + row
trees[row_start:row_end] = row
trees = [t for t in trees if min((math.dist(t[1:3], spot) for spot in no_trees), default=9) > .5] + prop_trees
plant(trees)
trees = off_tram_bank(trees)
trees += bank_shrubs(random.Random(11), unary_union([mapped_drive, walks, blocks, *play, outline(next(d for d in bridge_decks if d.get('look') == 'steel')).buffer(.6)]))
print('trees', counts)

# ---------- trodden, shaded soil around the trunks on lawns (412566006862378, 2910265665904629), wider under big crowns
trunks = paint_edges([Polygon(c).buffer(0) for t in trees if t[0] != 'shrub' and (c := foot_outline(t[1], t[2], t[4]))], asphalt_all, paved)
mask[..., 2] = np.maximum(mask[..., 2], trunks)
# a tree in the middle of asphalt or paving stands in a square of soil, turned like the nearest kerb
hard, kerb_lines = unary_union([asphalt_all, paved]), STRtree([LineString(c) for c in curbs])
shapely.prepare(hard)
def pit(x, z, half=.65):
    line = kerb_lines.geometries[kerb_lines.nearest(Point(x, z))]; p, d = at(line, line.project(Point(x, z)))
    return Polygon([(x + d[0] * a - d[1] * b, z + d[1] * a + d[0] * b) for a, b in ((-half, -half), (half, -half), (half, half), (-half, half))])
pits = [pit(t[1], t[2]) for t in trees if t[0] != 'shrub' and hard.contains(Point(t[1], t[2]))]
print('trees in pits', len(pits))
holes = paint_edges(pits, drive)
mask = np.stack([np.minimum(mask[..., 0], 255 - holes), np.minimum(mask[..., 1], 255 - holes), np.maximum(mask[..., 2], holes)], -1)
Image.fromarray(mask).save(os.path.join(out, 'surfaces.png'), optimize=True)

# ---------- finishes that only photos show (data/reference/finishes.json)
finishes = json.load(open(os.path.join(reference, 'finishes.json'), encoding='utf8'))
for group in finishes['buildings']:
    for b in buildings:
        if b['id'] in group['ids']: b['finish'] = group['finish']

# ---------- backdrop: what the wider OSM extract and the canopy model hold beyond the mapped area
beyond = dict(roads=[], blocks=[], trees=[])
for i, pts, t in ways:
    h = t.get('highway')
    if h not in defaults or h in foot and h != 'pedestrian' or t.get('tunnel') or (num(t.get('layer'), 0) or 0) < 0: continue
    lanes = num(t.get('lanes')); rest = LineString(pts).difference(world)
    for l in getattr(rest, 'geoms', [rest]):
        if l.geom_type == 'LineString' and l.length > 4: beyond['roads'].append(dict(width=r2(lanes * 3.4 + .6 if lanes else defaults[h]), points=[[r2(x), r2(z)] for x, z in shapely.segmentize(l, 12).coords]))
for i, g, t in areas:
    if 'building' in t and t['building'] not in ('roof', 'construction', 'no') and not g.intersects(world) and g.geom_type == 'Polygon':
        levels = num(t.get('building:levels')) or 2
        beyond['blocks'].append(dict(height=r2(num(t.get('height')) or levels * 3.1 + 1), points=[[r2(x), r2(z)] for x, z in shapely.geometry.polygon.orient(g.simplify(.5), 1).exterior.coords[:-1]]))
with open(os.path.join(reference, 'far-buildings.json'), encoding='utf8') as f: beyond['blocks'] += [{k: b[k] for k in ('height', 'points', 'rows', 'glass')} for b in json.load(f)['buildings']]
far = np.random.default_rng(5)
keep_clear = unary_union([LineString(r['points']).buffer(r['width'] / 2 + 3) for r in beyond['roads']] + [Polygon(b['points']).buffer(4) for b in beyond['blocks']]); shapely.prepare(keep_clear)
for t in listed['backdrop']:
    if not world.buffer(3).contains(Point(t['x'], t['z'])) and not keep_clear.contains(Point(t['x'], t['z'])): beyond['trees'].append([t['x'], t['z'], t['height'], t['radius']])
measured = len(beyond['trees'])
# farther out nothing is known here, so scattered groves only stand in for the distance
for x, z in far.uniform(-1300, 1300, (9000, 2)):
    if abs(x) < 505 and abs(z) < 611: continue
    grove = math.sin(x * .011 + 1) + math.cos(z * .013 - x * .004) + .6 * math.sin((x + z) * .027)
    if grove < .15 or keep_clear.contains(Point(x, z)): continue
    beyond['trees'].append([r2(x), r2(z), r2(far.uniform(10, 19)), r2(far.uniform(5, 8))])
print('backdrop', {k: len(v) for k, v in beyond.items()}, 'trees from the canopy model', measured)

# ---------- street furniture
lamps = street_lamps(roads, [w for w in ways if num(w[2].get('layer'), 0) >= 0], mapped_drive, unary_union([mapped_drive.buffer(.2), blocks.buffer(1), object_area, pavilion_area.buffer(1.8), slab_bed, trams.buffer(2.6)]), deck_area, world, park)
light(lamps)
walks = STRtree([l for l in foot_lines])
benches = []
for p, t in nodes:
    if t.get('amenity') != 'bench' or not world.contains(p): continue
    l = foot_lines[int(walks.nearest(p))]; q = l.interpolate(l.project(p)); benches.append([r2(p.x), r2(p.y), round(math.atan2(q.x - p.x, q.y - p.y), 3)])
def clipped(l): c = l.intersection(world); return [g for g in getattr(c, 'geoms', [c]) if g.geom_type == 'LineString' and g.length > 1]
tracks = [dict(kind=k, points=[[r2(x), r2(z)] for x, z in shapely.segmentize(g, 6).coords], onDeck=high) for high, l, k in tram_parts(rails, high_rails) for g in clipped(l)]

area = dict(halfX=half_x, halfZ=half_z, walk=dict(x=r2((E - W) / 2 * kx), z=r2((N - S) / 2 * kz)),
            terrain=dict(step=step, columns=gx.shape[1], rows=gx.shape[0], mean=r2(heights.mean()), heights=[r2(v) for v in heights.ravel()], fine=fine_grounds(buildings, reference, ground_at, half_x, half_z)),
            buildings=buildings, curbs=curbs, marks=marks, trees=trees, lamps=lamps,
            signs=signs, benches=benches, tracks=tracks, passages=passages, arrows=arrows, paintedYards=[y['circle'] for y in finishes['paintedYards']], plainKerbs=from_yards('plainKerbs'), medians=medians, sports=sports_grounds(reference, areas), beyond=beyond, street=street)
json.dump(area, open(os.path.join(out, 'area.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print({k: len(v) for k, v in area.items() if isinstance(v, list)}, 'relief', r2(heights.max()), 'base', r2(base))
print('styles', Counter(b['style'] for b in buildings), 'species', Counter(t[0] for t in trees))
# overview for a visual check
im = Image.fromarray(np.where(mask.max(-1, keepdims=True) > 90, mask // 2 + 60, np.array([70, 105, 50], 'uint8'))).convert('RGB'); d = ImageDraw.Draw(im)
q = lambda x, z: ((x + half_x) * px, (z + half_z) * px)
for b in buildings: d.polygon([q(*p) for p in b['rings'][0]['points']], fill=b['wall'], outline='black')
for k, x, z, h, r, *_ in trees: a, b = q(x, z); s = r * px * .6; d.ellipse([a - s, b - s, a + s, b + s], outline=dict(linden='#9f6', maple='#fd5', birch='#fff', ash='#5fd', poplar='#f6f', spruce='#06f', shrub='#fa8', **{'topped-poplar': '#a3f', 'red-maple': '#a22', 'boxelder': '#bf0', 'chestnut': '#a60', 'pine': '#f40', 'old-spruce': '#03a', 'bird-cherry': '#0f0', 'larch': '#c93'})[k], width=3)
for m in marks: a, b = q(m[0], m[1]); d.line([a - m[2] * m[4] * px / 2, b - m[3] * m[4] * px / 2, a + m[2] * m[4] * px / 2, b + m[3] * m[4] * px / 2], fill='white', width=3)
for l in lamps: a, b = q(*l[:2]); d.ellipse([a - 6, b - 6, a + 6, b + 6], fill='red')
im.resize((1640, 1484)).save(os.path.join(raw if out.endswith('public/data') and options.raw.startswith(here) else out, 'overview.png'))
