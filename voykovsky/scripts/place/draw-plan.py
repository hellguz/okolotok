"""A plan of a baked place, to check it at a glance; run: python scripts/place/draw-plan.py <place folder> <picture> [x z half]"""
import json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

crowns = {'shrub': '#5f7f3a', 'spruce': '#0a5a4a', 'pine': '#2d7a5a', 'birch': '#a8c85a', 'poplar': '#7ab04a'}
fences = {'default': '#e03030', 'mesh': '#ff8a3a', 'wall': '#702020'}

def main(folder, picture, size=1900):
    out = Path(folder) / 'public/data'; area = json.loads((out / 'area.json').read_text('utf8'))
    half = (area['halfX'], area['halfZ']); middle = (0, 0)
    if len(sys.argv) > 5: middle, half = (float(sys.argv[3]), float(sys.argv[4])), (float(sys.argv[5]),) * 2
    scale = size / 2 / half[0]
    q = lambda p: ((p[0] - middle[0] + half[0]) * scale, (p[1] - middle[1] + half[1]) * scale)
    ground = ground_colours(out)
    px = ground.width / 2 / area['halfX']; left, top = (middle[0] - half[0] + area['halfX']) * px, (middle[1] - half[1] + area['halfZ']) * px
    im = ground.transform((size, round(size * half[1] / half[0])), Image.EXTENT, (left, top, left + 2 * half[0] * px, top + 2 * half[1] * px)); d = ImageDraw.Draw(im)
    for deck in area['street']['decks']:
        s = deck['sections']; d.polygon([q(v[:2]) for v in s] + [q(v[2:4]) for v in s[::-1]], fill='#b9a9d9', outline='#503080')
    for ballast in area.get('railway', {}).get('tracks', []): d.line([q(p) for p in ballast['points']], fill='#303030', width=2)
    for m in area['marks']:
        a, b = (m[0] - m[2] * m[4] / 2, m[1] - m[3] * m[4] / 2), (m[0] + m[2] * m[4] / 2, m[1] + m[3] * m[4] / 2)
        d.line([q(a), q(b)], fill='#ffe060' if len(m) > 6 else '#ffffff', width=max(round(m[5] * scale), 1))
    for c in area['curbs']: d.line([q(p) for p in c], fill='#d8d8e8', width=2)
    for b in area['buildings']:
        for k, ring in enumerate(b['rings']): d.polygon([q(p) for p in ring['points']], fill=b['wall'] if not k else '#86a060', outline='#202020')
        ridge(d, q, b)
        for ring in b['rings']:
            c = ring['points']
            for a, e, party in zip(c, c[1:] + c[:1], ring['party']):
                if party: d.line([q(a), q(e)], fill='#e020c0', width=3)
        for o, colour in ((b['doors'], '#ff2020'), (b['shops'], '#2060ff')):
            for s in o:
                c = b['rings'][s['ring']]['points']; a, e = c[s['edge']], c[(s['edge'] + 1) % len(c)]; t = s['at'] / max(math.dist(a, e), .1)
                dot(d, q((a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t)), 4, colour)
        c = b['rings'][0]['points']; x, z = np.mean(c, axis=0); d.text(q((x, z)), str(b['levels']), fill='#000000')
    for f in area['street']['barriers']: d.line([q(p) for p in f['points']], fill=fences.get(f['kind'], fences['default']), width=2)
    for h in area['street']['hedges']: d.line([q(p) for p in h], fill='#104010', width=5)
    for kind, x, z, _, r, guessed in area['trees']:
        a, b = q((x, z)); s = r * scale * .8; d.ellipse([a - s, b - s, a + s, b + s], outline=crowns.get(kind, '#2f8f2f' if guessed else '#00ff60'), width=1 if guessed else 3)
    for x, z, *_ in area['lamps']: dot(d, q((x, z)), 3, '#ffff00')
    for x, z, *_ in area['benches']: dot(d, q((x, z)), 3, '#ff9000')
    for _, x, z, *_ in area['street']['objects']: dot(d, q((x, z)), 3, '#00e0ff')
    for _, x, z, *_ in area['signs']: dot(d, q((x, z)), 4, '#ff00ff')
    im.save(picture)

def ground_colours(out):
    mask = np.asarray(Image.open(out / 'surfaces.png').convert('RGB')); kinds = Image.open(out / 'surface-kinds.png').convert('RGB')
    kinds = np.asarray(kinds.resize(mask.shape[1::-1]))
    colour = np.full(mask.shape, (150, 180, 120), 'uint8')
    tone = kinds[..., 1:2].astype(float) / 255
    colour = np.where(mask[..., 2:3] > 127, np.array((160, 130, 95), 'uint8'), colour)
    colour = np.where(mask[..., :1] > 127, (118 - kinds[..., :1] / 255 * 50 + (tone - .5) * 40).astype('uint8') * np.ones(3, 'uint8'), colour)
    paving = np.where(tone < .15, np.array((165, 165, 180), 'uint8'), np.where(tone < .66, np.array((205, 195, 175), 'uint8'), np.array((190, 110, 90), 'uint8')))
    return Image.fromarray(np.where(mask[..., 1:2] > 127, paving, colour).astype('uint8'))

def ridge(d, q, b):
    """Highest lines of the roof"""
    v = np.array(b['roof']).reshape(-1, 3, 3) if b['roof'] and len(b['roof']) % 9 == 0 else []
    top = max((t[:, 1].max() for t in v), default=0)
    for t in v:
        for i in range(3):
            a, e = t[i], t[(i + 1) % 3]
            if top and min(a[1], e[1]) > top - .05: d.line([q((a[0], a[2])), q((e[0], e[2]))], fill='#ffffff', width=2)

def dot(d, p, r, colour): d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=colour, outline='#000000')

main(sys.argv[1], sys.argv[2])
