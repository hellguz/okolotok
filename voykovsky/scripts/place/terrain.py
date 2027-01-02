"""Ground heights on an even 10 m grid; data/raw/terrain.tif is a surface or ground model in degrees or metres of any projection"""
import importlib.util, json, sys
from pathlib import Path
import numpy as np, rasterio
from rasterio.warp import transform
from scipy.ndimage import gaussian_filter, map_coordinates, percentile_filter
from place_settings import r2
sys.path.insert(0, str(Path(__file__).parents[1]))
from lift_ground import lift_ground

step = 10

class Terrain:
    def __init__(self, place):
        self.half_x, self.half_z = place.half_x, place.half_z
        if place.half_x % step or place.half_z % step: raise ValueError('half in place.json must be a multiple of 10')
        self.x, self.z = np.meshgrid(np.arange(-self.half_x, self.half_x + 1, step), np.arange(-self.half_z, self.half_z + 1, step))
        path = place.raw / 'terrain.tif'
        if path.exists(): self.heights = read_ground(place, path, self.x, self.z)
        else: print(f'WARNING: {path} is missing, the ground is flat'); self.heights = np.zeros(self.x.shape)
        # metres above sea level of the height 0
        self.base = float(self.heights.min()); self.heights -= self.base
        self.level = self.flatten_railway(place)
        self.heights = lift_ground(self.heights, str(place.reference / 'ground-lift.json'), self.half_x, self.half_z, step)

    def flatten_railway(self, place):
        """Height of the tracks; the ground under them is made flat"""
        if importlib.util.find_spec('railway') is None: return 0
        from railway import level_ground
        elements = json.loads((place.raw / 'osm.json').read_text('utf8'))['elements']
        if not any(e.get('tags', {}).get('railway') == 'rail' for e in elements): return 0
        self.heights, level = level_ground(self.heights, elements, place.settings, step)
        return level

    def at(self, x, z): return float(map_coordinates(self.heights, [[(z + self.half_z) / step], [(x + self.half_x) / step]], order=1, mode='nearest')[0])

    def record(self, fine): return dict(step=step, columns=self.x.shape[1], rows=self.x.shape[0], mean=r2(self.heights.mean()), heights=[r2(v) for v in self.heights.ravel()], fine=fine)

def read_ground(place, path, x, z):
    """A coarse surface model still holds roofs and crowns: a low percentile and smoothing take them off; a fine ground model (cells under 5 m) is only averaged over the step"""
    longitude, latitude = place.to_earth(x, z)
    with rasterio.open(path) as d: heights, t, crs = d.read(1).astype(float), d.transform, d.crs
    gx, gz = (np.array(v) for v in transform('EPSG:4326', crs, longitude.ravel(), latitude.ravel()))
    cell = abs(t.a) * (place.kx if crs.is_geographic else 1)
    ground = gaussian_filter(percentile_filter(heights, 25, size=5), 1.3) if cell >= 5 else gaussian_filter(heights, 3 / cell)
    return map_coordinates(ground, [(gz - t.f) / t.e - .5, (gx - t.c) / t.a - .5], order=3, mode='nearest').reshape(x.shape)
