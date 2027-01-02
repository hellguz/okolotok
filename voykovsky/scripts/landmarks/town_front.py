"""Town house from its outline: dressed street fronts, plain yard walls and a hipped sheet metal roof; heights count from the pavement in the middle of the main front"""
import json
import math
import sys
from pathlib import Path
from kit import Front, Landmark, belt, crown

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from old_town_roof import corners, height_at, steep_roof

foot = -2.5


class Wall(Front):
    """Front whose places are metres from its left end"""
    def u(self, place):
        return place


class TownFront:
    def __init__(self, ident, name, house, base, top, colours, near=.35):
        """house: record of front-rings.json; top: height of the walls; colours: wall, trim, base, roof, frame and more by name; near: how far corners may lie from a dressed front that stands for them"""
        points = house['points']
        self.origin = [round(sum(p[i] for p in points) / len(points), 2) for i in (0, 1)]
        self.points = [(p[0] - self.origin[0], p[1] - self.origin[1]) for p in points]
        self.house, self.top, self.near, self.used = house, top, near, []
        self.mark = Landmark(f'front-{ident}', name, self.origin, base, [1, 0], [ident])
        skins = dict(roof='roofMetal', pipe='metal', iron='metal', dark='limePlaster')
        plain = dict(pipe='#8f938f', iron='#23262a', dark='#26231f', door='#4a3226', frame='#efece4', base='#8b8780', roof='#6f7672', yard=colours.get('wall'))
        for key, colour in {**plain, **colours}.items():
            skin, tint = colour if isinstance(colour, tuple) else (skins.get(key, 'frame' if key in ('frame', 'door') or key.startswith('frame') else 'smoothStone'), colour)
            self.mark.finish(key, skin, tint)
        self.mark.data['patterns'] = dict(
            bars=[dict(path=[[.5, 0], [.5, 1]], radius=.01), dict(path=[[0, 1], [1, 1]], radius=.022), dict(path=[[0, .08], [1, .08]], radius=.014)],
            curls=[dict(path=[[0, 0], [0, 1]], radius=.012), dict(path=[[0, 1], [1, 1]], radius=.024), dict(path=[[0, .1], [1, .1]], radius=.014), dict(path=[[.1, .15], [.5, .35], [.85, .6], [.5, .88], [.15, .6], [.5, .35], [.9, .15]], radius=.011)])
        windows(self.mark)

    def wall(self, left, right):
        """Dressed front between two corners of the place, seen from outside"""
        a, b = ([p[0] - self.origin[0], p[1] - self.origin[1]] for p in (left, right))
        self.used.append((a, b))
        return self.add_wall(a, b)

    def add_wall(self, a, b):
        front = Wall(list(a), list(b))
        front.signs = self.mark.signs
        self.mark.data['fronts'].append(front.data)
        return front

    def close(self, yard=None, slope=.42, eaves=.35, cap=99, skip_roof=False, ring=None):
        """Walls nobody dressed, the roof and the body that throws the shadow; yard: dict(rows, pitch, w, h, style) or None"""
        n = len(self.points)
        for i, right in enumerate(self.points):
            left = self.points[(i + 1) % n]
            long = math.dist(left, right)
            if long < .05 or self.covers(left, right): continue
            f = self.add_wall(left, right)
            rows = yard['rows'] if yard and self.house['open'][i] and long > 2.2 else []
            count = int(long / yard['pitch']) if rows else 0
            at = [long * (k + .5) / count for k in range(count)]
            items = [[m, yard.get('w', 1.1), y, y + yard.get('h', 1.9), yard.get('style', 'two'), 0] for y in rows for m in at]
            f.holes(items, 'yard', foot, self.top, 0, long, .16, 'frame')
            for item in items: f.sill(item, 'roof', .05, .07, .04)
            if self.house['open'][i]: f.ledge(0, long, crown(self.top - .35, .35, .25), 'trim', wrap=.25)
        if not skip_roof: self.roof(ring or self.points, slope, eaves, cap)

    def covers(self, left, right):
        return any(all(beside(p, a, b) < self.near for p in (left, right)) for a, b in self.used)

    def roof(self, ring, slope, eaves, cap):
        points = list(ring)
        if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1])) < 0: points.reverse()
        points = [p for i, p in enumerate(points) if math.dist(p, points[i - 1]) > .05]
        made = steep_roof(points, ['eaves'] * len(points), [dict(to=99, slope=slope)], cap, eaves)
        f, pieces = self.add_wall([0, 0], [1, 0]), []
        for face in made['faces']:
            inward = face['inward']
            flow = (-inward[1], inward[0]) if inward != (0, 0) else (1, 0)
            tri = corners(face['polygon'])
            for k in range(0, len(tri), 3):
                spots = [[x, self.top + height_at(face, (x, z)), z] for x, z in tri[k:k + 3]]
                pieces.append([[x, z, y] for x, y, z in spots])
                f.add('plane', points=along_eaves(spots, flow), finish='roof')
        for line in made['lines']:
            if line['kind'] in ('ridge', 'hip'):
                f.add('bar', path=[[p[0], self.top + p[1] + .02, p[2]] for p in (line['a'], line['b'])], radius=.06, sides=6, finish='roof')
            if line['kind'] == 'eaves':
                f.add('bar', path=[[p[0], self.top + p[1] - .02, p[2]] for p in (line['a'], line['b'])], radius=.07, sides=6, finish='roof')
        self.mark.mass([list(p) for p in self.points], foot, self.top, pieces)

    def body(self, ring, top):
        """Part that stands higher than the rest, only for the shadow"""
        self.mark.mass([list(p) for p in ring], foot, top)


