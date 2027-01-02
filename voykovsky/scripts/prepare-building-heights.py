"""Best known height and floor count per OSM building, each with its source, and Overture against OSM; run: .venv/Scripts/python scripts/prepare-building-heights.py"""
import json, os, re
from collections import Counter
import numpy as np, shapely
from shapely.geometry import shape
from shapely.ops import unary_union
from geometry_area import canopy_sampler, is_building, load_json, load_osm, number, raw, reference, surfaces_of, to_local, world

default_levels = dict(kindergarten=2, school=4, apartments=9)
fallback_tags = {'building:material': 'material', 'building:colour': 'wallColour', 'roof:shape': 'roofShape', 'roof:colour': 'roofColour', 'roof:material': 'roofMaterial', 'roof:angle': 'roofAngle'}

def main():
    shapes = load_osm(os.path.join(raw, 'osm-pad.json'))
    buildings = [(k, i, g, t) for k, i, g, t in shapes if is_building(t)]
    photos = load_json(os.path.join(reference, 'facades.json'))['buildings']
    overture = [f for kind in ('building', 'building_part') for f in load_json(os.path.join(raw, f'overture-{kind}.json'))['features']]
    designs = load_json(os.path.join(reference, 'facade-designs.json'))['buildings']
    by_osm = {osm_id(f): f for f in overture if osm_id(f)}
    whole = [b for b in buildings if 'building' in b[3] and b[0] != 'node']
    result = {str(i): describe(k, i, g, t, photos.get(str(i)), designs.get(str(i), {}), by_osm.get((k, i)), whole) for k, i, g, t in buildings}
    extra = extra_footprints(overture, shapes)
    with open(os.path.join(reference, 'building-heights.json'), 'w', encoding='utf8') as f:
        json.dump(dict(about='Metres above the lowest ground at the walls. levels is the value to use; height only multiplies it by an assumed storey height, so bake-area.py should keep its own. Every candidate keeps its source, and photos win over the map. mapFallback is only for buildings that no photo shows.',
            attribution=['© OpenStreetMap contributors, ODbL', 'Overture Maps Foundation, ODbL', 'Microsoft Global ML Building Footprints, ODbL', 'floor counts seen in photos: Mapillary contributors, CC BY-SA 4.0'],
            buildings=result, extraFootprints=extra), f, ensure_ascii=False, indent=1)
    report(buildings, result, overture, by_osm, extra)

def osm_id(feature):
    source = feature['properties']['sources'][0]
    if source['dataset'] != 'OpenStreetMap': return None
    kind, number_ = re.match(r'([nwr])(\d+)', source['record_id']).groups()
    return dict(n='node', w='way', r='relation')[kind], int(number_)

def seen_levels(text):
    """'7-8' -> (7, 8, sure), 'about 14' -> (14, 14, unsure)"""
    found = [int(v) for v in re.findall(r'\d+', str(text or ''))]
    return (found[0], found[-1], 'about' not in str(text)) if found else None

def counted_text(photo):
    """The floors field, or a floorsSeen text that is a bare number or range; other texts are partial counts"""
    if photo.get('floors'): return photo['floors']
    found = re.match(r'(\d+)(-\d+)?( plus a low attic)?$', str(photo.get('floorsSeen', '')))
    return photo['floorsSeen'].replace(' plus a low attic', '') if found and isinstance(photo['floorsSeen'], str) else found and found[0]

def describe(kind, i, g, t, photo, design, overture, whole):
    text = counted_text(photo or {})
    mapped, seen = number(t.get('building:levels')), seen_levels(text)
    levels = [dict(value=mapped, source='map: OSM building:levels', confidence='medium')] if mapped else []
    if seen:
        sure = 'high' if seen[2] and seen[0] == seen[1] and photo['confidence'] == 'high' else 'medium' if photo['confidence'] != 'low' else 'low'
        agrees = mapped and seen[0] <= mapped <= seen[1]
        value = mapped if agrees else seen[1]
        first = dict(value=value, source=f"photo: {text} floors" + (', agrees with the map' if agrees else ''), confidence='high' if agrees and sure != 'low' else sure)
        doubtful = not agrees and (not seen[2] or sure == 'low')
        levels = levels + [first] if doubtful and levels else [first] + levels
    # decided by looking at the photos again; the note says why
    if 'levels' in design: levels = [dict(value=design['levels'], source='photos looked at again: ' + design['levelsNote'], confidence=design.get('levelsConfidence', 'high'))] + levels
    use = t.get('building', 'part')
    if not levels: levels = [dict(value=default_levels.get(use, 1), source='guess from the building type', confidence='low')]
    best = levels[0]
    storey = storey_height(t, best['value'])
    heights = [dict(value=round(best['value'] * storey + (1.0 if best['value'] > 2 else .3), 1), source=f"{best['value']:g} levels x {storey} m + roof edge", confidence='low' if best['confidence'] == 'low' else 'medium')]
    tagged = number(t.get('height'))
    if tagged: heights.insert(0, dict(value=tagged, source='map: OSM height', confidence='medium'))
    parent = next((o[1] for o in whole if 'building' not in t and o[2].intersection(g).area > .9 * g.area), None)
    fallback = {name: t[tag] for tag, name in fallback_tags.items() if tag in t}
    return dict(type=kind, address=' '.join(filter(None, (t.get('addr:street'), t.get('addr:housenumber')))), use=use, partOf=parent, insideModel=bool(g.intersects(world)), footprint=round(g.area, 1),
        height=heights[0], levels=best, parts=[dict(name=p['name'], levels=p['levels'], note=p.get('levelsNote', '')) for p in design.get('parts', []) if 'levels' in p], otherHeights=heights[1:], otherLevels=levels[1:], overtureId=overture['properties']['id'] if overture else None,
        mapFallback=dict(source='map', confidence='low', **fallback) if fallback else None)

