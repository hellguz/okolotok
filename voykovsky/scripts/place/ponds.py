"""Ponds of data/reference/ponds.json: level water for src/world/water, and the ground around it as a fine grid that is laid on the terrain"""
import math
import numpy as np, shapely
from shapely.geometry import LineString, Polygon

# squares of the drawn ground, and the grid points that bend them
square, step = 2.5, 0.625
# no house or kerb may lean, so the ground stays as it is this close to the lines that are kept
margin = 0.6


def add_ponds(area, ponds):
    for pond in ponds:
        area.setdefault('ponds', []).append(dict(ring=pond['ring'], level=pond['level'], mirror=pond['mirror']))
        area['terrain'].setdefault('fine', []).append(basin(area, pond))


def basin(area, pond):
    """Grid of what the ground gains or loses: a low bank at the ring, a slope into the water, a flat bed, and outside a slow return to the terrain"""
    outline = Polygon(pond['ring'])
    west, north, east, south = outline.buffer(pond['reach'] + square).bounds
    x0, z0 = (-half + square * math.floor((low + half) / square) for low, half in ((west, area['halfX']), (north, area['halfZ'])))
    columns, rows = (4 * math.ceil((high - low) / square) + 1 for low, high in ((x0, min(east, area['halfX'])), (z0, min(south, area['halfZ'] - square))))
    x, z = np.meshgrid(x0 + step * np.arange(columns), z0 + step * np.arange(rows))
    spots = shapely.points(x, z)
    away = shapely.distance(outline.exterior, spots)
    natural = coarse(area, x, z)
    level, (low, high) = pond['level'], pond['bank']
    bank = np.clip(natural, level + low, level + high)
    # the edge of the water wanders
    shore = pond['shore'] + 0.28 * np.sin(x * 0.9 + np.sin(z * 0.37) * 2) * np.cos(z * 0.71) + 0.16 * np.sin(x * 2.3 - z * 1.9)
    share = away / shore
    inside = np.where(share < 1, bank + (level - bank) * smooth(share) ** 0.8, level - np.minimum((away - shore) * 0.5, pond['depth']))
    free = 1 - smooth(away / pond['reach'])
    for line in pond.get('keep', []):
        free *= smooth((shapely.distance(LineString(line), spots) - margin) / 4)
    rise = np.where(shapely.contains(outline, spots), inside - natural, (bank - natural) * free)
    rise[[0, -1]] = 0; rise[:, [0, -1]] = 0
    return dict(x=x0, z=z0, step=step, columns=columns, rows=rows, fine=[0, 0, 0, 0], heights=[round(float(v), 2) + 0.0 for v in rise.ravel()])


def coarse(area, x, z):
    """Height of the terrain without its fine grids, the way src/world/ground-height.ts reads it"""
    terrain = area['terrain']
    heights = np.array(terrain['heights'], float).reshape(terrain['rows'], terrain['columns'])
    u, w = (x + area['halfX']) / terrain['step'], (z + area['halfZ']) / terrain['step']
    i, j = np.minimum(u.astype(int), terrain['columns'] - 2), np.minimum(w.astype(int), terrain['rows'] - 2)
    u, w = u - i, w - j
    return (heights[j, i] * (1 - u) + heights[j, i + 1] * u) * (1 - w) + (heights[j + 1, i] * (1 - u) + heights[j + 1, i + 1] * u) * w


def smooth(share):
    share = np.clip(share, 0, 1)
    return share * share * (3 - 2 * share)
