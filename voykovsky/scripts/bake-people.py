"""Make the files of the people that the app draws from the GLBs of people-bodies: public/people/{bodies.bin,colour.avif,relief.avif}. Run again whenever a GLB changes: python scripts/bake-people.py <folder with the GLBs> [folder for the result]. With --warm at the end it makes the people for warm weather instead: warm-{bodies.bin,colour.avif,relief.avif}

Every person has a quarter of both pictures, those for warm weather a sixth of smaller ones.
colour: albedo; alpha is 0 where hair is cut out, else 0.5 to 1 for how much the colour of the person counts. Clothes that take a colour are stored relative to their usual colour, which is a grey of `grey`.
relief: normal x and y, roughness."""
import io, json, os, struct, sys
import numpy as np
from PIL import Image

is_warm = '--warm' in sys.argv
if is_warm: sys.argv.remove('--warm')
names = ['summer-man', 'summer-woman', 'summer-child', 'jacket-man', 'jacket-woman', 'jacket-child'] if is_warm else ['man', 'child', 'old-woman']
prefix = 'warm-' if is_warm else ''
cell = 1024 if is_warm else 1536
# how many cells the pictures have across and down
columns, rows = (3, 2) if is_warm else (2, 2)
grey = .25
influences = (4, 2, 2, 1)
# which colour of a person a part takes: 0 its own, 1 coat, 2 trousers, 3 skin, 4 hat and what is knitted with it, 5 hair
wanted = {'head': 3, 'hat': 4, 'pompom': 4, 'scarf': 4, 'hair': 5, 'collar': 1, 'hood': 1, 'coat': 1, 'suit': 1, 'trousers': 2, 'skin': 3, 'shirt': 1, 'jacket': 1, 'top': 4, 'jeans': 2, 'skirt': 2}
# cloth of one colour in the pictures: only its light and dark stay
plain = ('shirt', 'jacket', 'top', 'jeans', 'skirt')
# parts that only take the colour if they have that of the leading part
led = {'pompom': 'hat', 'scarf': 'hat', 'collar': 'coat', 'hood': 'coat'}


def main():
    source = sys.argv[1]; target = sys.argv[2] if len(sys.argv) > 2 else 'public/people'; os.makedirs(target, exist_ok=True)
    colour = Image.new('RGBA', (cell * columns, cell * rows), (90, 90, 90, 128)); relief = Image.new('RGB', (cell * columns, cell * rows), (128, 128, 220)); bodies, data = [], bytearray()
    for number, name in enumerate(names):
        place = (number % columns, number // columns); glb = Glb(f'{source}/{name}.glb'); parts = read_parts(source, name); maps = paint(glb, parts)
        for sheet, picture in zip((colour, relief), maps): sheet.paste(picture, (place[0] * cell, place[1] * cell))
        bodies.append(pack(glb, parts, place, data)); print(name, 'height', round(bodies[-1]['height'], 3), 'foot', bodies[-1]['foot'], 'triangles', [level['triangles'] for level in bodies[-1]['levels']])
    header = json.dumps(dict(bodies=bodies), separators=(',', ':')).encode(); header += b' ' * (-len(header) % 4)
    with open(f'{target}/{prefix}bodies.bin', 'wb') as f: f.write(struct.pack('<I', len(header)) + header + data)
    colour.save(f'{target}/{prefix}colour.avif', 'AVIF', quality=74, subsampling='4:4:4', speed=5, max_threads=4); relief.save(f'{target}/{prefix}relief.avif', 'AVIF', quality=82, subsampling='4:4:4', speed=5, max_threads=4)
    for file in ('bodies.bin', 'colour.avif', 'relief.avif'): print(prefix + file, round(os.path.getsize(f'{target}/{prefix}{file}') / 1e6, 2), 'MB')


class Glb:
    def __init__(self, path):
        raw = open(path, 'rb').read(); length = struct.unpack_from('<I', raw, 12)[0]; self.json = json.loads(raw[20:20 + length]); self.data = raw[28 + length:]; self.nodes = {n['name']: n for n in self.json['nodes']}

    def view(self, number): v = self.json['bufferViews'][number]; start = v.get('byteOffset', 0); return self.data[start:start + v['byteLength']]

    def read(self, number):
        a = self.json['accessors'][number]; kind = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]; width = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        return np.frombuffer(self.view(a['bufferView']), kind, a['count'] * width, a.get('byteOffset', 0)).reshape(-1, width)

    def picture(self, slot):
        m = self.json['materials'][0]; number = {'colour': lambda: m['pbrMetallicRoughness']['baseColorTexture'], 'normal': lambda: m['normalTexture'], 'orm': lambda: m['pbrMetallicRoughness']['metallicRoughnessTexture']}[slot]()['index']
        return Image.open(io.BytesIO(self.view(self.json['images'][self.json['textures'][number]['source']]['bufferView'])))

    def level(self, number):
        p = self.json['meshes'][self.nodes[f'L{number}']['mesh']]['primitives'][0]; a = p['attributes']
        return dict(points=self.read(a['POSITION']), normals=self.read(a['NORMAL']), uv=self.read(a['TEXCOORD_0']), bones=self.read(a['JOINTS_0']), weights=self.read(a['WEIGHTS_0']), triangles=self.read(p['indices']).reshape(-1, 3))

    def joints(self):
        places = np.zeros((28, 3)); parents = {c: i for i, n in enumerate(self.json['nodes']) for c in n.get('children', [])}; order = self.json['skins'][0]['joints']
        for i, node in enumerate(order):
            at = node
            while at is not None: places[i] += self.json['nodes'][at].get('translation', [0, 0, 0]); at = parents.get(at)
        return places