def storey_height(t, levels):
    """The same storey heights as bake-area.py; no source in this experiment measures them"""
    if t.get('building:architecture') == 'stalinist_neoclassicism': return 3.3
    return 3.4 if levels <= 2 or t.get('building') in ('school', 'kindergarten', 'university', 'office', 'public', 'retail', 'commercial') else 3.0

def local_shape(feature): return shapely.transform(shape(feature['geometry']), lambda c: np.column_stack(to_local(c[:, 0], c[:, 1])))

def extra_footprints(overture, shapes):
    """Footprints that only machine learning found; no date and no confidence come with them"""
    canopy, surfaces = canopy_sampler(os.path.join(raw, 'canopy-v2.tif')), surfaces_of(shapes)
    razed = unary_union([g for k, _, g, t in shapes if 'was:building' in t and g.geom_type in ('Polygon', 'MultiPolygon')])
    result = []
    for f in overture:
        if osm_id(f): continue
        g = local_shape(f); x0, z0, x1, z1 = g.bounds
        x, z = np.meshgrid(np.arange(x0, x1, .7), np.arange(z0, z1, .7)); inside = shapely.contains_xy(g, x, z)
        result.append(dict(overtureId=f['properties']['id'], source=f['properties']['sources'][0]['dataset'], confidence='low', footprint=round(g.area, 1), insideModel=bool(g.intersects(world)),
            onRoads=round(g.intersection(surfaces['drive']).area / g.area, 2), onMappedBuildings=round(g.intersection(surfaces['blocks']).area / g.area, 2),
            onDemolished=round(g.intersection(razed).area / g.area, 2), underCanopy=round(float((canopy(x, z)[inside] >= 3).mean()), 2) if inside.any() else None, points=[[round(a, 2), round(b, 2)] for a, b in g.exterior.coords[:-1]]))
    return result

def report(buildings, result, overture, by_osm, extra):
    ids = {(k, i) for k, i, _, _ in buildings}
    print('OSM buildings', len(ids), 'in Overture', len(ids & by_osm.keys()), 'missing there', [(k, i, t.get('building')) for k, i, _, t in buildings if (k, i) not in by_osm])
    print('Overture OSM records not used here', [(k, f['properties'].get('class')) for k, f in by_osm.items() if k not in ids])
    overlaps, levels = [], []
    for k, i, g, t in buildings:
        f = by_osm.get((k, i))
        if not f or k == 'node': continue
        o = local_shape(f); overlaps.append((o.intersection(g).area / o.union(g).area, i)); levels.append((number(t.get('building:levels')), f['properties'].get('num_floors'), i))
        for tag, name in (('height', 'height'), ('building:material', 'facade_material'), ('roof:shape', 'roof_shape'), ('building:colour', 'facade_color')):
            if (tag in t) != (name in f['properties']): print('only one has', tag, i, t.get(tag), f['properties'].get(name))
    print('footprint overlap min/median', min(overlaps), np.median([o[0] for o in overlaps]), 'below .99:', [o for o in overlaps if o[0] < .99])
    print('levels that differ', [v for v in levels if (v[0] or 0) != (v[1] or 0)])
    inside = [b for b in result.values() if b['insideModel']]
    print('inside the model', len(inside), 'height confidence', Counter(b['height']['confidence'] for b in inside), 'levels', Counter(b['levels']['confidence'] for b in inside), Counter(b['levels']['source'].split(':')[0] for b in inside))
    print('conflicts', [(i, b['levels'], b['otherLevels']) for i, b in result.items() if b['otherLevels'] and b['otherLevels'][0]['value'] != b['levels']['value']])
    print('extra', len(extra), 'inside', sum(e['insideModel'] for e in extra), 'area', sum(e['footprint'] for e in extra), 'on roads > half', sum(e['onRoads'] > .5 for e in extra), 'on demolished > half', sum(e['onDemolished'] > .5 for e in extra), 'under canopy > half', sum((e['underCanopy'] or 0) > .5 for e in extra), 'over 100 m2', [(e['footprint'], e['onRoads'], e['underCanopy']) for e in extra if e['footprint'] > 100])

main()
