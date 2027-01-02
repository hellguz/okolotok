"""What street photos show of the ground of a place, from data/reference/street-level.json: how sound the asphalt is, patches, trodden paths, tall grass, sand, painted and sunk kerbs.
scripts/place/bake-place.py and scripts/bake-soil.py use it; a place without the file comes out as before"""
import json, math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter, zoom
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

# levels of green in surface-kinds.png for a tone of 1
tone_reach = 70

def read_street_level(data_folder):
    """The file that belongs to a folder public/data, or nothing"""
    path = Path(data_folder).resolve().parent.parent / 'data/reference/street-level.json'
    return json.loads(path.read_text('utf8')) if path.exists() else None

def trodden_areas(data_folder):
    """Squares of data/reference/added-areas.json with their footfall"""
    path = Path(data_folder).resolve().parent.parent / 'data/reference/added-areas.json'
    return [area for area in json.loads(path.read_text('utf8')).get('areas', []) if 'footfall' in area] if path.exists() else []

def shape_of(item):
    """points with a width are a line, else an outline"""
    if 'width' in item: return LineString(item['points']).buffer(item['width'] / 2, cap_style='flat')
    return Polygon(item['points']).buffer(0)

def rectangle(x, z, length, width, heading=0):
    """length runs along the compass heading"""
    a = math.radians(heading); d = math.sin(a), -math.cos(a)
    return Polygon([(x + d[0] * u - d[1] * v, z + d[1] * u + d[0] * v) for u, v in ((-length / 2, -width / 2), (length / 2, -width / 2), (length / 2, width / 2), (-length / 2, width / 2))])

def blot(x, z, r):
    random = np.random.default_rng(int(abs(x * 100) + abs(z * 10000))); far = r * (.7 + .5 * random.random(9))
    return Polygon([(x + math.cos(a) * f, z + math.sin(a) * f) for a, f in zip(np.arange(9) * math.tau / 9, far)])

def add_tones(level, mask, wear):
    """Lighter and darker stretches of asphalt over the wear of the roads, soft at their ends"""
    if not level: return wear
    tone = np.zeros(wear.shape)
    for region in level.get('asphalt', []):
        if region.get('tone'): share = gaussian_filter(mask.paint(shape_of(region)) / 255., 1.5); tone = tone * (1 - share) + region['tone'] * share
    return wear + tone * tone_reach

def street_things(level):
    """Covers, gates and other details as [kind, x, z, angle]"""
    return [[d['kind'], d['x'], d['z'], angle_of(d.get('heading', 0))] for d in level.get('details', [])]

def angle_of(heading): return round(math.atan2(math.sin(math.radians(heading)), -math.cos(math.radians(heading))), 3)

def kerb_circles(level, curbs, key='paintedKerbs'):
    """Circles for paintedYards or sunkKerbs all along the kerbs inside the marked strips: the app cuts kerbs into short pieces and asks for both ends of each"""
    strips = unary_union([shape_of(k) for k in level.get(key, [])] or [Polygon()])
    step, radius = 1.5, .8
    circles = []
    for line in map(LineString, curbs):
        inside = line.intersection(strips)
        for part in (g for g in getattr(inside, 'geoms', [inside]) if g.geom_type == 'LineString' and g.length > step):
            circles += [part.interpolate(s).coords[0] for s in np.linspace(0, part.length, math.ceil(part.length / step) + 1)]
    return [[round(x, 2), round(z, 2), radius] for x, z in circles]

