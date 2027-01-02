"""The smallest place that the app can show: 420 x 380 m of flat lawn, one road with footways, five houses and ten trees. It has no trams, lamps, drains, bridges, drawn tyre tracks or far surroundings, and people only with --people.
Run beside bake-plate.py, bake-soil.py and bake-water.py: python -X utf8 scripts/make-testplace.py [--people] [folder], then build the app with place=testplace"""
import json, math, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

root = Path(__file__).resolve().parent.parent
has_people = '--people' in sys.argv
names = [word for word in sys.argv[1:] if not word.startswith('--')]
folder = Path(names[0]) if names else root / ('testplace-people' if has_people else 'testplace')
data = folder / 'public/data'
data.mkdir(parents=True, exist_ok=True)
half_x, half_z = 210, 190
# half of the road, and the outer edge of the footways beside it
road, footway = 3.5, 6.5

def write(name, value, to=data): (to / name).write_text(json.dumps(value, ensure_ascii=False), encoding='utf8')

def make_house(number, x, z, length, depth, style, levels, is_hipped):
    """The front with the door looks to the road at z = 0; the points go round with the outside on the left"""
    points = [[x, z], [x + length, z], [x + length, z + depth], [x, z + depth]]
    front = 0 if z > 0 else 2
    a, b, c, d = points
    if is_hipped:
        rise, inset = depth * .3, depth / 2
        e, f = [x + inset, z + depth / 2], [x + length - inset, z + depth / 2]
        triangles = [(a, e, b), (b, e, f), (b, f, c), (c, f, d), (d, f, e), (d, e, a)]
    else:
        rise, e, f, triangles = 0, None, None, [(a, c, b), (a, d, c)]
    # corners in the order that faces up
    roof = [value for triangle in triangles for p in triangle for value in (p[0], rise if p is e or p is f else 0, p[1])]
    return {
        'id': number, 'name': f'House {number}', 'style': style, 'levels': levels, 'height': levels * 3 + 1, 'ground': 0, 'groundTop': 0,
        'wall': '#c9b48f', 'trim': '#e2dccd', 'brick': style == 'brick', 'roofColour': '#7d4a3a' if is_hipped else '#8e908e', 'hipped': is_hipped,
        'rings': [{'points': points, 'street': [int(edge == front) for edge in range(4)], 'side': [-1] * 4, 'party': [0] * 4}],
        'look': None, 'part': '', 'sides': [], 'design': {}, 'roof': roof,
        'doors': [{'ring': 0, 'edge': front, 'at': length / 2, 'main': True}], 'shops': [],
    }

houses = [make_house(1, -70, 14, 30, 13, 'stalinist', 4, True), make_house(2, -20, 14, 40, 12, 'panel', 5, False), make_house(3, 40, 14, 14, 10, 'small', 1, True),
          make_house(4, -60, -28, 24, 14, 'brick', 3, True), make_house(5, 10, -30, 36, 16, 'public', 2, False)]
kinds = ['linden', 'maple', 'birch', 'spruce', 'chestnut', 'linden', 'poplar', 'pine', 'ash', 'shrub']
heights = [14, 11, 13, 15, 12, 9, 18, 14, 12, 1.5]
trees = [[kind, -90 + i * 20, (-1) ** i * 9.5, height, round(height * .22, 2)] for i, (kind, height) in enumerate(zip(kinds, heights))]
step = 10
columns, rows = 2 * half_x // step + 1, 2 * half_z // step + 1
none = {'x': 0, 'z': 0, 'step': 1, 'columns': 2, 'rows': 2, 'fine': [0, 0, 0, 0], 'heights': [0] * 4}
write('area.json', {
    'halfX': half_x, 'halfZ': half_z, 'walk': {'x': half_x - 10, 'z': half_z - 10},
    'terrain': {'step': step, 'columns': columns, 'rows': rows, 'mean': 0, 'heights': [0] * columns * rows, 'fine': []},
    'buildings': houses, 'curbs': [[[-half_x, -road], [half_x, -road]], [[half_x, road], [-half_x, road]]],
    'marks': [[x, 0, 1, 0, 3, .12] for x in range(-200, 201, 8)], 'trees': trees,
    **{key: [] for key in ('arrows', 'medians', 'lamps', 'signs', 'benches', 'passages', 'paintedYards', 'plainKerbs', 'tracks', 'sports')},
    'street': {'rise': none, **{key: [] for key in ('decks', 'masonry', 'columns', 'deckMarks', 'barriers', 'objects', 'details', 'props', 'ramps', 'pavilions', 'hedges', 'masts', 'cables', 'solids', 'screens', 'replaced')}},
    'beyond': {'roads': [], 'blocks': [], 'trees': []},
})
write('parked-cars.json', {'cars': []})
write('signs.json', {key: [] for key in ('walls', 'boards', 'solids', 'objects', 'fronts', 'mansards')})
write('glyphs.json', {})
write('car-ways.json', [])
write('lanes.json', [{'width': 2 * road, 'lanes': 2, 'points': [[-half_x, 0], [half_x, 0]]}])

