"""One place: its folder, its square in local metres, its rules and its correction files"""
import json, math
from pathlib import Path
from shapely.geometry import box

rules_folder = Path(__file__).parent / 'rules'

class Place:
    """x runs east and z south, in metres from the centre named in place.json"""
    def __init__(self, folder, raw=None):
        self.folder = Path(folder).resolve()
        if not (self.folder / 'place.json').exists(): raise FileNotFoundError(f'{self.folder} has no place.json')
        self.settings = json.loads((self.folder / 'place.json').read_text('utf8'))
        self.name, self.language = self.settings['name'], self.settings['language']
        self.latitude, self.longitude = self.settings['centre']['latitude'], self.settings['centre']['longitude']
        self.half_x, self.half_z = self.settings['half']['x'], self.settings['half']['z']
        self.kx, self.kz = 111320 * math.cos(math.radians(self.latitude)), 111320.0
        self.world = box(-self.half_x, -self.half_z, self.half_x, self.half_z)
        self.raw, self.reference, self.baked, self.out = (self.folder / p for p in ('data/raw', 'data/reference', 'data/baked', 'public/data'))
        if raw: self.raw = Path(raw).resolve()
        self.rules = merged(merged(load(rules_folder / 'common.json'), load(rules_folder / f'{self.language}.json')), self.corrections('rules', {}))

    def to_local(self, longitude, latitude): return (longitude - self.longitude) * self.kx, (self.latitude - latitude) * self.kz

    def to_earth(self, x, z): return x / self.kx + self.longitude, self.latitude - z / self.kz

    def corrections(self, name, empty):
        """A file of data/reference, or the empty value while nobody has written it"""
        path = self.reference / f'{name}.json'
        return load(path) if path.exists() else empty

def load(path): return json.loads(Path(path).read_text('utf8'))

def merged(base, change):
    """Objects are merged key by key, everything else is replaced"""
    return {**base, **{k: merged(base[k], v) if isinstance(v, dict) and isinstance(base.get(k), dict) else v for k, v in change.items()}}

def r2(value): return round(float(value), 2) + 0.0

def number(value, default=None):
    try: return float(str(value).split(';')[0].replace('m', '').replace(',', '.'))
    except ValueError: return default

def turned_to(heading):
    """The angle the app uses for a compass heading in degrees"""
    return round(math.atan2(math.sin(math.radians(heading)), -math.cos(math.radians(heading))), 3)

def rounded(points): return [[r2(x), r2(z)] for x, z in points]

def lines_of(shape, shortest=1):
    return [g for g in getattr(shape, 'geoms', [shape]) if g.geom_type == 'LineString' and g.length > shortest]

def polygons_of(shape, smallest=0):
    return [g for g in getattr(shape, 'geoms', [shape]) if g.geom_type == 'Polygon' and g.area > smallest]

def at(line, s):
    """Point and direction of a line after s metres"""
    a, b = line.interpolate(max(s - .3, 0)), line.interpolate(min(s + .3, line.length))
    d = math.hypot(b.x - a.x, b.y - a.y) or 1
    return line.interpolate(s), ((b.x - a.x) / d, (b.y - a.y) / d)
