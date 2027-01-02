"""The list `moreTrees` in place.json: kinds of trees that only places which plant them make pictures for (src/trees/tree-species.ts)"""
import json, re

kinds = ['apple', 'thuja', 'forest-pine']

def write_more_trees(place, area):
    """Changes only that one list in place.json"""
    path = place.folder / 'place.json'; text = path.read_text('utf8'); planted = {tree[0] for tree in area['trees']}
    listed = [kind for kind in kinds if kind in planted]
    if listed == place.settings.get('moreTrees', []): return
    entry = f'"moreTrees": {json.dumps(listed)}'
    text = re.sub(r'"moreTrees"\s*:\s*\[[^\]]*\]', entry, text) if 'moreTrees' in place.settings else re.sub(r'\{', '{ ' + entry + ',', text, count=1)
    path.write_text(text, 'utf8'); print('place.json moreTrees:', *listed)
