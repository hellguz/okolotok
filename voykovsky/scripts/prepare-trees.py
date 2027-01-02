"""Single crowns from the CHMv2 canopy, with trunks kept off roofs, roads, paths and tracks; run: .venv/Scripts/python scripts/prepare-trees.py"""
import json, math, os
from collections import Counter
import numpy as np, rasterio, shapely
from rasterio.warp import transform
from scipy.cluster.vq import kmeans2
from scipy.ndimage import distance_transform_edt, gaussian_filter, label, map_coordinates, maximum, maximum_filter
from shapely.geometry import LineString
from shapely.ops import unary_union
from skimage.morphology import h_maxima
from skimage.segmentation import watershed
from geometry_area import half_x, half_z, kx, kz, lat0, load_osm, lon0, raw, reference, surfaces_of, to_local

res = .6
# as far out as the measured backdrop trees of bake-area.py
reach_x, reach_z = 506, 612
lowest, longest_move = 3, 3.5

def main():
    x, z = np.meshgrid(np.arange(-reach_x, reach_x, res), np.arange(-reach_z, reach_z, res))
    canopy = sample(x, z)
    shapes = load_osm(os.path.join(raw, 'osm-pad.json')); s = surfaces_of(shapes)
    roofs = shapely.contains_xy(s['blocks'].buffer(.5), x, z)
    canopy[roofs] = 0
    fences = unary_union([g.buffer(.4) for _, _, g, t in shapes if t.get('barrier') in ('fence', 'wall') and isinstance(g, LineString)])
    # 2.5 m on both sides of the rails is the space of the trams and their wires
    zones = dict(roof=s['blocks'].buffer(1.8), road=s['drive'].buffer(.7), track=s['rails'].buffer(2.5), path=s['walk'], playground=s['play'], fence=fences)
    masks = {k: shapely.contains_xy(g, x, z) for k, g in zones.items()}
    crowns = find_crowns(canopy, smooth=.7)
    trees, dropped = place_trunks(crowns, x, z, masks)
    inside = [t for t in trees if abs(t['x']) < half_x and abs(t['z']) < half_z]
    backdrop = [t for t in trees if not (abs(t['x']) < half_x and abs(t['z']) < half_z)]
    with open(os.path.join(reference, 'tree-candidates.json'), 'w', encoding='utf8') as f:
        json.dump(dict(about='x east, z south, height and radius in metres, same origin as area.json. guessed: a tree added inside a crown too wide for one tree, without a top of its own in the canopy. moved: metres from the crown top to the nearest free ground. backdrop lies outside the model, where only part of the roads and buildings is known.',
            attribution=['Meta and World Resources Institute (WRI), 2026, Version 2 High Resolution Canopy Height Maps (CHMv2). Source imagery for CHM © 2016 Vantor. CC BY 4.0, modified', 'positions filtered with © OpenStreetMap contributors, ODbL'],
            imageDate='2019-06-04', trees=inside, backdrop=backdrop), f)
    report(canopy, crowns, inside, backdrop, dropped, x, z)

def sample(x, z):
    with rasterio.open(os.path.join(raw, 'canopy-v2.tif')) as d: heights, t, crs = d.read(1).astype(float), d.transform, d.crs
    mx, my = transform('EPSG:4326', crs, x.ravel() / kx + lon0, lat0 - z.ravel() / kz)
    return map_coordinates(heights, [(np.array(my) - t.f) / t.e - .5, (np.array(mx) - t.c) / t.a - .5], order=1).reshape(x.shape)

def widest(h):
    """Radius of a usual wide crown; from 1.5 times its area on, a crown is taken for several trees. A rule of thumb for city broadleaf trees"""
    return .2 * h + 2.5

def find_crowns(canopy, smooth):
    """Tops are bumps of at least 0.1 m on the smoothed canopy; each crown is the watershed around its top, down to half the height"""
    soft = gaussian_filter(canopy, smooth / res)
    tops, count = label(h_maxima(soft, .1))
    peak = maximum(soft, tops, np.arange(1, count + 1))
    regions = watershed(-soft, tops, mask=(soft > 1.5) & (soft > .3 * maximum_filter(soft, round(6 / res))))
    order = np.argsort(regions, axis=None); found = []
    starts = np.searchsorted(regions.ravel()[order], np.arange(1, count + 2))
    for k in range(count):
        if peak[k] < lowest: continue
        cells = order[starts[k]:starts[k + 1]]
        r, c = np.unravel_index(cells, canopy.shape)
        solid = soft[r, c] >= .5 * peak[k]; r, c = r[solid], c[solid]
        if len(r) * res * res < 2: continue
        found += split_crown(canopy, soft, r, c)
    return found

