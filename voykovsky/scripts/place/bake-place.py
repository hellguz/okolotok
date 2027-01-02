"""Turns a place folder (place.json, data/raw/osm.json, data/reference) into public/data; run: python scripts/place/bake-place.py <place folder>"""
import argparse, importlib.util, json, sys
from collections import Counter
from pathlib import Path
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union
here = Path(__file__).resolve().parent
sys.path[:0] = [str(here), str(here.parent), str(here.parent / 'landmarks')]
import furniture
from ground import Ground, on_paving
from houses import read_houses
from openings import add_doors, ways_through
from osm_map import read_osm
from paving_pattern import paving_pattern
from place_settings import Place, lines_of, merged, r2, rounded
from planting import plant
from road_net import read_roads
from street_details import street_details
from street_lines import Paint, kerbs
from street_level import kerb_circles, street_things
from surfaces import write_surfaces
from more_trees import write_more_trees
from far_surroundings import read_far_surroundings
from ponds import add_ponds
from terrain import Terrain
from mounds import heaps
from village import add_village, take_things
from place_settings import at

def main():
    parser = argparse.ArgumentParser(); parser.add_argument('place'); parser.add_argument('--kits', nargs='*', default=[], help='folders with scripts of model kits that are not merged yet'); parser.add_argument('--raw', help='another data/raw')
    args = parser.parse_args(); sys.path += [str(Path(k).resolve()) for k in args.kits]
    place = Place(args.place, args.raw); osm = read_osm(place); terrain = Terrain(place); net = read_roads(place, osm)
    buildings, footprints, tags = read_houses(place, osm, net, terrain)
    blocks = unary_union([f.buffer(0) for f in footprints] or [Polygon()])
    # passages and street.replaced count the buildings, so whatever is no house leaves the list before that
    village = place.corrections('village', None); things = take_things(buildings, footprints, tags, village) if village else []
    counted = list(buildings)
    walls = add_doors(place, osm, buildings); passages, floors = ways_through(net, walls, buildings, footprints)
    if buildings: dress(place, buildings, footprints, tags)
    replaced = place.corrections('landmarks', {}).get('buildings', [])
    ground = Ground(place, osm, net, buildings, blocks, floors, [f.buffer(0) for b, f in zip(buildings, footprints) if b['id'] in replaced])
    curbs = kerbs(net, blocks, place.world); paint = Paint(place, net, osm, blocks)
    barriers, hedges = furniture.barriers(place, osm, net, blocks)
    rails = unary_union([l.buffer(2.6) for l, _ in net.rails] + [Polygon(p).buffer(1) for _, p, _ in net.platforms if len(p) > 3] or [Polygon()])
    raised = unary_union([l.buffer(2) for l, _ in net.raised + net.steps] or [Polygon()])
    blocked = unary_union([net.drive.buffer(.7), blocks.buffer(1.8), rails, raised, *(g.difference(net.beds).buffer(.5) for m, g in net.walks.items() if m not in ('lawn', *([] if place.rules.get('treesOffSquares') else on_paving)))])
    play = unary_union(ground.play or [Polygon()])
    objects, solids = furniture.small_things(place, osm, net, blocks, ground.hard)
    clear = unary_union([blocked, play, *(LineString(b['points']).buffer(.6) for b in barriers)])
    # a tree that the map or a photo shows may stand in a footway, only drives, houses and rails push it out
    trees = plant(place, osm, clear, unary_union([net.drive.buffer(.4), blocks.buffer(.8), rails, raised]), ground.hard)
    lamps = furniture.lamps(place, osm, net, unary_union([net.drive.buffer(.2), blocks.buffer(1), rails, raised, play]))
    print('trees in pits', ground.paint(trees, curbs)); paving_pattern(place, ground, osm)
    details, detail_solids, ramps = street_details([(p, t) for _, p, t in osm.nodes], [(r.line, r.width, r.lanes, r.kind, r.tags) for r in net.roads] or [], net.foot_lines, place.world, net.drive, net.drive, unary_union([paint.zebra, rails, raised, blocks]), Polygon(), at)
    details = [d for d in details if (d[0] != 'tactile' or place.rules['tactilePlates']) and (d[0] != 'drain' or place.rules.get('roadDrains', True))]
    details += [[d['kind'], d['x'], d['z'], d.get('angle', 0)] for d in place.corrections('added-objects', {}).get('details', [])]
    street = dict(rise=dict(x=0, z=0, step=1, columns=2, rows=2, fine=[0, 0, 0, 0], heights=[0, 0, 0, 0]), decks=[], masonry=[], columns=[], deckMarks=[], barriers=barriers, objects=objects, details=details, props=[], ramps=ramps, pavilions=[], hedges=hedges, masts=[], cables=place.corrections('added-objects', {}).get('cables', []), solids=solids + detail_solids, screens=[], ledges=[], replaced=[])
    area = dict(halfX=place.half_x, halfZ=place.half_z, walk=place.settings.get('walk') or dict(x=place.half_x - 10, z=place.half_z - 10), terrain=terrain.record(heaps(place)), buildings=buildings, curbs=curbs, marks=paint.marks, trees=trees, lamps=lamps,
        signs=paint.signs + furniture.signs(place, osm, net, blocks), benches=furniture.benches(place, osm, net), tracks=tram_tracks(place, net), passages=passages, arrows=paint.arrows, paintedYards=[], plainKerbs=[], medians=[], sports=place.corrections('sports-grounds', []), beyond=read_far_surroundings(place, osm), street=street)
    signs = empty_signs(); add_railway(place, net, area, signs, terrain.level)
    photos = place.corrections('street-level', None)
    if photos:
        street['details'] = details + street_things(photos); area['paintedYards'] = kerb_circles(photos, area['curbs'])
        if photos.get('sunkKerbs'): area['sunkKerbs'] = kerb_circles(photos, area['curbs'], 'sunkKerbs')
    cars = add_village(area, net.drive, village, things) if village else []
    # rows of crowd barriers may stand on asphalt, no other fence crosses a lane
    street['barriers'] = [b for kind in ('crowd', None) for b in outside([b for b in street['barriers'] if (b['kind'] == 'crowd') == (kind == 'crowd')], blocks.buffer(.2) if kind else unary_union([blocks.buffer(.2), net.drive]))]
    # those of the kit come without the mark of a guess
    area['trees'] = [[*t, 1] if len(t) == 5 else t for t in area['trees']]
    area = merged(area, place.corrections('area-keys', {}))
    add_ponds(area, place.corrections('ponds', {}).get('ponds', []))
    landmarks = place.corrections('landmarks', None)
    if landmarks:
        from place_landmarks import place_landmarks
        place_landmarks(area, landmarks['landmarks'])
    check_numbers(place, area, counted)
    write(place, area, signs, net, osm, cars); write_surfaces(place, area); write_more_trees(place, area)
    print({k: len(v) for k, v in area.items() if isinstance(v, list)}, {k: len(v) for k, v in street.items() if isinstance(v, list) and v})
    print('styles', Counter(b['style'] for b in buildings), 'levels', dict(sorted(Counter(b['levels'] for b in buildings).items())), 'roofs', Counter(b['roofShape'] for b in buildings), Counter(b['town']['style'] for b in buildings if 'town' in b))

