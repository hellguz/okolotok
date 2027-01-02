"""Helpers for writing a landmark; places along a front are given in the plan axes of the building ([right, out] in metres from the middle of the main front), heights from its level 0"""
import math


def rounded(value):
    if isinstance(value, float):
        short = round(value, 3)
        return int(short) if short == int(short) else short
    if isinstance(value, (list, tuple)):
        return [rounded(item) for item in value]
    if isinstance(value, dict):
        return {key: rounded(item) for key, item in value.items() if item is not None}
    return value


class Landmark:
    def __init__(self, ident, name, origin, base, right, buildings):
        out = [-right[1], right[0]]
        self.data = dict(id=ident, name=name, origin=origin, base=base, right=right, out=out, finishes={}, windows={}, patterns={}, fronts=[])
        self.buildings, self.masses, self.solids, self.rises, self.signs = buildings, [], [], [], []

    def finish(self, name, skin, colour):
        self.data['finishes'][name] = dict(skin=skin, colour=colour)

    def window(self, name, finish, fields, room='empty', frame=0.07, leaf=0.05, bar=0.03, transom=0.1, fan=None, display=None):
        fields = [dict(zip(('share', 'leaves', 'cols', 'rows', 'kind', 'finish'), field)) for field in fields]
        self.data['windows'][name] = dict(finish=finish, frame=frame, leaf=leaf, bar=bar, transom=transom, fields=fields, fan=fan, room=room, **({'display': display} if display else {}))

    def front(self, a, b):
        front = Front(a, b)
        front.signs = self.signs
        self.data['fronts'].append(front.data)
        return front

    def mass(self, ring, bottom, top, roof=()):
        """Closed body that throws the shadow and stops walkers; roof holds flat pieces [right, out, height] from outside"""
        self.masses.append(dict(ring=ring, bottom=bottom, top=top, roof=[list(piece) for piece in roof]))

    def boards(self):
        """Signs of all fronts as boards of sign-posters.json, in metres of the place"""
        (x, z), right, out = self.data['origin'], self.data['right'], self.data['out']
        world = lambda r, o: [right[i] * r + out[i] * o for i in (0, 1)]
        found = []
        for i, (front, u, y, d, rest) in enumerate(self.signs):
            along = [(front.b[k] - front.a[k]) / front.width for k in (0, 1)]
            (dx, dz), (px, pz) = world(*along), world(front.a[0] + along[0] * u, front.a[1] + along[1] * u)
            found.append({'id': f"{self.data['id']}-{i}", 'at': [round(x + px, 3), round(z + pz, 3), round(math.atan2(-dz, dx), 4)], 'fixed': True, 'level': round(self.data['base'], 3), 'spot': [0, round(y, 3), round(d, 3)], **rest})
        return found

    def result(self):
        return rounded(dict(self.data, buildings=self.buildings, masses=self.masses, solids=self.solids, rises=self.rises))