class GroundState:
    """Pictures of half a metre per pixel for soil.png"""
    def __init__(self, level, area, per_metre):
        self.level, self.area, self.per_metre = level, area, per_metre
        self.half = area['halfX'], area['halfZ']
        self.size = round(self.half[0] * 2 * per_metre), round(self.half[1] * 2 * per_metre)
        self.random = np.random.default_rng(11)

    def paint(self, shape):
        """Cover of every pixel, 0-1"""
        fine = Image.new('L', (self.size[0] * 4, self.size[1] * 4)); draw = ImageDraw.Draw(fine); scale = self.per_metre * 4
        for p in (g for g in getattr(shape, 'geoms', [shape]) if g.geom_type == 'Polygon' and not g.is_empty):
            draw.polygon([((x + self.half[0]) * scale, (z + self.half[1]) * scale) for x, z in p.exterior.coords], fill=255)
        return np.asarray(fine.resize(self.size, Image.BOX)) / 255.

    def noise(self, pitch):
        width, height = self.size; step = pitch * self.per_metre
        return zoom(self.random.random((int(height / step) + 4, int(width / step) + 4)), step, order=3)[:height, :width].clip(0, 1)

    def soundness(self, is_hard):
        """How whole the asphalt is; it breaks first at its edges"""
        sound = np.full(is_hard.shape, float(self.level.get('sound', .45)))
        for region in self.level.get('asphalt', []):
            if 'sound' not in region: continue
            share = gaussian_filter(self.paint(shape_of(region)), 1.2); sound = sound * (1 - share) + region['sound'] * share
        to_lawn = distance_transform_edt(is_hard) / self.per_metre
        sound = sound + (self.noise(6) - .5) * .3 + (self.noise(1.5) - .5) * .12 - .35 * np.exp(-to_lawn / .6) * self.noise(4)
        patches = self.paint(unary_union([rectangle(p['x'], p['z'], p['length'], p['width'], p.get('heading', 0)) for p in self.level.get('patches', [])] or [Polygon()]))
        return np.maximum(sound.clip(0, .74), patches)

    def tallness(self, is_hard):
        """Weeds and grass that nobody mows: named places, along the rails and at the foot of fences"""
        tall = np.zeros(is_hard.shape)
        for place in self.level.get('tallGrass', []): tall = np.maximum(tall, gaussian_filter(self.paint(shape_of(place)), 1.5) * place.get('tall', .7))
        rails, fences = self.level.get('besideTracks'), self.level.get('besideFences')
        if rails:
            tracks = unary_union([LineString([p[:2] for p in t['points']]) for t in self.area.get('railway', {}).get('tracks', [])] or [Polygon()])
            tall = np.maximum(tall, self.paint(tracks.buffer(rails['to']).difference(tracks.buffer(rails['from']))) * rails['tall'])
        if fences:
            lines = [LineString(b['points']) for b in self.area['street']['barriers'] if b['kind'] in fences['kinds']]
            tall = np.maximum(tall, gaussian_filter(self.paint(unary_union([l.buffer(fences['reach']) for l in lines] or [Polygon()])), 1) * fences['tall'])
        return (tall * (.55 + .9 * self.noise(2.5))).clip(0, 1)

    def treading(self):
        """Wear by paths across the lawn and by whole worn places"""
        worn = np.zeros(self.size[::-1])
        for path in [*self.level.get('paths', []), *self.level.get('wornLawn', [])]:
            worn = np.maximum(worn, gaussian_filter(self.paint(shape_of(path)), 1) * path['wear'])
        return (worn * (.7 + .6 * self.noise(2))).clip(0, 1)

    def sand(self):
        """Sand and earth on hard ground: strips, whole places, and the silt that puddles leave"""
        lies = np.zeros(self.size[::-1])
        for strip in self.level.get('carried', []): lies = np.maximum(lies, gaussian_filter(self.paint(shape_of(strip)), .8) * strip['amount'])
        gutter = self.level.get('kerbSand')
        if gutter:
            # rain and tyres sweep sand to the foot of every kerb, here more and there less
            along = np.zeros(self.size[::-1])
            for line in map(LineString, self.area['curbs']): along = np.maximum(along, self.paint(line.buffer(gutter['reach'])))
            lies = np.maximum(lies, along * gutter['amount'] * (.35 + .9 * self.noise(5)))
        lies = lies * (.45 + 1.1 * self.noise(2.2))
        for x, z, r, *_ in self.level.get('hollows', []): lies = np.maximum(lies, gaussian_filter(self.paint(blot(x, z, r)), 1.2) * .6)
        return lies.clip(0, 1)