def middles(size, half): return (np.arange(size) + .5) * 2 * half / size - half
def as_byte(values): return np.clip(np.round(values * 255), 0, 255).astype('uint8')
def save(name, *channels): Image.fromarray(np.stack(channels, -1)).save(data / name, optimize=True)

wide, high = 2048, round(2048 * half_z / half_x)
z = np.abs(middles(high, half_z))[:, None] * np.ones((1, wide))
reach = .31
save('surfaces.png', as_byte(.5 + (road - z) / 2 / reach), as_byte(.5 + np.minimum(z - road, footway - z) / 2 / reach), np.zeros((high, wide), 'uint8'))
wide, high = wide // 2, high // 2
z = np.abs(middles(high, half_z))[:, None] * np.ones((1, wide))
save('surface-kinds.png', np.where(z < road + 1, 128, 0).astype('uint8'), np.where(z < road, 135, 128).astype('uint8'), np.zeros((high, wide), 'uint8'))

for bake in ('soil', 'water', 'plate'): subprocess.run([sys.executable, '-X', 'utf8', str(root / f'scripts/bake-{bake}.py'), str(data)], check=True, cwd=root)
# drains are guessed by the bake for water; a place may have none
write('drains.json', [])

if has_people:
    columns, rows = 4 * half_x, 4 * half_z
    across, down = np.meshgrid(middles(columns, half_x), middles(rows, half_z))
    is_free = np.ones((rows, columns), bool)
    for house in houses:
        (x0, z0), _, (x1, z1), _ = house['rings'][0]['points']
        is_free &= (across < x0) | (across > x1) | (down < z0) | (down > z1)
    for _, x, tree_z, *_ in trees: is_free &= np.hypot(across - x, down - tree_z) > .5
    room = np.minimum(nd.distance_transform_edt(is_free) * .5, 5.1)
    puddles = np.asarray(Image.open(data / 'water-ground.png').convert('RGB'))[..., 0]
    save('walk-field.png', np.round(room / .02).astype('uint8'), np.zeros((rows, columns), 'uint8'), puddles)
    # a footway on each side, a crossing in the middle, and a path to the door of every house
    nodes, edges, ends = [], [], []
    def add_node(x, z): nodes.append([x, z, 0]); return len(nodes) - 1
    def add_edge(a, b, kind=0, crossing=-1): edges.append({'a': a, 'b': b, 'kind': kind, 'level': 0, 'crossing': crossing, 'points': [nodes[a][:2], nodes[b][:2]]})
    middle = []
    for side in (-1, 1):
        line = side * (road + footway) / 2
        doors = {(house['rings'][0]['points'][0][0] + house['rings'][0]['points'][1][0]) / 2: number for number, house in enumerate(houses) if house['rings'][0]['points'][0][1] * side > 0}
        stops = sorted([-half_x + 2, 5, half_x - 2, *doors])
        line_nodes = [add_node(x, line) for x in stops]
        middle.append(line_nodes[stops.index(5)])
        for a, b in zip(line_nodes, line_nodes[1:]): add_edge(a, b)
        for node, x in ((line_nodes[0], -half_x - 4), (line_nodes[-1], half_x + 4)): ends.append({'kind': 'edge', 'node': node, 'inside': [x, line], 'building': -1})
        for x, number in doors.items():
            corners = houses[number]['rings'][0]['points']
            wall = corners[0][1] if side > 0 else corners[2][1]
            door = add_node(x, wall - side * .8)
            add_edge(line_nodes[stops.index(x)], door, 1)
            ends.append({'kind': 'home', 'node': door, 'inside': [x, wall + side * .8], 'building': number})
    add_edge(*middle, 5, 0)
    metres = round(sum(math.dist(nodes[e['a']][:2], nodes[e['b']][:2]) for e in edges))
    write('walk-network.json', {'kinds': ['footway', 'path', 'drive', 'steps', 'passage', 'crossing', 'link'], 'nodes': nodes, 'edges': edges, 'ends': ends,
                                'crossings': [{'kind': 'road', 'hasSignals': False, 'a': [5, -road], 'b': [5, road]}], 'parts': [{'metres': metres, 'ends': len(ends)}]})

views = [('road', [-60, 2], [0, 0], 0), ('houses', [-30, -5], [-5, 14], 0), ('trees', [30, 5], [-10, -9], 0), ('lawn', [90, 60], [0, 10], 0), ('backs', [-40, -70], [-20, -20], 0), ('aerial', [-110, 110], [0, 0], 70)]
views = [{'name': name, 'from': start, 'to': to, 'up': up} for name, start, to, up in views]
place = {'name': folder.name, 'title': 'Test place', 'centre': {'latitude': 50.97984, 'longitude': 11.32565}, 'half': {'x': half_x, 'z': half_z}, 'time': {'zone': 1, 'summerTime': True}, 'climate': 'weimar',
         'start': {'place': views[0], 'scene': 'deep-snow', 'view': 1}, 'views': views, 'traffic': {'cars': False, 'trams': False, 'people': has_people, 'drivesOn': 'right'}}
(folder / 'place.json').write_text(json.dumps(place, indent=2) + '\n', encoding='utf8')
(folder / 'credits.html').write_text('<p><b>Map:</b> made up for a test.</p>\n', encoding='utf8')
