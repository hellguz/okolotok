"""The small model of the place on the loading screen, for src/loading: town.json (lengths in decimetres) and the ground as ground.webp (colours) and white.webp (shade only), all in public/data/plate.
Reads area.json, parked-cars.json and surfaces.png, so any other place gets its own plate; run it after bake-area.py and bake-parked-cars.py.
Run: python -X utf8 scripts/bake-plate.py [folder of public/data]"""
import json, math, sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter
from shapely.geometry import Point, Polygon

data = Path(sys.argv[1] if len(sys.argv) > 1 else 'public/data')
out = data / 'plate'
# metres of ground left around the plate, how far things stay away from its edge, and the smallest piece of a cut house in square metres
margin, rim, smallest = 6, 5, 40
# pixels per metre of the ground pictures, and their longest side
sharpness, most_pixels = 1.85, 1600
quality = {'ground': 74, 'white': 70}
colours = {'lawn': '#7f9a55', 'soil': '#8d8069', 'paving': '#c3bbad', 'asphalt': '#6f7377', 'rails': '#b9b3aa'}

area = json.loads((data / 'area.json').read_text(encoding='utf8'))
cars = json.loads((data / 'parked-cars.json').read_text(encoding='utf8'))['cars']
half_x, half_z = area['halfX'], area['halfZ']
radius = min(half_x, half_z) - margin
replaced = set(area['street']['replaced'])
scale = min(sharpness, most_pixels / (2 * max(half_x, half_z)))
size = (round(2 * half_x * scale), round(2 * half_z * scale))


def main():
    houses = [part for index, house in enumerate(area['buildings']) if index not in replaced for part in cut_house(house)]
    terrain = area['terrain']
    town = {
        'radius': radius, 'halfX': half_x, 'halfZ': half_z,
        'terrain': {**{key: terrain[key] for key in ('step', 'columns', 'rows')}, 'heights': tenths(terrain['heights'])},
        'houses': [pack_house(house) for house in houses],
        'trees': [[tree[0], *tenths(tree[1:5])] for tree in area['trees'] if is_inside(tree[1:3])],
        'lamps': [tenths(lamp[:2]) for lamp in area['lamps'] if is_inside(lamp[:2])],
        'cars': [[*tenths(car[:2]), round(car[2], 2), car[4]] for car in cars if is_inside(car[:2])],
        # of the whole place, for the words
        'counts': {'houses': len(area['buildings']) - len(replaced), 'lamps': len(area['lamps']), 'cars': len(cars), 'trees': len(area['trees']), 'tramTracks': sum(track['kind'] == 'tram' for track in area['tracks'])},
    }
    out.mkdir(exist_ok=True)
    (out / 'town.json').write_text(json.dumps(town, separators=(',', ':')), encoding='utf8')
    draw_ground(houses)
    print(f'{len(houses)} houses, {len(town["trees"])} trees, {len(town["lamps"])} lamps, {len(town["cars"])} cars on a plate of {radius} m;', town['counts'], {path.name: f'{path.stat().st_size / 1000:.0f} kB' for path in sorted(out.iterdir())})


def tenths(values):
    return [round(value * 10) for value in values]


def is_inside(point):
    return math.hypot(*point) < radius - rim


def cut_house(house):
    """The house as it is, or its pieces inside the round plate; pieces get a flat roof"""
    points = house['rings'][0]['points']
    if all(math.hypot(x, z) < radius - 2 for x, z in points):
        return [house]
    shape = Polygon(points).buffer(0).intersection(Point(0, 0).buffer(radius - 2, 64))
    pieces = [piece for piece in getattr(shape, 'geoms', [shape]) if piece.area > smallest]
    return [{**house, 'rings': [{'points': [list(point) for point in piece.exterior.coords[:-1]]}], 'roof': []} for piece in pieces]


def pack_house(house):
    return {
        'ring': [tenths(point) for point in house['rings'][0]['points']], 'low': round(house['ground'] * 10), 'base': round(house['groundTop'] * 10), 'tall': round(house['height'] * 10),
        'levels': house['levels'], 'wall': house['wall'], 'roofColour': house['roofColour'], 'roof': tenths(house['roof']),
    }


def to_pixels(points):
    return [((x + half_x) * scale, (z + half_z) * scale) for x, z in points]


def draw_ground(houses):
    asphalt, paving, soil = Image.open(data / 'surfaces.png').convert('RGB').resize(size, Image.LANCZOS).split()
    bodies = Image.new('L', size)
    for house in houses:
        ImageDraw.Draw(bodies).polygon(to_pixels(house['rings'][0]['points']), fill=255)
    # light from the sky is missing beside walls: a wide soft shade and a narrow one
    shade = Image.new('L', size, 255)
    for metres, strength in ((9, .34), (2.5, .3)):
        soft = bodies.filter(ImageFilter.GaussianBlur(metres * scale)).point(lambda value, strength=strength: round(255 - value * strength))
        shade = ImageChops.multiply(shade, soft)
    ground = Image.new('RGB', size, colours['lawn'])
    for name, mask in (('soil', soil), ('paving', paving), ('asphalt', asphalt)):
        ground.paste(colours[name], mask=mask)
    draw_tracks(ground, colours['rails'])
    Image.merge('RGB', [ImageChops.multiply(band, shade) for band in ground.split()]).save(out / 'ground.webp', quality=quality['ground'], method=6)
    relief = Image.new('L', size, 236)
    relief.paste(214, mask=asphalt)
    relief.paste(248, mask=paving)
    draw_tracks(relief, 150)
    ImageChops.multiply(relief, shade).save(out / 'white.webp', quality=quality['white'], method=6)


def draw_tracks(picture, colour):
    pen = ImageDraw.Draw(picture)
    for track in area['tracks']:
        for side in (-.76, .76):
            pen.line(to_pixels(move_aside(track['points'], side)), fill=colour, width=max(round(scale), 1))


def move_aside(points, side):
    moved = []
    for index, (x, z) in enumerate(points):
        (ax, az), (bx, bz) = points[max(index - 1, 0)], points[min(index + 1, len(points) - 1)]
        length = math.hypot(bx - ax, bz - az) or 1
        moved.append((x - (bz - az) / length * side, z + (bx - ax) / length * side))
    return moved


main()
