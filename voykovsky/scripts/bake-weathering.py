"""Draws the masks of all dirt on walls into src/materials/weathering.jpg: red holds runs of water, green soft soot, repairs, cracks and strips along edges and the ground, blue a seamless pattern of patches. Everything is calculated here, no photo is used.
Run: .venv/Scripts/python.exe scripts/bake-weathering.py [output]. The cells are listed again in src/world/weathering/pick-mark-shape.ts."""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d, zoom

SIDE = 1024
OUTPUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent.parent / 'src/materials/weathering.jpg'


def main():
    rng = np.random.default_rng(41)
    runs, soft = np.zeros((SIDE, SIDE)), np.zeros((SIDE, SIDE))
    for column in range(8):
        runs[0:256, column * 128:column * 128 + 128] = draw_threads(rng, count=2 + column % 4, spread=0.08 + 0.03 * column, wash=0.45)
        runs[256:512, column * 128:column * 128 + 128] = draw_threads(rng, count=6 + column, spread=0.16 + 0.015 * column, wash=0.65)
        runs[512:768, column * 128:column * 128 + 128] = draw_threads(rng, count=9 + column, spread=0.3, wash=0.75, longest=0.75)
        runs[768:1024, column * 128:column * 128 + 128] = draw_tongue(rng, wide=0.05 + 0.02 * column if column < 4 else 0.14 + 0.04 * (column - 4))
    for column in range(4):
        soft[0:256, column * 256:column * 256 + 256] = draw_soot(rng, hangs=column < 2)
    for column in range(2):
        soft[256:512, column * 256:column * 256 + 256] = draw_patch(rng)
    for column in range(4):
        soft[256:512, 512 + column * 128:640 + column * 128] = draw_crack(rng)
    soft[512:640] = draw_fringe(rng)
    soft[640:768], soft[768:896], soft[896:1024] = draw_tide(rng), draw_splashes(rng), draw_growth(rng)
    pattern = noise(rng, (SIDE, SIDE), 60) * 0.5 + noise(rng, (SIDE, SIDE), 22) * 0.45 + noise(rng, (SIDE, SIDE), 7) * 0.3 + noise(rng, (SIDE, SIDE), 2) * 0.16
    picture = np.stack([runs, soft, pattern / pattern.std() * 0.17 + 0.5], axis=2)
    Image.fromarray((picture.clip(0, 1) * 255).round().astype(np.uint8)).save(OUTPUT, quality=90, subsampling=0, optimize=True)


def noise(rng, shape, size):
    """Smooth and seamless, with mean 0 and spread 1; size is one number or one per axis"""
    field = gaussian_filter(rng.normal(size=shape), size, mode='wrap')
    return (field - field.mean()) / field.std()