def read_house(ident):
    path = Path(__file__).resolve().parents[3] / 'marhi/data/reference/front-rings.json'
    return json.load(open(path, encoding='utf8'))['houses'][str(ident)]


def along_eaves(spots, flow):
    """Three corners of a roof face with a tiny first edge along the eaves, which gives the direction of the seams"""
    (ax, ay, az), (bx, by, bz), (cx, cy, cz) = spots
    if (bz - az) * (cx - ax) - (bx - ax) * (cz - az) < 0: spots = [spots[0], spots[2], spots[1]]
    k = max(range(3), key=lambda k: across(spots[k], spots[k - 1], flow))
    spots = spots[k:] + spots[:k]
    a, c = spots[0], spots[2]
    turned = flow[1] * (c[0] - a[0]) - flow[0] * (c[2] - a[2])
    sign = 1 if turned > 0 else -1
    return [a, [a[0] + flow[0] * sign * .004, a[1], a[2] + flow[1] * sign * .004], *spots[1:]]


def across(a, c, flow):
    return abs((c[0] - a[0]) * -flow[1] + (c[2] - a[2]) * flow[0]) / max(math.hypot(c[0] - a[0], c[2] - a[2]), .01)


def beside(p, a, b):
    """Distance from a place to the line from a to b"""
    dx, dz = b[0] - a[0], b[1] - a[1]
    share = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz)))
    return math.dist(p, (a[0] + dx * share, a[1] + dz * share))


def windows(t):
    """Window styles that Moscow town houses share"""
    glass, panel = 'glass', 'panel'
    for end, finish in (('', 'frame'), ('Dark', 'frameDark')):
        if finish not in t.data['finishes']: t.finish(finish, 'frame', '#3f2c22')
        t.window('two' + end, finish, [[.68, 2, 1, 1, glass], [.32, 2, 1, 1, glass]], 'home', frame=.07, leaf=.05, transom=.08)
        t.window('tee' + end, finish, [[.7, 2, 1, 1, glass], [.3, 1, 1, 1, glass]], 'home', frame=.07, leaf=.05, transom=.08)
        t.window('one' + end, finish, [[1, 1, 1, 1, glass]], 'office', frame=.07, leaf=.05)
        t.window('pair' + end, finish, [[1, 2, 1, 1, glass]], 'home', frame=.07, leaf=.05)
        t.window('triple' + end, finish, [[.7, 3, 1, 1, glass], [.3, 3, 1, 1, glass]], 'office', frame=.07, leaf=.05, transom=.08)
        t.window('arched' + end, finish, [[.45, 2, 1, 1, glass], [.55, 2, 1, 1, glass]], 'home', frame=.07, leaf=.05, transom=.08, fan=dict(rays=2, rings=[]))
        t.window('shop' + end, finish, [[.76, 1, 1, 1, glass], [.24, 1, 1, 1, glass]], 'shop', frame=.09, leaf=.05, transom=.08)
        t.window('shops' + end, finish, [[.76, 2, 1, 1, glass], [.24, 2, 1, 1, glass]], 'shop', frame=.09, leaf=.05, transom=.08)
        t.window('hall' + end, finish, [[.3, 2, 1, 1, glass], [.35, 1, 1, 1, glass], [.35, 1, 1, 1, glass]], 'office', frame=.09, leaf=.05, transom=.08)
    t.window('door', 'door', [[.72, 2, 1, 3, panel], [.28, 2, 1, 1, glass]], 'stairs', frame=.1, leaf=.07, transom=.1)
    t.window('glassDoor', 'door', [[.75, 2, 1, 1, glass], [.25, 1, 1, 1, glass]], 'stairs', frame=.1, leaf=.09, transom=.1)
    t.window('gate', 'door', [[1, 2, 2, 3, panel]], 'empty', frame=.12, leaf=.1)


