"""Solve the real cameras of photos from marked points on known walls (data/reference/photo-marks.json).

Run: .venv/Scripts/python scripts/match-cameras.py [group] [--save] [--marks sign-marks.json --photos sign-photos.json --solved solved-signs.json]
A group with `track` holds photos of one drive: their recorded positions agree with each other, so they move together (metres they may stray, usual shared move).
`recordedSpread` holds single photos within some metres of their recorded positions; `shifts` are the start positions tried.
All photos of a group are solved together: each has a position, heading, pitch and roll, they share heights and spots
that the map does not know. Start values and lens come from Mapillary. Uses scipy (BSD-3-Clause) and numpy (BSD-3-Clause).
"""
import argparse
import json
import math
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares
from corner_moves import load_corner_moves

root = Path(__file__).resolve().parents[1]
metres = 111320
photo_size = 2048
camera_height = (1.5, 0.35)
"""Metres above the ground in these car photos: usual value and spread"""
map_spread = 0.8
"""Metres that a mapped corner may usually be off"""


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('group', nargs='?')
    parser.add_argument('--save', action='store_true')
    parser.add_argument('--marks', default='photo-marks.json')
    parser.add_argument('--photos', default='street-level.json')
    parser.add_argument('--solved', default='solved-cameras.json')
    args = parser.parse_args()
    area = json.loads((root / 'public/data/area.json').read_text(encoding='utf8'))
    marks = json.loads((root / 'data/reference' / args.marks).read_text(encoding='utf8'))
    photos = {p['id']: p for p in json.loads((root / 'data/sources' / args.photos).read_text(encoding='utf8'))['photos']}
    solved = {}
    for group in marks['groups']:
        if args.group in (None, group['name']):
            solved[group['name']] = solve({'group': group, 'area': area, 'photos': photos})
    if args.save:
        save_views({'groups': marks['groups'], 'solved': solved, 'photos': photos})
        (root / 'data/reference' / args.solved).write_text(json.dumps({'about': 'Written by scripts/match-cameras.py. x, z, y in metres of the model (y is the world height), degrees, fov is vertical; k1 and k2 are the lens distortion, errors are pixels of the 2048 px photo.', 'groups': solved}, ensure_ascii=False, indent=1), encoding='utf8')


def solve(job):
    group, area, photos = job['group'], job['area'], job['photos']
    ids = list(group['photos'])
    # a building of several parts counts with its first one, the main block
    # the model already holds the corners of the last run; every run starts from the map again
    moved = load_corner_moves(root / 'data/reference')
    rings = {b['id']: [[x - dx, z - dz] for k, (x, z) in enumerate(b['rings'][0]['points']) for dx, dz in [moved.get(b['id'], {}).get(k, [0, 0])]] for b in reversed(area['buildings'])}
    marks = [{**mark, 'photo': index} for index, id in enumerate(ids) for mark in group['photos'][id]]
    heights = sorted({m[key] for m in marks for key in ('height', 'at', 'out') if isinstance(m.get(key), str)})
    spots = sorted({m['point'] for m in marks if 'point' in m})
    lens = photos[ids[0]]['camera']['parameters']
    corners = sorted({(m['building'], (m['edge'] + end) % len(rings[m['building']])) for m in marks if 'building' in m for end in (0, 1)})
    problem = {'corners': corners, 'marks': marks, 'sizes': group.get('sizes', []), 'rings': rings, 'heights': heights, 'spots': spots, 'lens': lens, 'area': area, 'count': len(ids), 'track': group.get('track'), 'recordedSpread': group.get('recordedSpread'), 'camera': group.get('cameraHeight', camera_height), 'stiff': group.get('mapSpread', map_spread), 'headings': np.array([math.radians(photos[id]['heading']) for id in ids]), 'recorded': np.array([to_local(photos[id]['lon'], photos[id]['lat']) for id in ids])}
    best = None
    for shift in [(0, 0)] if group.get('track') else group.get('shifts', [(17, 0), (24, 0)]):
        start = []
        for id in ids:
            x, z = to_local(photos[id]['lon'], photos[id]['lat'])
            x, z = x + shift[0], z + shift[1]
            start += [x, ground_height(area, x, z) + problem['camera'][0], z, math.radians(photos[id]['heading']), 0, 0]
        anchor = rings[next(m['building'] for m in marks if 'building' in m)][3]
        start += [first_guess(name, marks) for name in heights] + [anchor[0], 11, anchor[1]] * len(spots) + [0, 0] * len(corners) + [lens[0]]
        rough = least_squares(residuals, start, args=(problem,), loss='soft_l1', f_scale=3, max_nfev=150, x_scale='jac')
        if best is None or rough.cost < best.cost:
            best = rough
    return report({'values': best.x, 'jacobian': best.jac, 'problem': problem, 'ids': ids, 'name': group['name'], 'photos': photos})


