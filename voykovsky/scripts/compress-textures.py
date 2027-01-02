"""Make the small AVIF textures the app loads from the JPGs in data/raw/textures (or another folder). Run: python scripts/compress-textures.py [folder with the JPGs]"""
import glob, os, sys
from multiprocessing import Pool
from PIL import Image

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
target = os.path.join(root, 'public', 'textures')
# chosen by eye and by error: relief shows faults first (72 bends it by up to 7 degrees)
qualities = {'color': 74, 'normal': 85, 'rough': 70, 'height': 80}

def compress(path):
    name = os.path.basename(path)[:-4]
    kind = name.rsplit('-', 1)[1]
    is_gray = kind in ('rough', 'height')
    out = os.path.join(target, name + '.avif')
    Image.open(path).convert('L' if is_gray else 'RGB').save(out, 'AVIF', quality=qualities[kind], subsampling='4:0:0' if is_gray else '4:4:4', speed=5, max_threads=2)
    return os.path.getsize(path), os.path.getsize(out)

if __name__ == '__main__':
    source = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'data', 'raw', 'textures')
    paths = sorted(glob.glob(os.path.join(source, '*.jpg')))
    if not paths: raise SystemExit(f'No JPGs in {source}')
    with Pool(4) as pool: sizes = pool.map(compress, paths)
    print(f'{len(sizes)} textures, {sum(s[0] for s in sizes) / 1e6:.1f} MB to {sum(s[1] for s in sizes) / 1e6:.1f} MB')