def row(at, y0, y1, w, style='two', rise=0, dress='flat', width=.17, **more):
    return dict(at=at, y0=y0, y1=y1, w=w, style=style, rise=rise, dress=dress, width=width, **more)


def dress(f, bands, rows, trim='trim', d=0, reveal=.2):
    """Wall in bands [y0, y1, finish, joints, a, b] with rows of windows; a row lies in the band that holds its middle"""
    for y0, y1, finish, joints, a, b in bands:
        items = []
        for r in rows:
            if y0 <= (r['y0'] + r['y1']) / 2 < y1: items += [[m, r['w'], max(r['y0'], y0), min(r['y1'], y1), r['style'], r['rise']] for m in r['at'] if a < m < b]
        cuts = None
        if joints:
            count = max(round((y1 - max(y0, 0)) / joints), 1)
            cuts = [max(y0, 0) + (y1 - max(y0, 0)) * k / count for k in range(count)]
        f.holes(items, finish, y0, y1, a, b, reveal, finish, joints=cuts, d=d)
    for r in rows:
        for m in r['at']: dress_opening(f, r, m, trim, d)


def dress_opening(f, r, m, trim, d):
    kind, w, y0, y1, width, rise = r['dress'], r['w'], r['y0'], r['y1'], r['width'], r['rise']
    item = [m, w, y0, y1, None, rise]
    if not kind: return
    trim = r.get('trim', trim)
    if kind != 'sill': f.surround(item, width, r.get('out', .06), trim, d, foot=False)
    if r.get('sill', True): f.sill(item, trim, width + .03, .13, .12, d)
    half, top = w / 2 + width + .1, y1 + width + r.get('lift', .12)
    if kind == 'ledge': f.ledge(m - half, m + half, crown(top, .26, .24, d), trim, wrap=.24, d=d)
    if kind == 'gable':
        tall = r.get('tall', half * .42)
        f.ledge(m - half, m + half, belt(top, .13, .2, d), trim, wrap=.2, d=d)
        f.add('prism', outline=[[m - half - .15, top + .14], [m + half + .15, top + .14], [m, top + .14 + tall]], d=[d, d + .1], finish=trim)
        for s in (-1, 1):
            f.add('prism', outline=[[m + s * (half + .2), top + .13], [m + s * (half + .2), top + .25], [m, top + .28 + tall], [m, top + .16 + tall]][::s], d=[d, d + .24], finish=trim)
    if kind == 'round':
        f.ledge(m - half, m + half, belt(top, .13, .2, d), trim, wrap=.2, d=d)
        f.add('prism', outline=bow(m, half, .02, top + .12), d=[d, d + .1], finish=trim)
        f.add('prism', outline=[*bow(m, half, .14, top + .12), *bow(m, half, 0, top + .12)[::-1]], d=[d, d + .24], finish=trim)
    if kind == 'key' or r.get('key'):
        f.add('prism', outline=[[m - .12, y1 - .04], [m + .12, y1 - .04], [m + .17, y1 + width + .16], [m - .17, y1 + width + .16]], d=[d, d + .14], finish=trim)
    if r.get('apron'): f.box(m - w / 2 - width, m + w / 2 + width, y0 - r['apron'], y0 - .14, d, d + .05, trim)


def bow(m, half, grow, low):
    return [[m + math.cos(k / 10 * math.pi) * (half + grow), low + math.sin(k / 10 * math.pi) * (half * .5 + grow)] for k in range(11)]


def cornice(f, a, b, y, tall, out, finish='trim', pitch=0, d=0, wrap=True, deep=.6):
    """Main cornice; pitch sets brackets under it"""
    f.ledge(a, b, crown(y, tall, out, d), finish, wrap=out if wrap else 0, d=d)
    if not pitch: return
    count = max(round((b - a) / pitch), 1)
    for k in range(count):
        m = a + (b - a) * (k + .5) / count
        f.box(m - .09, m + .09, y - .12, y + tall * .42, d, d + out * deep, finish)


