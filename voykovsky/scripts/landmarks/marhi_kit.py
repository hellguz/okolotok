"""Parts that the houses of the Moscow Architectural Institute share; heights are metres above the sea level of the place, so every landmark has base 0"""
import math
from kit import arch


def finish_all(t, looks):
    for name, (skin, colour) in looks.items():
        t.finish(name, skin, colour)


def blocks(f, a, b, step, wide, y0, y1, d0, d1, finish):
    """Row of equal blocks under a cornice, spread evenly from a to b"""
    u0, u1 = f.span(a, b)
    count = max(round((u1 - u0) / step), 1)
    for i in range(count):
        u = u0 + (u1 - u0) * (i + 0.5) / count
        f.add('box', min=[u - wide / 2, y0, d0], max=[u + wide / 2, y1, d1], finish=finish)


def bands(f, spans, courses, tall, colour, edge, d=0, out=0.05):
    """Raised bands of rustication: coloured fields that stand on a small moulding; spans are pairs along the wall, courses the feet of the bands"""
    for a, b in spans:
        for y in courses:
            f.ledge(a, b, [[d, y - 0.08], [d + out * 0.5, y - 0.07], [d + out, y - 0.03], [d + out, y + tall - 0.03], [d + out * 0.5, y + tall + 0.01], [d, y + tall + 0.015]], edge, wrap=out, d=0)
            f.box(a + 0.03, b - 0.03, y, y + tall - 0.055, d - 0.01, d + out + 0.02, colour)


def gaps(a, b, holes, edge=0.0):
    """What is left of a stretch of wall between holes [middle, width] with a margin"""
    found, at = [], a
    for m, w in sorted((item[0], item[1]) for item in holes):
        if m - w / 2 - edge > at + 0.05:
            found.append((at, m - w / 2 - edge))
        at = max(at, m + w / 2 + edge)
    return [*found, (at, b)] if b > at + 0.05 else found


def quoins(f, place, side, y0, y1, finish, tall=0.43, wide=(0.95, 0.72), out=0.06, gap=0.05):
    """Corner stones of two lengths; side is the direction from the corner into the wall"""
    count = round((y1 - y0) / tall)
    step = (y1 - y0) / count
    for i in range(count):
        f.box(place, place + side * wide[i % 2], y0 + i * step, y0 + (i + 1) * step - gap, -0.02, out, finish)


def relief(f, m, width, y0, y1, d, finish):
    """Carved filling of a pilaster: a stem of leaves with rosettes"""
    u, r = f.u(m), width / 2
    count = max(round((y1 - y0) / (width * 2.4)), 1)
    step = (y1 - y0) / count
    for i in range(count):
        low = y0 + i * step
        f.add('garland', path=[[u, low + step * 0.06], [u, low + step * 0.5], [u, low + step * 0.8]], d=d, radius=[r * 0.35, r * 0.8, r * 0.3], finish=finish)
        f.add('ball', at=[u, low + step * 0.9, d], size=[r * 0.5, r * 0.5, 0.035], finish=finish)
        for side in (-1, 1):
            f.add('ball', at=[u + side * r * 0.62, low + step * 0.3, d], size=[r * 0.3, r * 0.42, 0.025], finish=finish)
            f.add('ball', at=[u + side * r * 0.62, low + step * 0.66, d], size=[r * 0.3, r * 0.42, 0.025], finish=finish)


def sunk(f, a, b, y0, y1, d, finish, wide=0.05, out=0.03):
    """Thin raised frame of a field"""
    u0, u1 = f.span(a, b)
    f.add('trim', path=[[u0, y0], [u0, y1], [u1, y1], [u1, y0]], shape=[[-wide, d], [-wide * 0.6, d + out], [0, d + out], [0, d]], isClosed=True, finish=finish)


def capital(f, m, width, y0, y1, d, finish):
    """Composite capital: leaves, volutes, a shell and the plate above"""
    u, tall, half = f.u(m), y1 - y0, width / 2
    f.add('prism', outline=[[u - half, y0], [u + half, y0], [u + half * 1.15, y1 - tall * 0.14], [u - half * 1.15, y1 - tall * 0.14]], d=[0, d + 0.03], finish=finish)
    f.add('box', min=[u - half * 1.35, y1 - tall * 0.14, 0], max=[u + half * 1.35, y1, d + 0.12], finish=finish)
    f.add('box', min=[u - half * 1.1, y0 - 0.03, 0], max=[u + half * 1.1, y0 + 0.03, d + 0.05], finish=finish)
    for k in range(5):
        x = u + (k - 2) * half * 0.48
        f.add('ball', at=[x, y0 + tall * 0.24, d + 0.03], size=[half * 0.24, tall * 0.2, 0.05], finish=finish)
    for side in (-1, 1):
        volute(f, u + side * half * 0.92, y1 - tall * 0.36, tall * 0.22, side, d + 0.02, finish)
    for k in range(5):
        angle = math.pi * (k + 0.5) / 5
        f.add('ball', at=[u + math.cos(angle) * half * 0.3, y1 - tall * 0.5 + math.sin(angle) * tall * 0.2, d + 0.04], size=[half * 0.13, tall * 0.13, 0.05], finish=finish)


def volute(f, u, y, radius, side, d, finish, out=0.06):
    """Scroll by its place on the front"""
    line = [[u + side * math.sin(k / 7 * math.pi) * radius * (1 - k / 18), y + math.cos(k / 7 * math.pi) * radius * (1 - k / 18)] for k in range(15)]
    half = radius * 0.16
    f.add('trim', path=line, shape=[[-half, d], [-half, d + out], [half, d + out], [half, d]], finish=finish)
    f.add('ball', at=[u, y, d + out * 0.5], size=[radius * 0.34] * 2 + [out * 0.8], finish=finish)