def save_views(job):
    """Write the solved cameras into comparison-views.json, in place of an older view of the same photo"""
    path = root / 'data/reference/comparison-views.json'
    saved = json.loads(path.read_text(encoding='utf8'))
    saved['units']['lens'] = 'focal length as a share of the longer side and two radial distortion terms, to straighten the photo'
    for group in job['groups']:
        for id, about in group.get('views', {}).items() if group['name'] in job['solved'] else []:
            camera, photo = job['solved'][group['name']]['cameras'][id], job['photos'][id]
            x, z = to_local(photo['lon'], photo['lat'])
            view = {
                'name': about['name'], 'shows': about['shows'], 'subjects': about['subjects'],
                'photo': {**{key: photo[key] for key in ('source', 'id', 'page', 'author', 'licence', 'date')}, 'aspect': round(photo['width'] / photo['height'], 4), **hour_of({'photo': photo, 'photos': job['photos'], 'group': group})},
                'camera': {key: camera[key] for key in ('x', 'z', 'height', 'heading', 'pitch', 'roll', 'fov', 'lens')},
                'recorded': {'x': round(x, 1), 'z': round(z, 1), 'heading': round(photo['heading'], 1)},
                'correction': {'positionMetres': round(math.hypot(camera['x'] - x, camera['z'] - z), 1), 'x': round(camera['x'] - x, 1), 'z': round(camera['z'] - z, 1), 'headingDegrees': round((camera['heading'] - photo['heading'] + 180) % 360 - 180, 1)},
                'alignment': {'quality': 'solved', 'note': f"scripts/match-cameras.py: {camera['errorRms']} px mean error over {camera['marks']} marks of a {photo_size} px photo, position to about {max(camera['spread']):.1f} m"},
                'keepTop': about['keepTop'],
                **{key: about[key] for key in ('weather', 'hide') if key in about},
            }
            old = next((i for i, other in enumerate(saved['views']) if other['photo']['id'] == id or other['name'] == view['name']), None)
            if old is None:
                saved['views'].append(view)
            else:
                saved['views'][old] = view
    path.write_text(json.dumps(saved, ensure_ascii=False, indent=2), encoding='utf8')


def hour_of(job):
    """Moscow time of a photo, a cut-out takes it from its panorama; clockFast is by how many hours the clock of the camera ran fast"""
    whole = job['photos'][job['photo']['id'].split('-')[0]]
    fast = job['group'].get('clockFast', 0)
    if 'hour' not in whole:
        return {}
    return {'hour': round(whole['hour'] - fast, 2), **({'clockFast': fast} if fast else {})}


def residuals(values, problem):
    count = problem['count']
    known = values[count * 6:]
    heights = dict(zip(problem['heights'], known))
    first = len(problem['heights'])
    spots = {name: known[first + i * 3:first + i * 3 + 3] for i, name in enumerate(problem['spots'])}
    rings, moves = move_corners(values, problem)
    focal = values[-1]
    out = []
    for mark in problem['marks']:
        camera = values[mark['photo'] * 6:mark['photo'] * 6 + 6]
        out += [d / mark.get('sigma', 2) for d in distances({'mark': mark, 'camera': camera, 'heights': heights, 'spots': spots, 'rings': rings, 'lens': [focal, *problem['lens'][1:]]})]
    for i in range(count):
        x, y, z, _, pitch, roll = values[i * 6:i * 6 + 6]
        out += [(y - ground_height(problem['area'], x, z) - problem['camera'][0]) / problem['camera'][1], pitch / 0.15, roll / 0.06]
    out += [(heights[size['upper']] - heights[size['lower']] - size['metres']) / size['sigma'] for size in problem['sizes']]
    out += (moves / problem['stiff']).ravel().tolist()
    if problem['track']:
        away = values[:count * 6].reshape(-1, 6)[:, [0, 2]] - problem['recorded']
        out += ((away - away.mean(0)) / problem['track']['stray']).ravel().tolist() + (away.mean(0) / problem['track']['move']).tolist()
        # a drive also knows its headings
        out += ((values[:count * 6].reshape(-1, 6)[:, 3] - problem['headings']) / math.radians(1.5)).tolist()
    if problem['recordedSpread']:
        away = values[:count * 6].reshape(-1, 6)[:, [0, 2]] - problem['recorded']
        out += (away / problem['recordedSpread']).ravel().tolist()
        out += ((values[:count * 6].reshape(-1, 6)[:, 3] - problem['headings']) / math.radians(3)).tolist()
    out.append((focal - problem['lens'][0]) / 0.004)
    return np.array(out)