class Front:
    """Runs from a to b, left to right seen from outside"""
    def __init__(self, a, b):
        self.data, self.a, self.b = dict(line=[a, b], pieces=[]), a, b
        self.axis = 0 if abs(b[0] - a[0]) > abs(b[1] - a[1]) else 1
        self.width = math.hypot(b[0] - a[0], b[1] - a[1])
        self.sign = 1 if b[self.axis] > a[self.axis] else -1

    def u(self, place):
        return (place - self.a[self.axis]) * self.sign

    def span(self, a, b):
        return sorted((self.u(a), self.u(b)))

    def add_sign(self, middle, y, size, d, art, glow=0, turn=0):
        """Flat picture of sign_art.py in exact letters; middle and y are its centre"""
        self.signs.append((self, self.u(middle), y, d, dict(size=list(size), glow=glow, art=art, **({'turn': turn} if turn else {}))))

    def add(self, kind, **piece):
        self.data['pieces'].append(dict(kind=kind, **piece))

    def rect(self, a, b, y0, y1):
        return [*self.span(a, b), y0, y1]

    def corners(self, a, b, y0, y1):
        u0, u1 = self.span(a, b)
        return [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]

    def box(self, a, b, y0, y1, d0, d1, finish):
        u0, u1 = self.span(a, b)
        self.add('box', min=[u0, y0, d0], max=[u1, y1, d1], finish=finish)

    def ledge(self, a, b, shape, finish, wrap=0, d=0):
        """Moulding along the wall that turns round both ends by wrap"""
        u0, u1 = self.span(a, b)
        path = [[u0, d - wrap], [u0, d], [u1, d], [u1, d - wrap]] if wrap else [[u0, d], [u1, d]]
        self.add('cornice', path=path, shape=shape, finish=finish)

    def holes(self, items, wall, y0, y1, a, b, reveal, finish, joints=None, d=0, glass=0.12):
        """Wall with windows; items hold [middle, width, sill, head, style, rise]"""
        if joints is None:
            holes = [arch([*self.span(m - w / 2, m + w / 2), s, h], rise) for m, w, s, h, _, rise in items]
            self.add('wall', outline=self.corners(a, b, y0, y1), holes=holes, reveal=reveal, d=d, finish=wall)
        else:
            holes = [self.rect(m - w / 2, m + w / 2, s, h) for m, w, s, h, _, _ in items]
            self.add('rustic', rect=self.rect(a, b, y0, y1), holes=holes, joints=joints, groove=0.035, gap=0.05, reveal=reveal, d=d, finish=wall)
        self.glaze(items, d - reveal)

    def glaze(self, items, d):
        for m, w, s, h, style, rise in items:
            if style:
                self.add('window', rect=self.rect(m - w / 2, m + w / 2, s, h), d=d, style=style, rise=rise or None)

    def surround(self, item, width, out, finish, d=0, foot=True):
        m, w, s, h, _, rise = item
        u0, u1 = self.span(m - w / 2, m + w / 2)
        line = arch([u0, u1, s, h], rise)
        path = [line[0], *reversed(line[1:])]
        shape = [[0, d - 0.02], [0, d + out * 0.6], [width * 0.6, d + out * 0.6], [width * 0.7, d + out], [width, d + out], [width, d]]
        self.add('trim', path=path, shape=shape, isClosed=foot or None, finish=finish)

    def sill(self, item, finish, over=0.12, out=0.12, tall=0.1, d=0):
        m, w, s = item[:3]
        self.box(m - w / 2 - over, m + w / 2 + over, s - tall, s, d - 0.1, d + out, finish)

    def meander(self, a, b, y0, y1, finish, d=0, out=0.035, wide=0.045):
        u0, u1 = self.span(a, b)
        tall = y1 - y0
        count = max(round((u1 - u0) / (tall * 1.15)), 1)
        cell = (u1 - u0) / count
        unit = [(0, 0), (0, 1), (0.7, 1), (0.7, 0.36), (0.36, 0.36), (0.36, 0)]
        path = [[u0 + (i + x) * cell, y0 + y * tall] for i in range(count) for x, y in unit] + [[u1, y0]]
        half = wide / 2
        shape = [[-half, d], [-half, d + out], [half, d + out], [half, d]]
        # more than eight points would be shaded as an arc, so the line is laid in pieces
        for i in range(0, len(path) - 1, 6):
            self.add('trim', path=path[i:i + 7], shape=shape, finish=finish)

    def pilaster(self, m, width, y0, y1, out, finish, d=0):
        self.box(m - width / 2, m + width / 2, y0, y1, d - 0.05, d + out, finish)

    def pipe(self, place, y0, y1, finish, d=0.16):
        u = self.u(place)
        self.add('bar', path=[[u, y0, d], [u, y1, d]], radius=0.055, sides=8, finish=finish)
        for k in range(1, int((y1 - y0) / 2.4) + 1):
            y = y0 + k * 2.4 - 0.6
            self.add('box', min=[u - 0.075, y, 0], max=[u + 0.075, y + 0.05, d + 0.07], finish=finish)

    def swag(self, a, b, y, drop, d, radius, finish, tails=0):
        u0, u1 = self.span(a, b)
        line = [[u0 + (u1 - u0) * i / 10, y - drop * (1 - (i / 5 - 1) ** 2)] for i in range(11)]
        self.add('garland', path=line, d=d, radius=[radius * 0.55, radius, radius * 0.55], finish=finish)
        if tails:
            for u in (u0, u1):
                self.add('garland', path=[[u, y + 0.04], [u, y - tails]], d=d, radius=[radius * 0.5, radius * 0.8, radius * 0.3], finish=finish)

    def wreath(self, place, y, radius, thick, d, finish):
        u = self.u(place)
        ring = [[u + math.cos(k / 16 * math.tau) * radius, y + math.sin(k / 16 * math.tau) * radius] for k in range(16)]
        self.add('garland', path=ring, d=d, radius=thick, isClosed=True, finish=finish)

    def spiral(self, place, y, radius, side, d, finish, out=0.08):
        """Volute that winds inwards from its top; side is the direction of its outer edge"""
        u = self.u(place)
        side *= self.sign
        line = [[u + side * math.sin(k / 8 * math.pi) * radius * (1 - k / 26), y + math.cos(k / 8 * math.pi) * radius * (1 - k / 26)] for k in range(23)]
        half = radius * 0.13
        self.add('trim', path=line, shape=[[-half, d], [-half, d + out], [half, d + out], [half, d]], finish=finish)
        self.add('ball', at=[u, y, d + out * 0.6], size=[radius * 0.3] * 2 + [out * 0.8], finish=finish)


def arch(rect, rise):
    u0, u1, y0, y1 = rect
    if not rise:
        return [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]
    half = (u1 - u0) / 2
    if rise > half * 1.5:
        return [[u0 + half + math.cos(k / 16 * math.pi) * half, y1 - half + math.sin(k / 16 * math.pi) * half] for k in range(32)]
    radius = (half * half + rise * rise) / (2 * rise)
    reach = math.asin(min(half / radius, 1))
    head = [[u0 + half + math.sin(reach - k / 8 * reach) * radius, y1 - radius + math.cos(reach - k / 8 * reach) * radius] for k in range(17)]
    return head if y1 - rise - y0 < 0.01 else [[u0, y0], [u1, y0], *head]


def crown(foot, tall, out, d=0):
    """Profile of a main cornice: hollow, hanging plate, gutter edge"""
    steps = [(0, 0), (0.12, 0), (0.12, 0.14), (0.3, 0.3), (0.42, 0.34), (0.95, 0.4), (0.95, 0.72), (1, 0.8), (1, 1), (0, 1.04)]
    return [[d + x * out, foot + y * tall] for x, y in steps]


def belt(foot, tall, out, d=0):
    return [[d, foot], [d + out * 0.6, foot + tall * 0.2], [d + out * 0.6, foot + tall * 0.55], [d + out, foot + tall * 0.7], [d + out, foot + tall], [d, foot + tall * 1.15]]


def spread(a, b, count):
    return [a + (b - a) * (i + 0.5) / count for i in range(count)]