def console(f, m, width, y0, y1, d0, out, finish):
    """Scrolled bracket, thick at its head"""
    u, tall = f.u(m), y1 - y0
    side = [[d0, y0], [d0 + out * 0.35, y0 + tall * 0.04], [d0 + out * 0.45, y0 + tall * 0.18], [d0 + out * 0.3, y0 + tall * 0.34], [d0 + out * 0.5, y0 + tall * 0.55], [d0 + out * 0.95, y0 + tall * 0.72], [d0 + out, y0 + tall * 0.9], [d0 + out * 0.9, y1], [d0, y1]]
    rows = [[[u - width / 2, y, d], [u + width / 2, y, d]] for d, y in side]
    f.add('skin', rows=rows, isFaceted=True, finish=finish)
    for s in (-1, 1):
        flank(f, u + s * width / 2, side, s, finish)


def flank(f, u, side, s, finish):
    """Side of a bracket: a fan of flat triangles"""
    foot = [u, (side[0][1] + side[-1][1]) / 2, side[0][0]]
    for (d0, y0), (d1, y1) in zip(side, side[1:]):
        points = [foot, [u, y0, d0], [u, y1, d1]] if s < 0 else [foot, [u, y1, d1], [u, y0, d0]]
        f.add('plane', points=points, finish=finish)


def pediment(f, m, half, y0, tall, d, out, finish, field, cap, thick=0.2):
    """Triangular gable on a moulding, with a sheet roof"""
    u = f.u(m)
    f.add('prism', outline=[[u - half * 0.9, y0], [u + half * 0.9, y0], [u, y0 + tall * 0.9]], d=[d, d + out * 0.35], finish=field)
    for s in (-1, 1):
        a, b = [u + s * half, y0], [u, y0 + tall]
        line = [a, b] if s > 0 else [b, a]
        f.add('trim', path=line, shape=[[0, d + out * 0.3], [thick * 0.35, d + out * 0.45], [thick * 0.45, d + out * 0.85], [thick, d + out], [thick, d]][::1], finish=finish)
        outline = [[u + s * (half + 0.06), y0 + 0.02], [u, y0 + tall + 0.03], [u, y0 + tall + 0.07], [u + s * (half + 0.06), y0 + 0.07]]
        f.add('prism', outline=outline, d=[d, d + out + 0.04], finish=cap)


def downpipe(f, place, y0, y1, finish, d=0.14, head=True):
    f.pipe(place, y0 + 0.25, y1, finish, d)
    u = f.u(place)
    f.add('bar', path=[[u, y0 + 0.3, d], [u, y0 + 0.18, d + 0.1], [u, y0 + 0.12, d + 0.28]], radius=0.06, sides=8, finish=finish)
    if head:
        f.add('turned', at=[u, y1 - 0.05, d], shape=[[0.06, 0], [0.15, 0.2], [0.15, 0.32], [0.01, 0.32]], sides=10, finish=finish)


def sheet_roof(t, ring, y0, ridge, finish, seams=0.6, rib='roof'):
    """Hipped sheet-metal roof over a rectangle given as [right0, right1, back, front], rising to the height ridge"""
    (r0, r1, back, front), f = ring, t.front([-20, 0], [20, 0])
    wide, deep = r1 - r0, front - back
    half = min(wide, deep) / 2
    long = wide >= deep
    a, b = ([r0 + half, (back + front) / 2], [r1 - half, (back + front) / 2]) if long else ([(r0 + r1) / 2, back + half], [(r0 + r1) / 2, front - half])
    corner = lambda r, o: [f.u(r), y0, o]
    top = lambda p: [f.u(p[0]), ridge, p[1]]
    if long:
        faces = [[corner(r0, front), corner(r1, front), top(b), top(a)], [corner(r1, back), corner(r0, back), top(a), top(b)], [corner(r1, front), corner(r1, back), top(b)], [corner(r0, back), corner(r0, front), top(a)]]
    else:
        faces = [[corner(r0, front), corner(r1, front), top(b)], [corner(r1, back), corner(r0, back), top(a)], [corner(r1, front), corner(r1, back), top(a), top(b)], [corner(r0, back), corner(r0, front), top(b), top(a)]]
    for points in faces:
        f.add('plane', points=points, finish=finish)
    return [[[u - 20, d, y] for u, y, d in points] for points in faces]


def arched_surround(f, item, width, out, finish, d=0):
    """Round arch moulding above its springing only"""
    m, w, _, h, _, rise = item
    u0, u1 = f.span(m - w / 2, m + w / 2)
    line = arch([u0, u1, h - rise, h], rise)
    shape = [[0, d - 0.02], [0, d + out * 0.55], [width * 0.3, d + out * 0.55], [width * 0.36, d + out * 0.8], [width * 0.72, d + out * 0.8], [width * 0.8, d + out], [width, d + out], [width, d]]
    f.add('trim', path=line[::-1], shape=shape, finish=finish)


def octagon(u, d, half, cut):
    return [[u - half + cut, d - half], [u + half - cut, d - half], [u + half, d - half + cut], [u + half, d + half - cut], [u + half - cut, d + half], [u - half + cut, d + half], [u - half, d + half - cut], [u - half, d - half + cut]]