def first_guess(name, marks):
    """Unknown heights start at 10 m, unknown places along a wall at the reading beside the mark"""
    return next((m['heightGuess'] for m in marks if m.get('height') == name and 'heightGuess' in m), None) or next((m['guess'] for m in marks if m.get('at') == name and 'guess' in m), 0 if any(m.get('out') == name for m in marks) else 10)


def move_corners(values, problem):
    """Outlines with the solved moves of their corners"""
    count = len(problem['corners'])
    moves = np.array(values[-1 - count * 2:-1]).reshape(-1, 2)
    rings = {building: [list(p) for p in ring] for building, ring in problem['rings'].items()}
    for (building, corner), (x, z) in zip(problem['corners'], moves):
        rings[building][corner] = [rings[building][corner][0] + x, rings[building][corner][1] + z]
    return rings, moves


def distances(job):
    """Pixels between the marks and the projected spot or line"""
    mark, camera, lens = job['mark'], job['camera'], job['lens']
    pixels = np.array(mark['pixels'], float)
    if 'point' in mark:
        return (pixels - project(job['spots'][mark['point']], camera, lens)).ravel().tolist()
    ring = job['rings'][mark['building']]
    a, b = np.array(ring[mark['edge']]), np.array(ring[(mark['edge'] + 1) % len(ring)])
    along = (b - a) / np.linalg.norm(b - a)
    height, place, out = [job['heights'][value] if isinstance(value, str) else value for value in (mark.get('height'), mark.get('at'), mark.get('out', 0))]
    a = a + np.array((along[1], -along[0])) * out
    if height is not None and 'at' in mark:
        x, z = a + along * place
        return (pixels - project((x, height, z), camera, lens)).ravel().tolist()
    if height is None:
        x, z = a + along * place
        line = np.array([(x, camera[1] + rise, z) for rise in np.linspace(-3, 24, 12)])
    else:
        steps = np.linspace(0, np.linalg.norm(b - a), 30)
        line = np.column_stack((a[0] + along[0] * steps, np.full(len(steps), height), a[1] + along[1] * steps))
    line = line[(line - camera[:3]) @ axes(camera)[2] > 0.7]
    if len(line) < 2:
        return [500.0] * len(pixels)
    path = project(line, camera, lens)
    return [to_path(pixel, path) for pixel in pixels]


def to_path(pixel, path):
    """Signed distance to the nearest piece of a drawn line, ends extended"""
    a, b = path[:-1], path[1:]
    d = b - a
    length = np.maximum(np.linalg.norm(d, axis=1), 1e-9)
    t = ((pixel - a) * d).sum(1) / length ** 2
    low, high = np.zeros(len(t)), np.ones(len(t))
    low[0], high[-1] = -np.inf, np.inf
    near = a + d * np.clip(t, low, high)[:, None]
    i = np.linalg.norm(pixel - near, axis=1).argmin()
    offset = pixel - near[i]
    return float((d[i][0] * offset[1] - d[i][1] * offset[0]) / length[i]) if abs(np.dot(d[i], offset)) < 1e-3 * length[i] else float(np.linalg.norm(offset))


def axes(camera):
    """Right, up and forward, the same turns as comparison-views.json and three.js YXZ"""
    _, _, _, heading, pitch, roll = camera
    forward = np.array((math.sin(heading) * math.cos(pitch), math.sin(pitch), -math.cos(heading) * math.cos(pitch)))
    side = np.array((math.cos(heading), 0, math.sin(heading)))
    above = np.cross(side, forward)
    return math.cos(roll) * side + math.sin(roll) * above, math.cos(roll) * above - math.sin(roll) * side, forward