def column(f, u, y0, y1, radius, d, finish, cap=None, sides=18):
    tall = y1 - y0
    f.add('turned', at=[u, y0, d], shape=[[radius * 1.35, 0], [radius * 1.35, .18], [radius * 1.12, .26], [radius * 1.18, .4], [radius, .5], [radius, tall * .35], [radius * .86, tall - radius * 2.2]], sides=sides, finish=finish)
    f.add('turned', at=[u, y1 - radius * 2.2, d], shape=[[radius * .86, 0], [radius * 1.0, radius * .5], [radius * .95, radius * .8], [radius * 1.3, radius * 1.7], [radius * 1.2, radius * 1.9]], sides=sides, finish=cap or finish)
    f.box(u - radius * 1.35, u + radius * 1.35, y1 - radius * .32, y1, d - radius * 1.35, d + radius * 1.35, cap or finish)


def balcony(f, m, width, y, deep, d=0, finish='trim', iron='iron', tall=1.0, pattern='curls', brackets=True):
    a, b = m - width / 2, m + width / 2
    f.box(a, b, y - .18, y, d, d + deep, finish)
    per = max(round(width / .32), 1)
    f.add('railing', **{'from': [a + .04, y, d + deep - .05], 'to': [b - .04, y, d + deep - .05]}, height=tall, count=per, pattern=pattern, finish=iron)
    for u in (a + .04, b - .04): f.add('railing', **{'from': [u, y, d], 'to': [u, y, d + deep - .05]}, height=tall, count=max(round(deep / .32), 1), pattern=pattern, finish=iron)
    if brackets:
        for u in (a + .25, b - .25):
            f.add('box', min=[u - .08, y - .5, d], max=[u + .08, y - .18, d + deep * .55], finish=finish)


def lantern(f, u, y, d=0, out=.75):
    """Old lantern on a curled wall arm"""
    f.add('bar', path=[[u, y - .5, d], [u, y - .62, d + out * .4], [u, y - .5, d + out * .8], [u, y - .15, d + out]], radius=.03, sides=6, finish='iron')
    f.add('bar', path=[[u, y - .1, d], [u, y - .3, d + out * .35], [u, y - .5, d + out * .2]], radius=.02, sides=5, finish='iron')
    f.add('box', min=[u - .07, y - .7, d], max=[u + .07, y, d + .04], finish='iron')
    f.add('lamp', at=[u, y + .12, d + out], size=[.24, .4, .24], height=y, colour='#ffe9c4')
    f.add('turned', at=[u, y - .12, d + out], shape=[[.05, 0], [.12, .05], [.12, .07]], sides=8, finish='iron')
    f.add('turned', at=[u, y + .33, d + out], shape=[[.21, 0], [.2, .05], [.09, .2], [.03, .24], [.03, .34]], sides=8, finish='iron')
    for s, e in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        f.add('bar', path=[[u + s * .08, y - .06, d + out + e * .08], [u + s * .13, y + .34, d + out + e * .13]], radius=.012, sides=4, finish='iron')


def step_out(f, a, b, y0, y1, d, finish):
    """Both cheeks of a part that stands d in front of the wall"""
    for u in (a, b - .02): f.box(u, u + .02, y0, y1, 0, d - .002, finish)


def pavilion(f, m, half, back, front, y0, y1, lean, finish, iron):
    """Steep roof with a flat top and an iron crest; half: half its width, back and front: depth, lean: how far its sides go in per side"""
    deep = front - back
    low = [(m - half, front), (m + half, front), (m + half, back), (m - half, back)]
    inner = [(m - half * (1 - lean), front - deep / 2 * lean), (m + half * (1 - lean), front - deep / 2 * lean), (m + half * (1 - lean), back + deep / 2 * lean), (m - half * (1 - lean), back + deep / 2 * lean)]
    for k in range(4):
        a, b, c, e = low[k], low[(k + 1) % 4], inner[(k + 1) % 4], inner[k]
        f.add('plane', points=[[a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [e[0], y1, e[1]]], finish=finish)
        f.add('railing', **{'from': [e[0], y1 + .2, e[1]], 'to': [c[0], y1 + .2, c[1]]}, height=.9, count=max(round(math.dist(e, c) / .3), 1), pattern='curls', finish=iron)
        f.add('bar', path=[[e[0], y1 + .2, e[1]], [e[0], y1 + 1.9, e[1]]], radius=.035, sides=5, finish=iron)
        f.add('ball', at=[e[0], y1 + 1.5, e[1]], size=[.12, .18, .12], finish=iron)
    f.box(inner[0][0] - .12, inner[1][0] + .12, y1, y1 + .2, inner[2][1] - .12, inner[0][1] + .12, finish)
