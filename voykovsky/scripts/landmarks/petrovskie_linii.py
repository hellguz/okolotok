"""Petrovskie Linii 2 at the corner of Neglinnaya: pinkish brown with a ground floor of rough blocks, arched windows behind bowed grilles and a red granite foot, after photos 4078978092187723, 3726895264088595, 1418569031859005, 796357034346831 and 178943144122635"""
import math
from kit import belt, spread
from moscow_corners import edge
from town_front import TownFront, cornice, dress, foot, read_house, row

top = 23.2
band = 5.3


def petrovskie_linii():
    """Both street sides; the top storey and the yard are guessed"""
    t = TownFront(7216536, 'Петровские Линии 2', read_house(7216536), .15, top, dict(wall='#b59a8b', trim='#a98d7e', base='#ac8f7f', block=('roughPlaster', '#a78a7a'), plinth=('smoothStone', '#5c4642'), roof='#7f8688', frame='#e6e0d4', frameDark='#3f3a36', door='#2a2c2e', yard='#c9b5a6', pipe='#a3a5a4', dark='#1d1c1c'))
    east = edge(t, 1)
    gate = 2.9
    street_side(east, [gate + 3.5 + k * 3.27 for k in range(6)], lambda u: .05, gate)
    porch(east, gate + 3.5 + 3.27)
    north = edge(t, 0)
    street_side(north, spread(0, north.width, 17), lambda u: max(0, .032 * (u - 2)), None)
    t.close(dict(rows=[1.5, 6.3, 10.3, 14.6, 18.8], pitch=3.4, w=1.1, h=1.9), slope=.35, cap=2.6)
    return t


def street_side(f, at, pavement, gate):
    """Five storeys; at: middles of the windows, pavement: its height over the foot of the house"""
    long = f.width
    sills = [(u, pavement(u) + 1.3) for u in at]
    low = [row([u], y, 4.1, 1.45, 'arched', .72, dress=None) for u, y in sills]
    upper = [row(at, 6.2, 8.1, 1.25, 'two', dress=None), row(at, 10.4, 12.7, 1.2, 'two', dress='gable', width=.2, tall=.5, lift=.3, apron=.6), row(at, 14.7, 16.9, 1.2, 'two', dress='ledge', width=.18, lift=.2), row(at, 18.8, 20.7, 1.2, 'two', dress='flat', width=.18)]
    gateway = [row([gate], .05, 4.4, 3, None, 1.5, dress=None)] if gate else []
    dress(f, [(foot, band, 'base', None, 0, long)], low, reveal=.4)
    dress(f, [(band, 9.3, 'wall', None, 0, long), (9.3, top, 'wall', .52, 0, long)], upper, reveal=.25)
    for u, y in sills: rough_arch(f, u, .72, 3.38); grille(f, u, y)
    if gateway: archway(f, gate)
    openings = sorted([(u, .74) for u in at] + ([(gate, 1.5)] if gate else []))
    edges = [0, *[v for u, half in openings for v in (u - half - .1, u + half + .1)], long]
    for a, b in zip(edges[::2], edges[1::2]): pier(f, a, b, pavement)
    for u, half in openings:
        if half < 1: f.add('prism', outline=[[u - .84, foot], [u + .84, foot], [u + .84, pavement(u) + 1.2], [u - .84, pavement(u) + 1.2]], d=[0, .1], finish='plinth'); f.box(u - .8, u + .8, pavement(u) + 1.2, pavement(u) + 1.3, 0, .16, 'plinth')
    gaps = [0, *[(p + q) / 2 for p, q in zip(at, at[1:])], long]
    for a, b in zip([0, *[u + .75 for u in at]], [*[u - .75 for u in at], long]):
        for k in range(4): f.box(a + .06, b - .06, 6 + k * .58, 6.5 + k * .58, 0, .12, 'block')
    f.ledge(0, long, belt(band - .25, .45, .35), 'trim', wrap=.3)
    f.ledge(0, long, belt(8.95, .5, .5), 'trim', wrap=.4)
    for a in gaps[:-1]:
        for s in (.3, .75): f.box(a + s - .1, a + s + .1, 8.55, 8.95, 0, .3, 'trim')
    f.ledge(0, long, belt(13.7, .25, .2), 'trim', wrap=.2)
    f.ledge(0, long, belt(17.9, .25, .2), 'trim', wrap=.2)
    cornice(f, 0, long, 21.8, 1.4, 1, pitch=.8)
    for u in (.25, long - .25, *([long / 3, long * 2 / 3] if long > 40 else [])): f.pipe(u, pavement(u) + .2, 21.9, 'pipe', .3)