def check_numbers(place, area, counted):
    """Stops the bake if a number in passages or street.replaced no longer means the building it was given for"""
    moved = next((k for k, b in enumerate(counted) if k >= len(area['buildings']) or area['buildings'][k]['id'] != b['id']), None)
    if moved is not None: raise ValueError(f"building {moved} was {counted[moved]['id']} when it was counted: take buildings out before ways_through(), add them only at the end")
    wanted = {*place.corrections('station-hall', {}), *(str(i) for landmark in place.corrections('landmarks', {}).get('landmarks', []) for i in landmark['buildings'])}
    present = {k for k, b in enumerate(counted) if str(b['id']) in wanted}
    if present != {*area['street']['replaced']}: raise ValueError(f"street.replaced holds {sorted(area['street']['replaced'])}, but the buildings to replace are {sorted(present)}")

def dress(place, buildings, footprints, tags):
    """The houses of an old town come from its kit; rules for it lie in the place as town-styles.json"""
    rules = place.corrections('town-styles', None)
    if rules is None: return
    rules = {**rules, 'houses': merged(rules['houses'], place.corrections('house-readings', {}).get('houses', {}))}
    if importlib.util.find_spec('old_town') is None: print('WARNING: town-styles.json is there but scripts/old_town.py is not: plain houses'); return
    from old_town import add_old_town
    known = {str(b['id']): dict(levels=b['levels'], height=b['height']) for b in buildings if place.corrections('houses-measured', None)}
    shared = alike(tags, buildings, rules)
    houses = {i: {**known.get(i, {}), **shared.get(i, {}), **rules['houses'].get(i, {})} for i in {*known, *shared, *rules['houses']}}
    # landmarks that a kit models itself keep their plain record
    add_old_town(buildings, footprints, tags, {**rules, 'houses': houses}, skip=place.corrections('landmarks', {}).get('buildings', []))

def outside(barriers, blocks):
    """Fences without the pieces that would run through a house"""
    kept = []
    for b in barriers:
        line = LineString(b['points'])
        if b.get('onDeck') or line.intersection(blocks).length < 1: kept.append(b); continue
        kept += [{**b, 'points': rounded(l.coords)} for l in lines_of(line.difference(blocks))]
    return kept

