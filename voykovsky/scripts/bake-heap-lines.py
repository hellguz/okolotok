"""Lines along the edges of paths, drives and yards that have no kerb of their own, on which shovels and ploughs heap up snow: key `heaps` of area.json, with the cleared ground on the right-hand side.
Usage: python scripts/bake-heap-lines.py --place <folder of the place> [--plan picture to check]
Run it after bake-walks.py, as it keeps the ways of people and cars free."""
import argparse, json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from rasterio import features
from rasterio.transform import from_origin
from scipy import ndimage
from shapely.geometry import LineString, Point, Polygon, shape
from shapely.geometry.polygon import orient
from shapely.ops import linemerge, unary_union

# metres: how far behind the edge a heap has its top, the narrowest ground that is cleared, and the shortest heap line
beside, narrowest, shortest = 0.55, 1.2, 5
# square metres of the smallest island that gets heaps
island = 120
# metres that stay free around things
free = {'curb': 2.6, 'building': 1.7, 'solid': 0.8, 'deck': 3, 'track': 2.8, 'bench': 1.3, 'walk': 0.85, 'drive': 1.7, 'door': 2.2, 'edge': 3}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--place', required=True); parser.add_argument('--plan')
    options = parser.parse_args()
    data = Path(options.place) / 'public/data'
    area = json.loads((data / 'area.json').read_text(encoding='utf8'))
    hard = read_hard(data / 'surfaces.png', area)
    kept = unary_union(hard).buffer(beside, join_style='round').simplify(0.25)
    keeps_free = unary_union(list(find_free(area, data)))
    inside = Polygon([(-area['halfX'] + free['edge'], -area['halfZ'] + free['edge']), (area['halfX'] - free['edge'], -area['halfZ'] + free['edge']), (area['halfX'] - free['edge'], area['halfZ'] - free['edge']), (-area['halfX'] + free['edge'], area['halfZ'] - free['edge'])])
    lines = []
    for polygon in getattr(kept, 'geoms', [kept]):
        polygon = orient(polygon, 1)
        for ring in [polygon.exterior, *[ring for ring in polygon.interiors if Polygon(ring).area > island]]:
            left = LineString(ring.coords).intersection(inside).difference(keeps_free)
            left = linemerge(left) if left.geom_type == 'MultiLineString' else left
            for line in getattr(left, 'geoms', [left]):
                if line.geom_type == 'LineString' and line.length >= shortest: lines.append(line)
    area['heaps'] = [[[round(x, 2), round(z, 2)] for x, z in line.coords] for line in lines]
    (data / 'area.json').write_text(json.dumps(area, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
    print(f'{len(lines)} heap lines, {sum(line.length for line in lines):.0f} m')
    if options.plan: draw(options.plan, area, lines)

def read_hard(path, area):
    """Outlines of asphalt and paving in metres, without slivers"""
    picture = np.asarray(Image.open(path).convert('RGB')).astype(int)
    rows, columns = picture.shape[:2]
    step = 2 * area['halfX'] / columns
    mask = (picture[..., 0] + picture[..., 1]) > 127
    size = int(round(narrowest / step))
    disc = np.hypot(*np.mgrid[-size // 2:size // 2 + 1, -size // 2:size // 2 + 1]) <= size / 2
    mask = ndimage.binary_opening(ndimage.binary_closing(mask, disc), disc)
    grid = from_origin(-area['halfX'], -area['halfZ'], step, -2 * area['halfZ'] / rows)
    return [shape(found) for found, value in features.shapes(mask.astype('uint8'), mask=mask, transform=grid)]

def find_free(area, data):
    for points in area['curbs']: yield LineString(points).buffer(free['curb'])
    for building in area['buildings']:
        for ring in building['rings']: yield Polygon(ring['points']).buffer(free['building'])
    street = area['street']
    for points in street['solids']:
        if len(points) > 2: yield Polygon(points).buffer(free['solid'])
    for points in street.get('screens', []): yield LineString(points).buffer(free['solid'])
    for barrier in street['barriers']:
        if len(barrier['points']) > 1: yield LineString([point[:2] for point in barrier['points']]).buffer(free['solid'])
    for deck in street['decks']:
        for ax, az, bx, bz, *_ in deck['sections']: yield LineString([(ax, az), (bx, bz)]).buffer(free['deck'])
        for a, b in zip(deck['sections'], deck['sections'][1:]): yield Polygon([a[:2], a[2:4], b[2:4], b[:2]]).convex_hull.buffer(free['deck'])
    for track in area.get('tracks', []):
        points = track['points'] if isinstance(track, dict) else track
        yield LineString([point[:2] for point in points]).buffer(free['track'])
    for x, z, *_ in area['benches']: yield Point(x, z).buffer(free['bench'])
    walks = json.loads((data / 'walk-network.json').read_text(encoding='utf8'))
    for edge in walks.get('edges', []): yield LineString(edge['points']).buffer(free['walk'])
    for end in walks.get('ends', []): yield Point(walks['nodes'][end['node']][:2]).buffer(free['door'])
    drives = json.loads((data / 'car-network.json').read_text(encoding='utf8'))
    for way in drives['ways']:
        if len(way['points']) > 1: yield LineString([point[:2] for point in way['points']]).buffer(free['drive'])

def draw(path, area, lines):
    picture = Image.new('RGB', (int(area['halfX'] * 8), int(area['halfZ'] * 8)), 'white')
    pen = ImageDraw.Draw(picture)
    at = lambda point: ((point[0] + area['halfX']) * 4, (point[1] + area['halfZ']) * 4)
    for building in area['buildings']:
        for ring in building['rings']: pen.polygon([at(point) for point in ring['points']], fill='#bbb')
    for points in area['curbs']: pen.line([at(point) for point in points], fill='#48f', width=2)
    for line in lines: pen.line([at(point) for point in line.coords], fill='#c40', width=3)
    picture.save(path)

if __name__ == '__main__': main()