def split_crown(canopy, soft, r, c):
    """(row, column, height, radius, was guessed); the first tree keeps the visible top, the others share the rest evenly"""
    height, area = float(canopy[r, c].max()), len(r) * res * res
    top = int(np.argmax(soft[r, c])); cells = np.column_stack([r, c]).astype(float)
    parts = max(1, round(area / (math.pi * widest(height) ** 2)))
    if parts == 1: return [(int(r[top]), int(c[top]), height, math.sqrt(area / math.pi), False)]
    centres, owner = kmeans2(cells, parts, seed=3, minit='++')
    first = int(owner[top]); result = []
    for k in range(parts):
        mine = owner == k
        if mine.sum() * res * res < 2: continue
        at = top if k == first else int(np.argmin(np.hypot(*(cells - centres[k]).T)))
        result.append((int(r[at]), int(c[at]), height if k == first else float(np.percentile(canopy[r[mine], c[mine]], 95)), math.sqrt(mine.sum() * res * res / math.pi), k != first))
    return result

def place_trunks(crowns, x, z, masks):
    blocked = np.any(list(masks.values()), axis=0)
    away, (near_r, near_c) = distance_transform_edt(blocked, sampling=res, return_indices=True)
    taken, trees, dropped = {}, [], Counter()
    for r, c, height, radius, guessed in sorted(crowns, key=lambda t: -t[2]):
        cause = next((k for k, m in masks.items() if m[r, c]), None)
        if away[r, c] > longest_move: dropped[cause] += 1; continue
        a, b = near_r[r, c], near_c[r, c]; px, pz = float(x[a, b]), float(z[a, b])
        gap = max(1.6, .55 * radius); cell = (int(px // 5), int(pz // 5))
        near = [t for i in (-1, 0, 1) for j in (-1, 0, 1) for t in taken.get((cell[0] + i, cell[1] + j), ())]
        if any(math.hypot(px - u, pz - v) < gap for u, v in near): dropped['too close to a taller tree'] += 1; continue
        taken.setdefault(cell, []).append((px, pz))
        trees.append(dict(x=round(px, 2), z=round(pz, 2), height=round(height, 1), radius=round(radius, 2), guessed=guessed, moved=round(float(away[r, c]), 1)))
    return trees, dropped

def report(canopy, crowns, inside, backdrop, dropped, x, z):
    print('crowns', len(crowns), 'trees inside', len(inside), 'guessed', sum(t['guessed'] for t in inside), 'moved', sum(t['moved'] > 0 for t in inside), 'backdrop', len(backdrop), 'dropped everywhere', dict(dropped))
    for k in ('height', 'radius'): print(k, 'percentiles 5/25/50/75/95/100', np.percentile([t[k] for t in inside], [5, 25, 50, 75, 95, 100]))
    area = (abs(x) < half_x) & (abs(z) < half_z) & (canopy >= lowest)
    discs = unary_union([shapely.Point(t['x'], t['z']).buffer(t['radius']) for t in inside])
    print('canopy inside, share of open and roofed ground', round(area.sum() * res * res / (4 * half_x * half_z), 3), 'covered by crowns', round(shapely.contains_xy(discs, x[area], z[area]).mean(), 3), 'crown area outside the canopy', round(1 - (shapely.contains_xy(discs, x[area], z[area]).sum() * res * res) / discs.area, 3))
    within = lambda list_: np.array([(x[r, c], z[r, c]) for r, c, *rest in list_ if abs(x[r, c]) < half_x and abs(z[r, c]) < half_z and not rest[2]])
    tops = within(crowns)
    for smooth in (.5, 1):
        other = within(find_crowns(canopy, smooth)); hit = np.min(np.hypot(*(tops[:, None] - other[None]).transpose(2, 0, 1)), axis=1)
        print('smoothing', smooth, 'm finds', len(other), 'visible tops instead of', len(tops), '; found again within 1.5 m', round((hit < 1.5).mean(), 3))

main()