def alike(tags, buildings, rules):
    """All parts of one building get one style and one wall colour; public buildings are plastered in light colours, never bare brick by chance"""
    public = ('theatre', 'public', 'civic', 'government', 'museum', 'school', 'university', 'townhall', 'train_station')
    sizes = Counter(t.get('parent', str(b['id'])) for t, b in zip(tags, buildings)); found = {}
    for t, b in zip(tags, buildings):
        i = t.get('parent', str(b['id'])); own = rules['houses'].get(i, {})
        isPublic = t.get('building') in public or t.get('amenity') in ('theatre', 'townhall') or t.get('tourism') == 'museum'
        if sizes[i] < 2 and not isPublic: continue
        style = own.get('style') or ('classicist' if isPublic else 'classicist' if b['levels'] > 1 else None)
        walls = rules['styles'][style or 'classicist']['walls']
        found[str(b['id'])] = {**({'style': style} if style else {}), 'wall': own.get('wall') or (b['wall'] if t.get('building:colour', '').startswith('#') else walls[int(i) % len(walls)])}
    return found

def add_railway(place, net, area, signs, level):
    if not any(t['railway'] == 'rail' for _, t in net.rails): return
    if importlib.util.find_spec('railway') is None: print('WARNING: scripts/place/railway.py is missing: no tracks and platforms'); return
    from railway import bake_railway, merge_railway
    # the fences of the map are in area.street.barriers already
    settings = merged(place.settings, {'railway': {'fences': False}})
    merge_railway(area=area, signs=signs, result=bake_railway(elements=json.loads((place.raw / 'osm.json').read_text('utf8'))['elements'], place=settings, level=level, halls=place.corrections('station-hall', None)))

def tram_tracks(place, net): return [dict(kind='tram', points=rounded(l.segmentize(6).coords), onDeck=0) for line, t in net.rails if t['railway'] == 'tram' for l in lines_of(line.intersection(place.world))]

def empty_signs(): return dict(walls=[], boards=[], solids=[], objects=[], fronts=[], mansards=[])

def write(place, area, signs, net, osm, cars):
    save = lambda path, value: path.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':')), 'utf8')
    save(place.out / 'area.json', area)
    # files of later steps start empty, so that the app opens a place that is only half baked
    for name, value in (('signs', signs), ('parked-cars', {'cars': []}), ('drains', []), ('car-ways', [])):
        if name == 'signs' or not (place.out / f'{name}.json').exists(): save(place.out / f'{name}.json', value)
    save(place.baked / 'yard-cars.json', cars)
    lanes = [dict(width=r2(r.width), lanes=max(int(r.lanes or 2), 1), points=rounded(r.line.coords)) for r in net.big_roads if r.line.length > 8]
    save(place.out / 'lanes.json', lanes)
    drive = dict(drive=[[rounded(ring.coords) for ring in (g.exterior, *g.interiors)] for g in getattr(net.drive, 'geoms', [net.drive]) if g.geom_type == 'Polygon'],
        roads=[dict(kind=r.kind, width=r2(r.width), lanes=r.lanes and int(r.lanes), isOneWay=r.tags.get('oneway') == 'yes', service=r.tags.get('service'), points=rounded(r.line.coords)) for r in net.roads],
        rails=[rounded(l.coords) for l, t in net.rails if t['railway'] == 'tram'], crossings=[rounded(l.coords) for l, _ in net.crossings if l.intersects(place.world)],
        crossingPoints=[dict(at=[r2(p.x), r2(p.y)], hasSignals='traffic_signals' in (t.get('crossing'), t.get('crossing:signals')) or t.get('crossing:signals') == 'yes') for _, p, t in osm.nodes if t.get('highway') == 'crossing' and p.within(place.world)],
        signals=[[r2(p.x), r2(p.y)] for _, p, t in osm.nodes if t.get('highway') == 'traffic_signals' and p.within(place.world)])
    save(place.baked / 'drive.json', drive)
    save(place.baked / 'osm-used.json', dict(elements=as_overpass(place, osm)))

def without_contacts(tags):
    """Mail addresses and phones of shops stand in the open map, but no script needs them"""
    return {k: v for k, v in tags.items() if k.split(':')[0] not in ('contact', 'email', 'phone', 'fax')}

def as_overpass(place, osm):
    """The corrected map in the form of the raw extract, for the scripts that run after this one"""
    spot = lambda x, z: dict(zip(('lon', 'lat'), (round(v, 8) for v in place.to_earth(x, z))))
    return [dict(type='node', id=i, tags=without_contacts(tags), **spot(p.x, p.y)) for i, p, tags in osm.nodes] + [dict(type='way', id=i, tags=without_contacts(tags), geometry=[spot(*p) for p in points]) for i, points, tags in osm.ways]

main()
