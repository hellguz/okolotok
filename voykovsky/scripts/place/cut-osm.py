"""Cut the OSM extract of a place out of a larger one: python scripts/place/cut-osm.py <place folder> <extract.json> [--streets file] [--margin 300]"""
import argparse, json
from pathlib import Path
from place_settings import Place

def main():
    options = argparse.ArgumentParser()
    options.add_argument('place'); options.add_argument('source')
    options.add_argument('--streets', help='second file whose ways carry the geometry that the first one lacks')
    options.add_argument('--margin', type=float, default=300)
    options = options.parse_args()
    place = Place(options.place)
    elements = read(options.source)
    if options.streets: elements = with_streets(elements, read(options.streets))
    kept = [e for e in elements if is_near(e, place, options.margin)]
    unshaped = sum(e['type'] == 'way' and not e.get('geometry') for e in kept)
    place.raw.mkdir(parents=True, exist_ok=True)
    (place.raw / 'osm.json').write_text(json.dumps(dict(about='© OpenStreetMap contributors, ODbL', elements=kept), ensure_ascii=False, separators=(',', ':')), 'utf8')
    print(f'{len(kept)} of {len(elements)} elements kept')
    if unshaped: print(f'WARNING: {unshaped} ways have no geometry; ask Overpass with `out geom` (scripts/fetch-osm.mjs) to get their shapes')

def read(path): return json.loads(Path(path).read_text('utf8'))['elements']

def with_streets(elements, streets):
    shapes = {(e['type'], e['id']): e for e in streets if e.get('geometry')}
    known = {(e['type'], e['id']) for e in elements}
    return [{**e, **({'geometry': shapes[e['type'], e['id']]['geometry']} if (e['type'], e['id']) in shapes else {})} for e in elements] + [e for key, e in shapes.items() if key not in known]

def points_of(e):
    if e['type'] == 'node': return [e]
    parts = [e.get('geometry', [])] if e['type'] == 'way' else [m.get('geometry', []) for m in e.get('members', [])]
    return [p for part in parts for p in part if p] or [e[k] for k in ('center',) if k in e]

def is_near(e, place, margin):
    local = [place.to_local(p['lon'], p['lat']) for p in points_of(e)]
    if not local: return False
    xs, zs = zip(*local)
    return min(xs) < place.half_x + margin and max(xs) > -place.half_x - margin and min(zs) < place.half_z + margin and max(zs) > -place.half_z - margin

if __name__ == '__main__': main()
