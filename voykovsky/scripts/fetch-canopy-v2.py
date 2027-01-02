"""Clip the CHMv2 canopy height and its image dates to the area; run: .venv/Scripts/python scripts/fetch-canopy-v2.py"""
import json, math, os, urllib.request
import rasterio
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds
from shapely.geometry import box, shape

os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT='60')
S, W, N, E = 55.81398, 37.49576, 55.82095, 37.50950
# the backdrop trees of bake-area.py reach about 220 m past the box
pad = .0022
raw = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../data/raw')
bucket = 'https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3'

def main():
    os.makedirs(raw, exist_ok=True)
    tiles = {quadkey(lon, lat, 10) for lon in (W - pad, E + pad) for lat in (S - pad, N + pad)}
    if len(tiles) > 1: raise ValueError(f'the area spans several tiles: {tiles}')
    tile = tiles.pop()
    with rasterio.open(f'/vsicurl/{bucket}/chm/{tile}.tif') as d:
        window = from_bounds(*transform_bounds('EPSG:4326', d.crs, W - pad, S - pad, E + pad, N + pad), d.transform).round_offsets().round_lengths()
        heights = d.read(1, window=window)
        profile = dict(driver='GTiff', width=heights.shape[1], height=heights.shape[0], count=1, dtype=heights.dtype, crs=d.crs, transform=d.window_transform(window), nodata=d.nodata, compress='deflate')
        print(tile, heights.shape, d.crs, 'pixel', d.res, heights.dtype, 'nodata', d.nodata, 'min/mean/max', heights.min(), heights.mean(), heights.max(), d.tags())
    with rasterio.open(os.path.join(raw, 'canopy-v2.tif'), 'w', **profile) as o: o.write(heights, 1)
    with urllib.request.urlopen(f'{bucket}/metadata/{tile}.geojson', timeout=120) as r: images = json.load(r)
    area = box(W, S, E, N)
    images['features'] = [f for f in images['features'] if shape(f['geometry']).intersects(area)]
    with open(os.path.join(raw, 'canopy-v2-images.json'), 'w', encoding='utf8') as f: json.dump(images, f)
    for f in images['features']: print(f['properties'], 'covers', round(shape(f['geometry']).intersection(area).area / area.area, 3))

def quadkey(lon, lat, z):
    n = 2 ** z; r = math.radians(lat)
    x, y = int((lon + 180) / 360 * n), int((1 - math.asinh(math.tan(r)) / math.pi) / 2 * n)
    return ''.join(str((x >> i & 1) + 2 * (y >> i & 1)) for i in range(z - 1, -1, -1))

main()
