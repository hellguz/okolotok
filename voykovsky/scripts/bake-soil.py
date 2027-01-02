"""Bakes public/data/soil.png: where bare earth lies and how far it is carried onto the paths.
R soil 0-1: 1 bare earth, about .8 worn edge, .35 closed lawn; on hard ground what feet, wheels and rain carry there, falling to 0 within 3 m.
G wear of the lawn 0-1: 0 closed, 1 no grass left. Read it with src/materials/read-soil.ts.
Reads what bake-area.py and bake-parked-cars.py wrote, so it runs after them. Nothing here was surveyed: the places follow what street photos show, the amounts are estimates.
Where the place has a data/reference/street-level.json, B is what photos show: on asphalt how sound it is, on open ground how tall the grass grows; else B is 0. Read B with src/weather/read-ground-state.ts.
Usage: python -X utf8 scripts/bake-soil.py [folder with the data]"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_closing, binary_opening, distance_transform_edt, gaussian_filter, zoom
from street_level import GroundState, read_street_level, trodden_areas
from tree_feet import foot_wear

folder = sys.argv[1] if len(sys.argv) > 1 else 'public/data'
load = lambda name: json.load(open(os.path.join(folder, name), encoding='utf8'))
area, cars = load('area.json'), load('parked-cars.json')['cars']
half_x, half_z = area['halfX'], area['halfZ']
per_metre = 2
width, height = round(half_x * 2 * per_metre), round(half_z * 2 * per_metre)
mask = np.asarray(Image.open(os.path.join(folder, 'surfaces.png')).convert('RGB').resize((width, height), Image.BOX)) / 255.
hard, earth = np.maximum(mask[..., 0], mask[..., 1]).clip(0, 1), mask[..., 2]
is_hard = hard > .5
grid_x, grid_z = np.meshgrid((np.arange(width) + .5) / per_metre - half_x, (np.arange(height) + .5) / per_metre - half_z)
random = np.random.default_rng(7)

def noise(pitch):
    """Smooth noise of about 0-1 with this many metres between its lumps"""
    coarse = random.random((int(height / per_metre / pitch) + 4, int(width / per_metre / pitch) + 4))
    fine = zoom(coarse, pitch * per_metre, order=3)[:height, :width]
    return fine.clip(0, 1)

def near(distance, reach): return np.exp(-distance / reach)

lawn_to_hard = distance_transform_edt(~is_hard) / per_metre
hard_to_lawn = distance_transform_edt(is_hard) / per_metre
patches = noise(3) * .6 + noise(1) * .4
# feet and salt wear the first half metre beside every kerb and path, here more and there less
edges = near(lawn_to_hard, .45) * (.25 + .75 * noise(7))
# people cut corners: the lawn that closes the gap between two paths is trodden, and so are narrow strips
disc = lambda metres: np.hypot(*np.mgrid[-int(metres * 2):int(metres * 2) + 1, -int(metres * 2):int(metres * 2) + 1]) <= metres * per_metre
corners = gaussian_filter((binary_closing(is_hard, disc(2.2)) & ~is_hard).astype(float), 1.2)
# the roots and the shade of a trunk keep grass away
feet = np.zeros((height, width))
for tree in area['trees']:
    _, x, z, tall, crown = tree[:5]
    reach = min(max(tall * .055, .5), 1.3) * (.6 + .5 * foot_wear(x, z))
    column, row = (x + half_x) * per_metre, (z + half_z) * per_metre
    r = int(reach * 3 * per_metre) + 1
    rows, columns = slice(max(int(row) - r, 0), int(row) + r + 1), slice(max(int(column) - r, 0), int(column) + r + 1)
    if feet[rows, columns].size == 0: continue
    far = np.hypot(grid_x[rows, columns] - x, grid_z[rows, columns] - z)
    np.maximum(feet[rows, columns], np.exp(-(far / reach) ** 2) * min(foot_wear(x, z), 1), out=feet[rows, columns])
# under crowns that touch each other grass is thin
stems = np.zeros((height, width))
for tree in area['trees']:
    c, r = int((tree[1] + half_x) * per_metre), int((tree[2] + half_z) * per_metre)
    if 0 <= c < width and 0 <= r < height: stems[r, c] += 1
shade = (gaussian_filter(stems, 4 * per_metre) * (4 * per_metre) ** 2 * 6.28 / 3).clip(0, 1)
# wheels and doors of parked cars press down the verge beside them
parked = np.full((height, width), 1.)
for car in cars:
    c, r = int((car[0] + half_x) * per_metre), int((car[1] + half_z) * per_metre)
    if 0 <= c < width and 0 <= r < height: parked[r, c] = 0
verge = near((distance_transform_edt(parked) / per_metre - 2).clip(0), .8)

wear = 1 - (1 - .62 * edges) * (1 - .8 * corners) * (1 - .85 * feet) * (1 - .55 * verge) * (1 - .32 * shade * patches)
wear = (wear + (patches - .5) * .35 * np.sqrt(wear)).clip(0, 1)
photos = read_street_level(folder)
seen = GroundState(photos, area, per_metre) if photos else None
if seen: wear = np.maximum(wear, seen.treading())
wear = np.maximum(wear, earth)
soil = .35 + .6 * wear
soil = np.maximum(soil, earth)
# slabs between tram rails and the gravel of the railway count as soil in the mask, but give little of it
slabs = np.asarray(Image.open(os.path.join(folder, 'surface-kinds.png')).convert('RGB').resize((width, height), Image.BOX))[..., 2] / 255.
gravel = Image.new('L', (width, height)); draw = ImageDraw.Draw(gravel)
for track in area['tracks']:
    if track['kind'] != 'tram': draw.line([((x + half_x) * per_metre, (z + half_z) * per_metre) for x, z in (p[:2] for p in track['points'])], fill=255, width=2 * 2 * per_metre)
soil = np.where((slabs > .3) | (np.asarray(gravel) > 0), np.minimum(soil, .15), soil)
# carried soil: as much as the ground beside the path has to give
(rows, columns) = distance_transform_edt(is_hard, return_distances=False, return_indices=True)
source = gaussian_filter(np.where(is_hard, 0, wear), 1.5)[rows, columns]
carried = near(hard_to_lawn, .85) * (.3 + .7 * source.clip(0, 1)) * (.55 + .6 * patches)
carried = np.where(hard_to_lawn > 3.5, 0, carried)
if seen: carried = np.maximum(carried, seen.sand())
# many feet carry it all over a square
for square in trodden_areas(folder):
    outline = Image.new('L', (width, height)); ImageDraw.Draw(outline).polygon([((x + half_x) * per_metre, (z + half_z) * per_metre) for x, z in square['points']], fill=255)
    carried = np.maximum(carried, np.asarray(outline) / 255. * square['footfall'] * (.35 + .7 * patches))
# across the edge itself the two run into each other
soil = np.where(is_hard, carried, soil)
state = np.where(is_hard, seen.soundness(is_hard), seen.tallness(is_hard)) if seen else np.zeros((height, width))
quantise = lambda a: ((a.clip(0, 1) * 15).round() * 17).round().astype('uint8')
Image.fromarray(np.stack([quantise(soil), quantise(np.where(is_hard, 0, wear)), quantise(state)], -1)).save(os.path.join(folder, 'soil.png'), optimize=True)
lawn = ~is_hard & (earth < .5)
print('soil.png', width, height, os.path.getsize(os.path.join(folder, 'soil.png')), 'bytes; lawn: mean wear %.2f, worn over half %.1f%%' % (wear[lawn].mean(), (wear[lawn] > .5).mean() * 100), '; hard ground with over .1 carried %.1f%%' % ((soil[is_hard] > .1).mean() * 100))
