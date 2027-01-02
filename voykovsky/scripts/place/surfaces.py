"""Which surfaces of src/materials/place-surfaces.ts a finished area.json needs; the app throws for one that place.json does not list"""
import json, re

names = ('plainTile', 'clayTile', 'slate', 'limePlaster', 'sandstone', 'smoothStone', 'travertine', 'timber', 'profiledSheet', 'waveSheet', 'boards', 'siding', 'whiteBrick', 'evenBrick', 'fineBrick', 'paintedBrick', 'redBrick', 'wornConcrete', 'roadAsphalt', 'graniteSlabs', 'ballast')
# what the builders of src/world take without a word in the data
of_village = ('timber', 'boards', 'siding', 'redBrick', 'wornConcrete', 'profiledSheet', 'waveSheet')
of_fences = {'brick-posts': ('redBrick',), 'pale-brick-posts': ('redBrick',), 'picket': ('timber', 'boards'), 'board-fence': ('timber', 'boards'), 'corrugated': ('profiledSheet',), 'diamond-concrete': ('wornConcrete',)}

def list_surfaces(place, area):
    """place.json's own list first, then what the data uses"""
    landmarks = place.out / 'landmarks.json'
    found = {*named_in(area), *(named_in(json.loads(landmarks.read_text('utf8'))) if landmarks.exists() else ())}
    if any('village' in b for b in area['buildings']): found |= {*of_village}
    if any('town' in b for b in area['buildings']): found.add('timber')
    if area.get('railway'): found.add('ballast')
    for fence in area['street']['barriers']: found |= {*of_fences.get(fence['kind'], ())}
    own = place.settings.get('surfaces', [])
    return [*own, *(n for n in names if n in found and n not in own)]

def named_in(value):
    if isinstance(value, dict): return {n for v in value.values() for n in named_in(v)}
    if isinstance(value, list): return {n for v in value for n in named_in(v)}
    return {value} if value in names else set()

def write_surfaces(place, area):
    """Changes only that one list in place.json"""
    path = place.folder / 'place.json'; text = path.read_text('utf8'); listed = list_surfaces(place, area)
    if listed == place.settings.get('surfaces', []): return
    entry = f'"surfaces": {json.dumps(listed)}'
    text = re.sub(r'"surfaces"\s*:\s*\[[^\]]*\]', entry, text) if 'surfaces' in place.settings else re.sub(r'\{', '{ ' + entry + ',', text, count=1)
    path.write_text(text, 'utf8'); print('place.json surfaces:', *listed)