def pier(f, a, b, pavement):
    """Courses of rough blocks between two openings over the granite foot"""
    y0, y1 = pavement(a) + 1.2, pavement(b) + 1.2
    f.add('prism', outline=[[a, foot], [b, foot], [b, y1], [a, y0]], d=[0, .17], finish='plinth')
    low = max(y0, y1) + .08
    count = max(round((3.3 - low) / .5), 1)
    pitch = (3.3 - low) / count
    for k in range(count): f.box(a + .03, b - .03, low + k * pitch + .03, low + (k + 1) * pitch - .03, 0, .15, 'block')


def rough_arch(f, u, half, spring, count=7, out=1.1):
    """Wedge stones around a round arch, the key stone longer than the others"""
    for k in range(count):
        a, b = (math.pi * (k + e) / count for e in (.06, .94))
        far = half + out + (.18 if k == count // 2 else 0)
        f.add('prism', outline=[[u + math.cos(w) * r, min(spring + math.sin(w) * r, band - .3)] for r, w in ((half + .08, a), (far, a), (far, b), (half + .08, b))], d=[0, .13], finish='block')


def grille(f, u, y):
    """Iron bars that bow out at the foot of a window"""
    for k in range(6):
        v = u - .6 + k * .24
        f.add('bar', path=[[v, y + .05, .12], [v, y + .3, .34], [v, y + .65, .34], [v, y + 1.1, .14], [v, 3.4, .12]], radius=.014, sides=4, finish='iron')
    for h, d in ((.3, .34), (1.1, .14)): f.add('bar', path=[[u - .66, y + h, .1], [u - .6, y + h, d], [u + .6, y + h, d], [u + .66, y + h, .1]], radius=.016, sides=4, finish='iron')
    f.add('bar', path=[[u - .68, 3.38, .12], [u + .68, 3.38, .12]], radius=.018, sides=4, finish='iron')


def archway(f, m):
    """Way into the yard shut by a dark iron gate"""
    f.box(m - 1.5, m + 1.5, .03, 2.95, .02, .05, 'dark')
    f.add('prism', outline=[[m + math.cos(k * math.pi / 14) * 1.5, 2.95 + math.sin(k * math.pi / 14) * 1.5] for k in range(15)], d=[.02, .05], finish='dark')
    for u in (m - 1.46, m - .03, m + .03, m + 1.46): f.add('bar', path=[[u, .1, .08], [u, 2.9, .08]], radius=.03, sides=5, finish='iron')
    for y in (.15, 2, 2.9): f.add('bar', path=[[m - 1.46, y, .08], [m + 1.46, y, .08]], radius=.03, sides=5, finish='iron')
    for s in (-1, 1): f.add('bar', path=[[m + s * .72 + math.cos(k * math.pi / 8) * .42, 2.45 + math.sin(k * math.pi / 8) * .42, .08] for k in range(17)], radius=.018, sides=4, finish='iron')
    f.surround([m, 3, 0, 4.45, None, 1.5], .22, .16, 'trim', foot=False)
    rough_arch(f, m, 1.72, 2.95, 9, .6)


def porch(f, u):
    """Small bowed canopy over the second window from the gate"""
    for a, b in zip(range(6), range(1, 7)):
        p, q = ([u - math.cos(k * math.pi / 6) * 1.05, 3.55 + math.sin(k * math.pi / 6) * .95] for k in (a, b))
        f.add('prism', outline=[p, q, [q[0], q[1] - .05], [p[0], p[1] - .05]], d=[.1, 1], finish='iron')
