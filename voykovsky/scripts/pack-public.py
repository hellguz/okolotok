"""Packs the data maps of a place smaller without changing a pixel: every PNG below becomes a lossless WebP beside it, and data/packed.json notes which PNG each was made from. The built page loads the WebP (src/storage/site-files.ts); the build refuses a WebP that is older than its PNG (vite.config.js). Run after the bakes: python scripts/pack-public.py <public folder of the place> [folder to write to, the same by default]"""
import hashlib, json, os, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image

names = ['surfaces', 'surface-kinds', 'soil', 'walk-field', 'water-ground', 'water-flow', 'water-course', 'paving-cells']

def pack(job):
    source, target = job
    picture = Image.open(source)
    if picture.mode not in ('RGB', 'L'): raise SystemExit(f'{source} is {picture.mode}; only pictures without alpha keep every number in all browsers')
    picture.save(target, 'WEBP', lossless=True, quality=100, method=6, exact=True)
    if not np.array_equal(np.asarray(picture), np.asarray(Image.open(target).convert(picture.mode))): raise SystemExit(f'{target} differs from {source}')
    with open(source, 'rb') as file: digest = hashlib.sha256(file.read()).hexdigest()[:16]
    return os.path.basename(source), digest, os.path.getsize(source), os.path.getsize(target)

if __name__ == '__main__':
    if len(sys.argv) < 2: raise SystemExit('Give the public folder of the place')
    source = os.path.join(sys.argv[1], 'data')
    target = os.path.join(sys.argv[2] if len(sys.argv) > 2 else sys.argv[1], 'data')
    os.makedirs(target, exist_ok=True)
    jobs = [(os.path.join(source, f'{name}.png'), os.path.join(target, f'{name}.webp')) for name in names if os.path.exists(os.path.join(source, f'{name}.png'))]
    if not jobs: raise SystemExit(f'No data maps in {source}')
    with Pool(4) as pool: packed = pool.map(pack, jobs)
    with open(os.path.join(target, 'packed.json'), 'w') as file: json.dump({name: digest for name, digest, _, _ in packed}, file, indent=1)
    for name, _, before, after in packed: print(f'{name}: {before / 1e3:.0f} kB to {after / 1e3:.0f} kB')
    print(f'{len(packed)} maps, {sum(p[2] for p in packed) / 1e6:.2f} MB to {sum(p[3] for p in packed) / 1e6:.2f} MB')
