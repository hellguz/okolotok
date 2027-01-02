"""Clip canopy height (Meta/WRI ~1 m) and terrain (Copernicus GLO-30) to the area; run: python scripts/fetch-rasters.py"""
import math, os, sys
import numpy as np, rasterio
from rasterio.windows import from_bounds
from rasterio.warp import transform_bounds
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', AWS_NO_SIGN_REQUEST='YES', GDAL_HTTP_TIMEOUT='50')
W,S,E,N = 37.497559,55.814979,37.507698,55.819952
raw = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'raw')
def quadkey(lon, lat, z):
    n=2**z; x=int((lon+180)/360*n); r=math.radians(lat); y=int((1-math.asinh(math.tan(r))/math.pi)/2*n)
    return ''.join(str(((x>>i)&1)+2*((y>>i)&1)) for i in range(z-1,-1,-1))
def clip(url, name, pad):
    with rasterio.open(url) as d:
        b = transform_bounds('EPSG:4326', d.crs, W-pad, S-pad, E+pad, N+pad)
        w = from_bounds(*b, d.transform).round_offsets().round_lengths()
        a = d.read(1, window=w); t = d.window_transform(w)
        with rasterio.open(os.path.join(raw,name),'w',driver='GTiff',width=a.shape[1],height=a.shape[0],count=1,dtype=a.dtype,crs=d.crs,transform=t) as o: o.write(a,1)
        print(name, a.shape, d.crs, t.a, 'min/mean/max', a.min(), a.mean(), a.max(), 'cover>3m', (a>3).mean())
if sys.argv[1]=='chm':
    clip(f'/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/{quadkey(W,N,9)}.tif','canopy.tif',0.003)
else:
    t='Copernicus_DSM_COG_10_N55_00_E037_00_DEM'
    clip(f'/vsicurl/https://copernicus-dem-30m.s3.amazonaws.com/{t}/{t}.tif','terrain.tif',0.002)
