"""write.py out.json [module...] : landmarks of a place as one reference file; without modules those of Weimar"""
import importlib
import json
import sys
from pathlib import Path

names = sys.argv[2:] or ['theatre', 'republic', 'wittumspalais', 'square']
made = []
for name in names:
    try:
        module = importlib.import_module(name)
    except ModuleNotFoundError:
        continue
    built = getattr(module, name)()
    made += built if isinstance(built, list) else [built]
landmarks = [one.result() for one in made]
note = 'Buildings modelled piece by piece from open photos and LoD2; made by scripts/landmarks/write.py, see world/landmark/landmark.ts for the pieces'
# bake-place.py leaves these houses out of the old town kit
buildings = [number for one in landmarks for number in one['buildings']]
json.dump(dict(note=note, buildings=buildings, landmarks=landmarks), open(sys.argv[1], 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
boards = [board for one in made for board in one.boards()]
# boards along the street are written by other scripts, their ids begin with street-
posters = Path(sys.argv[1]).with_name('sign-posters.json')
known = json.loads(posters.read_text(encoding='utf8')) if posters.exists() else {}
boards += [board for board in known.get('boards', []) if str(board.get('id', '')).startswith('street-')]
if boards:
    about = 'Signs on the buildings of landmarks.json in exact letters; made by scripts/landmarks/write.py from Front.add_sign, drawings in sign_art.py'
    json.dump({**known, 'about': about, 'boards': boards}, open(posters, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print([(one['id'], sum(len(front['pieces']) for front in one['fronts'])) for one in landmarks])