def project(points, camera, lens):
    """Pixels of one point or of an array of points"""
    right, up, forward = axes(camera)
    rays = np.asarray(points, float) - camera[:3]
    d = np.maximum(rays @ forward, 0.05)
    x, y = rays @ right / d, -(rays @ up) / d
    focal, k1, k2 = lens
    r2 = np.minimum(x * x + y * y, 4)
    bend = 1 + k1 * r2 + k2 * r2 * r2
    return np.stack((x, y), -1) * bend[..., None] * focal * photo_size + photo_size / 2


def ground_height(area, x, z):
    terrain = area['terrain']
    column = min(max((x + area['halfX']) / terrain['step'], 0), terrain['columns'] - 1.001)
    row = min(max((z + area['halfZ']) / terrain['step'], 0), terrain['rows'] - 1.001)
    c, r = int(column), int(row)
    u, v, n, h = column - c, row - r, terrain['columns'], terrain['heights']
    i = r * n + c
    return (h[i] * (1 - u) + h[i + 1] * u) * (1 - v) + (h[i + n] * (1 - u) + h[i + n + 1] * u) * v


def to_local(lon, lat):
    lon0, lat0 = 37.5026285, 55.8174655
    return (lon - lon0) * metres * math.cos(math.radians(lat0)), (lat0 - lat) * metres


def report(job):
    values, problem, ids = job['values'], job['problem'], job['ids']
    count = len(ids)
    spread = np.sqrt(np.diag(np.linalg.pinv(job['jacobian'].T @ job['jacobian'])))
    heights = dict(zip(problem['heights'], values[count * 6:]))
    first = count * 6 + len(problem['heights'])
    spots = {name: values[first + i * 3:first + i * 3 + 3] for i, name in enumerate(problem['spots'])}
    lens = [values[-1], *problem['lens'][1:]]
    rings, moves = move_corners(values, problem)
    cameras = {}
    for i, id in enumerate(ids):
        camera = values[i * 6:i * 6 + 6]
        errors = []
        for mark in problem['marks']:
            if mark['photo'] == i:
                d = np.array(distances({'mark': mark, 'camera': camera, 'heights': heights, 'spots': spots, 'rings': rings, 'lens': lens}))
                if 'point' in mark or ('at' in mark and 'height' in mark):
                    d = np.hypot(d[0::2], d[1::2])
                errors += np.abs(d).tolist()
                print(f"  {id} {mark['what']}: {' '.join(f'{v:.1f}' for v in d)}")
        x, y, z, heading, pitch, roll = camera
        rms = math.sqrt(np.mean(np.square(errors)))
        x0, z0 = to_local(job['photos'][id]['lon'], job['photos'][id]['lat'])
        print(f'{id}: x {x:.2f}±{spread[i*6]:.2f} y {y:.2f} z {z:.2f}±{spread[i*6+2]:.2f}, {y - ground_height(problem["area"], x, z):.2f} above ground, heading {math.degrees(heading):.2f} pitch {math.degrees(pitch):.2f} roll {math.degrees(roll):.2f}, rms {rms:.1f} px, worst {max(errors):.1f} px of {len(errors)}, moved {math.hypot(x-x0, z-z0):.1f} m')
        photo = job['photos'][id]
        cameras[id] = {'x': round(x, 3), 'y': round(y, 3), 'z': round(z, 3), 'height': round(y - ground_height(problem['area'], x, z), 3), 'heading': round(math.degrees(heading) % 360, 3), 'pitch': round(math.degrees(pitch), 3), 'roll': round(math.degrees(roll), 3), 'fov': round(math.degrees(2 * math.atan(0.5 / (lens[0] * photo['width'] / photo['height']))), 3), 'lens': [round(v, 5) for v in lens], 'errorRms': round(rms, 2), 'errorMax': round(max(errors), 2), 'marks': len(errors), 'spread': [round(float(spread[i * 6]), 2), round(float(spread[i * 6 + 2]), 2)]}
    print({k: round(float(v), 2) for k, v in heights.items()}, {k: [round(float(c), 2) for c in v] for k, v in spots.items()}, 'focal', round(lens[0], 4))
    corners = [{'building': building, 'corner': corner, 'move': [round(float(v), 2) for v in move]} for (building, corner), move in zip(problem['corners'], moves)]
    print(*corners, sep='\n')
    return {'cameras': cameras, 'corners': corners, 'heights': {k: round(float(v), 3) for k, v in heights.items()}, 'spots': {k: [round(float(c), 3) for c in v] for k, v in spots.items()}}


main()
