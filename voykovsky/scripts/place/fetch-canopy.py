"""Cuts the canopy heights (CHMv2, Meta and WRI, CC BY 4.0) around a place out of all tiles it touches; run: python scripts/place/fetch-canopy.py <place folder>"""
import math, os, sys
from pathlib import Path
import numpy as np, rasterio
from rasterio.merge import merge
sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parent.parent)]
from place_settings import Place

os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', AWS_NO_SIGN_REQUEST='YES', GDAL_HTTP_TIMEOUT='60')
source = '/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3/chm/{}.tif'
half_earth, zoom = 20037508.342789244, 10

def main():
    place = Place(sys.argv[1]); reach = 350
    (w, e), (n, s) = (tuple(float(v) for v in p) for p in place.to_earth(*(np.array(v, float) for v in ((-place.half_x - reach, place.half_x + reach), (-place.half_z - reach, place.half_z + reach)))))
    (x0, y1), (x1, y0) = mercator(w, n), mercator(e, s)
    size = 2 * half_earth / 2 ** zoom
    column, row = (lambda x: int((x + half_earth) // size)), (lambda y: int((half_earth - y) // size))
    tiles = [rasterio.open(source.format(quadkey(i, j))) for i in range(column(x0), column(x1) + 1) for j in range(row(y1), row(y0) + 1)]
    # merge() puts every tile where it belongs; a window that sticks out of one tile must not be read by hand
    heights, transform = merge(tiles, bounds=(x0, y0, x1, y1))
    with rasterio.open(place.raw / 'canopy.tif', 'w', driver='GTiff', width=heights.shape[2], height=heights.shape[1], count=1, dtype=heights.dtype, crs=tiles[0].crs, transform=transform, nodata=tiles[0].nodata, compress='deflate') as d: d.write(heights)
    print(len(tiles), 'tiles', heights.shape, heights.mean(), heights.max())

def mercator(longitude, latitude): return math.radians(longitude) * 6378137, math.asinh(math.tan(math.radians(latitude))) * 6378137

def quadkey(x, y): return ''.join(str((x >> i & 1) + 2 * (y >> i & 1)) for i in range(zoom - 1, -1, -1))

main()
