"""Overture Maps buildings and building parts of the area as GeoJSON; run: .venv/Scripts/python scripts/fetch-overture.py [--release 2026-12-16.0]"""
import argparse, json, os, urllib.request
import duckdb

S, W, N, E = 55.81398, 37.49576, 55.82095, 37.50950
raw = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../data/raw')
layers = dict(building='buildings', building_part='buildings')

def main():
    args = argparse.ArgumentParser()
    args.add_argument('--release')
    release = args.parse_args().release or latest_release()
    db = duckdb.connect()
    db.execute("install httpfs; load httpfs; install spatial; load spatial; set s3_region='us-west-2'")
    db.execute("set s3_access_key_id=''; set s3_secret_access_key=''")
    os.makedirs(raw, exist_ok=True)
    for kind, theme in layers.items(): fetch(db, release, kind, theme)

def latest_release():
    with urllib.request.urlopen('https://stac.overturemaps.org/catalog.json', timeout=60) as r: return json.load(r)['latest']

def fetch(db, release, kind, theme):
    """The bbox columns let the reader skip every row group outside the area."""
    path = f's3://overturemaps-us-west-2/release/{release}/theme={theme}/type={kind}/*'
    rows = db.execute(f"""select to_json(columns(* exclude (geometry))), ST_AsGeoJSON(geometry) as shape from read_parquet('{path}')
        where bbox.xmin < {E} and bbox.xmax > {W} and bbox.ymin < {N} and bbox.ymax > {S}""")
    names = [c[0] for c in rows.description]
    features = []
    for row in rows.fetchall():
        values = dict(zip(names, row)); shape = json.loads(values.pop('shape'))
        features.append(dict(type='Feature', geometry=shape, properties={k: json.loads(v) for k, v in values.items() if v not in (None, 'null')}))
    with open(os.path.join(raw, f'overture-{kind}.json'), 'w', encoding='utf8') as f:
        json.dump(dict(type='FeatureCollection', release=release, features=features), f, ensure_ascii=False)
    print(kind, len(features), 'from', release)

main()
