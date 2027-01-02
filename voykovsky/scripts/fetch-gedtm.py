"""Reads only the project area of the GEDTM30 terrain through a local relay that stops at 50 MB; values are metres, the scale tag of the file is wrong; run: .venv/Scripts/python scripts/fetch-gedtm.py data/raw/terrain.tif data/raw/gedtm30-v1.2.tif"""
import os, sys, threading, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import rasterio
from rasterio.windows import from_bounds
url = 'https://s3.opengeohub.org/global/dtm/v1.2/gedtm_rf_m_30m_s_20060101_20151231_go_epsg.4326.3855_v1.2.tif'
size, limit, used = 432407644715, 50_000_000, [0]
class Relay(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def do_HEAD(self):
        self.send_response(200); self.send_header('Content-Length', str(size)); self.send_header('Accept-Ranges', 'bytes'); self.end_headers()
    def do_GET(self):
        r = self.headers.get('Range')
        first, last = (int(v) for v in r[6:].split('-')) if r else (0, size)
        if not r or used[0] + last - first + 1 > limit:
            print('refused', r); self.send_response(403); self.send_header('Content-Length', '0'); self.end_headers(); return
        used[0] += last - first + 1
        with urllib.request.urlopen(urllib.request.Request(url, headers={'Range': r}), timeout=60) as a: body, span, code = a.read(), a.headers['Content-Range'], a.status
        self.send_response(code); self.send_header('Content-Range', span); self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)
server = ThreadingHTTPServer(('127.0.0.1', 0), Relay); threading.Thread(target=server.serve_forever, daemon=True).start()
old, target = sys.argv[1:3]
with rasterio.open(old) as d: bounds = d.bounds
with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT='90'), rasterio.open(f'/vsicurl/http://127.0.0.1:{server.server_port}/g.tif') as d:
    print(d.crs, d.shape, d.dtypes, d.nodata, d.scales, d.offsets)
    w = from_bounds(*bounds, d.transform).round_offsets().round_lengths(); b = d.read(1, window=w)
    with rasterio.open(target, 'w', driver='GTiff', width=b.shape[1], height=b.shape[0], count=1, dtype=b.dtype, crs=d.crs, transform=d.window_transform(w), nodata=d.nodata, compress='deflate') as o:
        o.write(b, 1); o.scales = d.scales; o.offsets = d.offsets
print('downloaded MB', round(used[0] / 1e6, 2), 'cells', b.shape, 'min/max', b.min(), b.max())
