"""Cut flat pictures out of 360° photos, so that match-cameras.py and overlay-photo.mjs can treat them like any other photo.

Run: .venv/Scripts/python scripts/cut-panorama.py
Reads the wanted headings from `cuts` in data/reference/sign-marks.json, the panoramas from data/photos/, and adds the cuts to data/sources/sign-photos.json.
"""
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.spatial.transform import Rotation

root = Path(__file__).resolve().parents[1]
size = 2048


def main():
    cuts = json.loads((root / 'data/reference/sign-marks.json').read_text(encoding='utf8'))['cuts']
    path = root / 'data/sources/sign-photos.json'
    saved = json.loads(path.read_text(encoding='utf8'))
    photos = {p['id']: p for p in saved['photos']}
    for cut in cuts:
        whole = photos[cut['photo']]
        name = f"{cut['photo']}-{cut['heading']}"
        focal = 0.5 / math.tan(math.radians(cut['width'] / 2))
        picture = flatten({'photo': np.asarray(Image.open(root / f"data/photos/{cut['photo']}.jpg").convert('RGB')), 'heading': math.radians(cut['heading']), 'rotation': whole['camera']['rotation'], 'focal': focal})
        Image.fromarray(picture).save(root / f'data/photos/{name}.jpg', quality=93)
        photos[name] = {**whole, 'id': name, 'heading': cut['heading'], 'width': size, 'height': size, 'camera': {'type': 'perspective', 'parameters': [focal, 0, 0], 'rotation': None}}
    path.write_text(json.dumps({**saved, 'photos': list(photos.values())}, ensure_ascii=False, indent=2), encoding='utf8')


def flatten(job):
    """Bilinear look-up of a level square view with the given focal length (share of the side); rotation is the axis and angle from east, north, up to the photo"""
    photo, heading, focal = job['photo'], job['heading'], job['focal']
    high, wide = photo.shape[:2]
    a, b = np.meshgrid((np.arange(size) + 0.5 - size / 2) / (focal * size), (np.arange(size) + 0.5 - size / 2) / (focal * size))
    sin, cos = math.sin(heading), math.cos(heading)
    rays = np.stack((sin + a * cos, cos - a * sin, -b), -1) @ Rotation.from_rotvec(job['rotation']).as_matrix().T
    u = (np.arctan2(rays[..., 0], rays[..., 2]) / (2 * math.pi) + 0.5) * wide - 0.5
    v = (np.arctan2(rays[..., 1], np.hypot(rays[..., 0], rays[..., 2])) / math.pi + 0.5) * high - 0.5
    left, top = np.floor(u).astype(int), np.clip(np.floor(v).astype(int), 0, high - 2)
    s, t = (u - left)[..., None], (v - top)[..., None]
    spots = [photo[top + down, (left + right) % wide].astype(float) for down, right in ((0, 0), (0, 1), (1, 0), (1, 1))]
    mixed = (spots[0] * (1 - s) + spots[1] * s) * (1 - t) + (spots[2] * (1 - s) + spots[3] * s) * t
    return np.clip(mixed + 0.5, 0, 255).astype(np.uint8)


if __name__ == '__main__':
    main()
