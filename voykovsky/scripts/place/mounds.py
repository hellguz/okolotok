"""Heaps of soil beside a road as fine height grids, from mounds in data/reference/street-level.json: points of the ridge, width and height in metres; a place without them stays as it was. Ready grids, such as ground let down under a room, lie in ground-grids.json"""
import math
import numpy as np
import shapely
from scipy.ndimage import gaussian_filter
from shapely.geometry import LineString
from place_settings import r2

# the drawn ground takes whole squares of 2.5 m
step, square = .5, 2.5

def heaps(place):
    return [heap(m, number) for number, m in enumerate(place.corrections('street-level', {}).get('mounds', []))] + place.corrections('ground-grids', [])

def heap(mound, number):
    """A ridge with lumps and dips; zero at its rim and at the border of the grid"""
    ridge, half = LineString(mound['points']), mound['width'] / 2
    x0, z0, x1, z1 = ridge.buffer(half).bounds
    left, top = (math.floor(v / square) * square - square for v in (x0, z0)); right, low = (math.ceil(v / square) * square + square for v in (x1, z1))
    x, z = np.meshgrid(np.arange(left, right + step / 2, step), np.arange(top, low + step / 2, step))
    random = np.random.default_rng(number + 7)
    lumps = sum(share * noise(random, x.shape, size / step) for size, share in ((3.2, .55), (1.1, .3), (.5, .15)))
    away = shapely.distance(shapely.points(x, z), ridge) / (half * (.75 + .35 * noise(random, x.shape, 2 / step)))
    heights = mound['height'] * np.clip(1 - away ** 2, 0, None) ** .8 * (.3 + .9 * lumps)
    return dict(x=left, z=top, step=step, columns=x.shape[1], rows=x.shape[0], fine=[left, right, top, low], heights=[r2(v) for v in heights.ravel()])

def noise(random, shape, size):
    """Soft noise from 0 to 1"""
    field = gaussian_filter(random.random(shape), size / 2, mode='wrap')
    return np.clip((field - field.mean()) / (field.std() * 4 + 1e-9) + .5, 0, 1)