def read_parts(source, name):
    """Number of the part for every texel, as glTF counts rows, and its names; the GLB itself does not say it"""
    path = f'{source}/{name}-maps.npz'
    if not os.path.exists(path): print(name, 'has no map of its parts: nobody gets other colours'); return None
    return np.load(path)['part'][::-1], {v: k for k, v in json.loads(str(np.load(f'{source}/{name}-low.npz')['parts'])).items()}


def to_light(c): return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def to_srgb(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


def paint(glb, parts):
    base = np.asarray(glb.picture('colour').convert('RGBA'), np.float32) / 255; normal = np.asarray(glb.picture('normal').convert('RGB'), np.float32) / 255; orm = np.asarray(glb.picture('orm').convert('RGB').resize(base.shape[1::-1], Image.BILINEAR), np.float32) / 255
    light = to_light(base[..., :3]) * (.75 + .25 * orm[..., :1]); share = np.zeros(light.shape[:2], np.float32)
    if parts: recolour(light, share, *parts)
    alpha = np.where(base[..., 3] < .5, 0, .5 + .5 * share); picture = lambda m: Image.fromarray((np.clip(m, 0, 1) * 255 + .5).astype(np.uint8)).resize((cell, cell), Image.LANCZOS)
    colour = picture(to_srgb(light)); colour.putalpha(picture(alpha)); return colour, picture(np.dstack([normal[..., :2], orm[..., 1]]))


def recolour(light, share, part, names):
    """Clothes become relative to their usual colour, without stripes, zips and bands of another one"""
    from scipy.ndimage import distance_transform_edt, gaussian_filter
    fill = distance_transform_edt(part == 0, return_distances=False, return_indices=True); near = part[fill[0], fill[1]]; usual = {}
    for number, kind in sorted(names.items(), key=lambda n: n[1] in led):
        on = near == number
        if kind not in wanted or not (part == number).any(): continue
        if kind in ('head', 'skin'): share[on] = 1; continue
        if kind in plain or is_warm and kind == 'hair':
            value = light.mean(2); share[on] = 1; light[on] = (value[on] / np.median(value[part == number]) * grey)[:, None]; continue
        found = light[part == number]; strength = 1 - found.min(1) / np.maximum(found.max(1), 1e-4); own = np.median(found[strength >= np.quantile(strength, .6)], 0); leader = led.get(kind)
        if leader:
            first = usual.get(leader, usual.get('suit') if leader == 'coat' else None)
            if first is None: continue
            apart = np.log(own / first)
            if np.abs(apart).max() > .5 or np.abs(apart - apart.mean()).max() > .15: continue
            own = first
        usual[kind] = own; ratio = np.log(np.maximum(light[on], .002) / np.maximum(own, .002)); off = np.abs(ratio - ratio.mean(1, keepdims=True)).max(1); t = np.clip((off - .4) / .35, 0, 1); full = np.zeros_like(share); full[on] = 1 - t * t * (3 - 2 * t)
        # single flecks belong to the cloth
        soft = gaussian_filter(full, 1.6) / np.maximum(gaussian_filter(on.astype(np.float32), 1.6), 1e-3); m = np.clip((soft[on] - .3) / .4, 0, 1); share[on] = m; light[on] = light[on] * (1 - m[:, None]) + light[on] / own * grey * m[:, None]
        print('  ', kind, 'usual', (to_srgb(own) * 255).astype(int), 'takes colour', round(float(m.mean()), 2))


def pack(glb, parts, place, data):
    joints = glb.joints(); levels = [glb.level(i) for i in range(4)]; high = levels[0]['points']; low = high[(high[:, 1] < .03) & (high[:, 0] > 0)]; foot, toe = joints[18], joints[19]
    body = dict(height=float(high[:, 1].max()), joints=[round(float(v), 5) for v in joints.ravel()], foot=dict(height=round(float(foot[1]), 4), heel=round(float(foot[2] - low[:, 2].min()), 4), ball=round(float(toe[2] - foot[2]), 4), tip=round(float(low[:, 2].max() - foot[2]), 4)), levels=[])

    def add(array): data.extend(b'\0' * (-len(data) % 4)); start = len(data); data.extend(array.tobytes()); return start
    for number, m in enumerate(levels):
        kinds = find_kinds(m, parts); m['points'] = tuck(m, parts, joints); start, size = m['points'].min(0), np.ptp(m['points'], axis=0).max(); points = np.zeros((len(kinds), 4), '<u2'); points[:, :3] = np.round((m['points'] - start) / size * 65535); points[:, 3] = kinds
        order = np.argsort(-m['weights'], 1); weights, bones = np.take_along_axis(m['weights'], order, 1).copy(), np.take_along_axis(m['bones'], order, 1); weights[:, influences[number]:] = 0; weights /= weights.sum(1, keepdims=True); whole = np.round(weights * 255).astype(int); whole[:, 0] += 255 - whole.sum(1)
        uv = np.clip((m['uv'] + place) / (columns, rows), 0, 1); normals = np.zeros((len(kinds), 4), 'i1'); normals[:, :3] = np.round(m['normals'] * 127)
        body['levels'].append(dict(corners=len(kinds), triangles=len(m['triangles']), start=[float(v) for v in start], size=float(size), points=add(points), normals=add(normals), uv=add(np.round(uv * 65535).astype('<u2')), bones=add(np.where(whole > 0, bones, 0).astype('u1')), weights=add(whole.astype('u1')), indices=add(m['triangles'].astype('<u2'))))
    return body


def find_parts(m, part):
    """Number of the part of each triangle, told by its middle"""
    at = np.clip((m['uv'][m['triangles']].mean(1) * part.shape[0]).astype(int), 0, part.shape[0] - 1); return part[at[:, 1], at[:, 0]]


def tuck(m, parts, joints):
    """Trousers under a coat become thinner, so that a leg in a long step does not come through the cloth"""
    points = m['points'].copy()
    if not parts: return points
    found = find_parts(m, parts[0]); of = lambda kind: np.unique(m['triangles'][np.isin(found, [i for i, name in parts[1].items() if name == kind])]); coat, legs = (np.concatenate([of(kind) for kind in kinds]) for kinds in (('coat', 'jacket', 'shirt'), ('trousers', 'jeans')))
    if not len(coat) or not len(legs): return points
    high = points[legs, 1]; hem = np.quantile(points[coat, 1], .02); share = np.clip((high - hem - .01) / .07, 0, 1) * .32; side = np.sign(points[legs, 0]); knee, hip = joints[17], joints[16]
    along = np.clip((high - knee[1]) / (hip[1] - knee[1]), 0, 1); middle = np.stack([side * (knee[0] + (hip[0] - knee[0]) * along), knee[2] + (hip[2] - knee[2]) * along], 1)
    points[legs[:, None], [0, 2]] += (middle - points[legs[:, None], [0, 2]]) * share[:, None]; return points


def find_kinds(m, parts):
    """Which colour each corner takes, told by the middle of its triangles, because corners lie on the borders of the map"""
    kinds = np.zeros(len(m['points']), int)
    if not parts: return kinds
    part, names = parts; found = find_parts(m, part); table = np.array([wanted.get(names.get(i), 0) for i in range(256)]); on = found > 0
    for corner in range(3): kinds[m['triangles'][on, corner]] = table[found[on]]
    return kinds


if __name__ == '__main__': main()