def step(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def margin(height, width, sides=6, top=2, bottom=20):
    """Brings a cell to nothing at its rim"""
    x, y = np.arange(width), np.arange(height)[:, None]
    return step(0, sides, x) * step(0, sides, width - 1 - x) * step(0, top, y) * step(0, bottom, height - 1 - y)


def draw_threads(rng, count, spread, wash, longest=0.95):
    """Drops that run down one after the other: each is drawn into the paths before it, so that threads join, stop and start again"""
    scale = 3
    width, height = 128 * scale, 256 * scale
    paths, x = np.zeros((height, width)), np.arange(width)
    for _ in range(count):
        place = width * np.clip(0.5 + (rng.uniform(-1, 1) if spread > 0.25 else rng.normal() * 0.7) * spread, 0.1, 0.9)
        length = height * np.clip(rng.lognormal(-0.75, 0.5), 0.12, longest)
        broad = scale * rng.choice([0.9, 1.5, 2.6, 4.2], p=[0.35, 0.35, 0.2, 0.1])
        strong, lean = rng.uniform(0.5, 1), 0
        flow = np.clip(0.75 + 0.45 * gaussian_filter1d(rng.normal(size=height + 1), 26) * 9, 0.12, 1.2)
        swell = 1 + 0.35 * gaussian_filter1d(rng.normal(size=height + 1), 18) * 8
        split = rng.uniform(0.2, 0.7) * length if rng.random() < 0.3 else None
        branches = [place]
        for y in range(int(length)):
            left = 1 - y / length
            if split and len(branches) == 1 and y > split:
                branches.append(branches[0] + 1.5 * scale)
            for index, at in enumerate(branches):
                near = slice(max(int(at) - 14, 0), min(int(at) + 15, width))
                wet = paths[max(y - 3, 0), near]
                pull = ((wet * (x[near] - at)).sum() / (wet.sum() + 1.5)) * 0.05
                lean = lean * 0.94 + rng.normal() * 0.022
                branches[index] = np.clip(at + lean + pull + (0.12 * index if y < (split or 0) + 60 else 0), 12, width - 12)
                size = max(broad * swell[y] * (0.55 + 0.45 * left), 0.8)
                line = np.exp(-(((x[near] - branches[index]) / size) ** 2) * 0.7)
                paths[y, near] = np.maximum(paths[y, near], line * strong * flow[y] * min(left * 2.5, 1) ** 0.8) + line * 0.05
    small = paths.reshape(256, scale, 128, scale).mean(axis=(1, 3))
    halo = gaussian_filter(small, (14, 5)) * 1.9 + gaussian_filter(small, (30, 10)) * 1.4
    uneven = np.clip(0.8 + 0.35 * noise(rng, small.shape, (16, 4)) + 0.15 * noise(rng, small.shape, 1.5), 0.15, 1.5)
    return np.clip(small * (0.8 + 0.2 * uneven) + halo * wash * uneven * step(1, 0.1, np.arange(256)[:, None] / 256), 0, 1) * margin(256, 128)


def draw_tongue(rng, wide):
    """One run from a single source, broad above and pulled out into a few tips: rust under iron, lime under a joint"""
    y = np.linspace(0, 1, 256)[:, None]
    x = np.linspace(-0.5, 0.5, 128)[None, :]
    drift = gaussian_filter1d(rng.normal(size=256), 30)[:, None] * 0.12
    reach = np.zeros((256, 128))
    for _ in range(3 + int(wide * 25)):
        at, length = rng.normal() * wide * 0.5, rng.uniform(0.25, 0.92)
        half = wide * rng.uniform(0.15, 0.5) * (1 - 0.65 * np.clip(y / length, 0, 1)) + 0.006
        reach = np.maximum(reach, np.exp(-(((x - at - drift) / half) ** 2)) * step(length, length * 0.35, y) * rng.uniform(0.55, 1))
    soaked = gaussian_filter(reach, (10, 5)) * 0.5
    return np.clip((reach * 0.85 + soaked) * np.clip(0.85 + 0.25 * noise(rng, reach.shape, (9, 2)), 0.3, 1.2), 0, 1) * margin(256, 128)


def draw_soot(rng, hangs):
    y, x = np.linspace(0, 1, 256)[:, None], np.linspace(-1, 1, 256)[None, :]
    cloud = noise(rng, (256, 256), 26) * 0.5 + noise(rng, (256, 256), 10) * 0.3 + noise(rng, (256, 256), 3) * 0.12
    if not hangs:
        return np.clip(step(1.05, 0.1, np.hypot(x * 1.05, (y - 0.5) * 2.1) + cloud * 0.22) * (0.85 + 0.25 * cloud), 0, 1) * margin(256, 256, sides=14, top=14)
    # soot stays where rain does not reach and ends in fingers where water found its way
    fingers = noise(rng, (1, 256), (0, 6)) * 0.13 + noise(rng, (1, 256), (0, 22)) * 0.16
    body = step(0.95, 0.05, y + fingers + cloud * 0.12) ** 1.4 * step(1.0, 0.75, np.abs(x) + cloud * 0.08)
    return np.clip(body * (0.85 + 0.2 * cloud), 0, 1) * margin(256, 256, sides=14)


def draw_patch(rng):
    """Repainted piece with straight but hand-drawn edges and lanes of the roller"""
    y, x = np.arange(256)[:, None], np.arange(256)[None, :]
    wobble = [gaussian_filter1d(rng.normal(size=256), 9, mode='wrap') * 9 + 20 for _ in range(4)]
    inside = step(-1, 1.5, x - wobble[0][:, None]) * step(-1, 1.5, 255 - x - wobble[1][:, None]) * step(-1, 1.5, y - wobble[2][None, :]) * step(-1, 1.5, 255 - y - wobble[3][None, :])
    lanes = noise(rng, (256, 256), (40, 5)) * 0.06 + noise(rng, (256, 256), 20) * 0.07
    return np.clip(inside * (0.82 + lanes), 0, 1)


def draw_crack(rng):
    scale = 4
    field = np.zeros((256 * scale, 128 * scale))
    heads = [(rng.uniform(0.4, 0.6) * 128 * scale, 8 * scale, rng.uniform(-0.2, 0.2), 1.0)]
    while heads:
        x, y, slope, strong = heads.pop()
        for _ in range(int(230 * scale * strong)):
            slope = np.clip(slope * 0.985 + rng.normal() * 0.09, -1.4, 1.4)
            x, y = x + slope, y + 1
            if not (8 * scale < x < 120 * scale and y < 248 * scale):
                break
            field[int(y), int(x) - 1:int(x) + 2] = strong
            if rng.random() < 0.0022 and strong > 0.4:
                heads.append((x, y, rng.choice([-1, 1]) * rng.uniform(0.5, 1.2), strong * 0.5))
    small = field.reshape(256, scale, 128, scale).mean(axis=(1, 3))
    return np.clip(small * 1.6 * np.clip(0.8 + 0.5 * noise(rng, small.shape, 9), 0.1, 1.3), 0, 1) * margin(256, 128)


def draw_fringe(rng):
    """Below an edge: a dark line with short drips, crowded here and missing there"""
    y = np.arange(128)[:, None]
    crowd = step(-0.7, 1.4, noise(rng, (1, SIDE), (0, 34)))
    line = np.exp(-y / 5) * (0.35 + 0.5 * step(-1, 1.2, noise(rng, (1, SIDE), (0, 14))))
    drips = np.zeros((128, SIDE))
    x = np.arange(SIDE)
    for _ in range(170):
        at = rng.integers(SIDE)
        if rng.random() > crowd[0, at]:
            continue
        length, broad = np.clip(rng.lognormal(2.9, 0.7), 5, 112), rng.choice([0.7, 1.1, 1.9, 3.5], p=[0.35, 0.35, 0.2, 0.1])
        away = np.abs(x - at)
        shift = np.minimum(away, SIDE - away)
        drips = np.maximum(drips, np.exp(-((shift / broad) ** 2)) * np.clip(1 - y / length, 0, 1) ** 0.8 * rng.uniform(0.25, 0.9))
    veil = np.exp(-y / 42) * (0.25 + 0.75 * crowd) * 0.7 * np.clip(1 + 0.3 * noise(rng, (128, SIDE), 5), 0.2, 1.6)
    return np.clip(np.maximum(line, drips) + veil, 0, 1) * step(0, 2, y) * step(0, 16, 127 - y)


def draw_tide(rng):
    """Rising damp: soaked up to an uneven line, with a harder rim where it dries"""
    y = np.linspace(1, 0, 128)[:, None]
    top = 0.4 + 0.13 * noise(rng, (1, SIDE), (0, 70)) + 0.06 * noise(rng, (1, SIDE), (0, 18)) + 0.02 * noise(rng, (1, SIDE), (0, 4))
    depth = top - y + 0.03 * noise(rng, (128, SIDE), 5)
    soaked = step(-0.03, 0.05, depth) * (0.32 + 0.6 * np.clip(depth / 0.5, 0, 1))
    rim = np.exp(-(((depth - 0.03) / 0.03) ** 2)) * 0.22 * np.clip(1 + 0.6 * noise(rng, (1, SIDE), (0, 25)), 0, 2)
    return np.clip((soaked + rim) * (1 + 0.12 * noise(rng, (128, SIDE), 9)), 0, 1) * step(0, 8, np.arange(128)[:, None])


def draw_splashes(rng):
    y = np.linspace(1, 0, 128)[:, None]
    scale = 2
    dots = np.zeros((128 * scale, SIDE * scale))
    yy, xx = np.mgrid[-6:7, -6:7]
    for _ in range(9000):
        up = rng.exponential(0.2)
        if up > 0.93:
            continue
        row, column = int((1 - up) * 128 * scale), rng.integers(SIDE * scale)
        blob = np.exp(-(yy ** 2 * 0.7 + xx ** 2) / rng.choice([0.7, 1.6, 5.0], p=[0.6, 0.32, 0.08])) * rng.uniform(0.2, 0.8)
        rows = np.arange(row - 6, row + 7)
        kept = (rows >= 0) & (rows < 128 * scale)
        cells = np.ix_(rows[kept], (np.arange(column - 6, column + 7)) % (SIDE * scale))
        dots[cells] = np.maximum(dots[cells], blob[kept])
    small = zoom(dots, 1 / scale, order=1, grid_mode=True, mode='grid-wrap')
    crowd = np.clip(0.75 + 0.35 * noise(rng, (1, SIDE), (0, 45)), 0.15, 1.4)
    veil = np.exp(-y / (0.3 * np.clip(crowd, 0.4, 1.4))) * 0.85 * np.clip(1 + 0.25 * noise(rng, (128, SIDE), 4), 0.2, 1.6)
    return np.clip(small * crowd * 1.1 + veil, 0, 1) * step(0, 8, np.arange(128)[:, None])


def draw_growth(rng):
    """Algae and salt settle in islands close to the ground"""
    y = np.linspace(1, 0, 128)[:, None]
    islands = noise(rng, (128, SIDE), 16) * 0.55 + noise(rng, (128, SIDE), 6) * 0.35 + noise(rng, (128, SIDE), 1.6) * 0.22
    return step(0.1, 0.95, islands * 0.55 + 0.95 - y * 1.9) * step(0, 10, np.arange(128)[:, None])


main()
