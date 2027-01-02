"""Teatralny proezd south of the mapped area: asphalt between the kerbs of the map (OSM 104181672, 417210775, 417611406, 417884264, 669001193), lane lines, yellow crossing of lines, granite pavements, three-headed lamps and signs at the end of Rozhdestvenka; after street photos 816137325663659, 3033391510240393, 1294500330946039 (2020-2021) and 3932499846865470"""
import math
from kit import Landmark

origin = [70, 410]
# heights of the ground at the southern edge of the area every 10 m from x = -200, its mean and the metres over which it eases to it, as in src/world/ground-height.ts
edge, edge_from, edge_z, mean, ease = [1.98, 2.1, 2.3, 2.58, 2.93, 3.31, 3.71, 4.11, 4.49, 4.84, 5.16, 5.42, 5.6, 5.68, 5.66, 5.56, 5.41, 5.23, 5.03, 4.82, 4.6, 4.38, 4.18, 4.0, 3.83, 3.69, 3.59, 3.55, 3.57, 3.68, 3.88, 4.21, 4.69, 5.29, 5.99, 6.72, 7.44, 8.12, 8.71, 9.23], -200, 380, 11.35, 320
# kerbs and the back of the pavements as lines [x, z]
north = [[-150, 452.6], [-113, 442.3], [-80, 431.5], [-62, 430.3], [-53.6, 429.9], [-32.8, 424.7], [62, 402], [66.5, 395.6], [83.1, 395.8], [150, 380.4], [185, 380.4]]
# the northern edge of the lanes, which pass the recess before Rozhdestvenka
main_kerb = [p for p in north if not 62 < p[0] < 84]
south = [[-150, 483], [-111.6, 471.6], [-47.2, 451.4], [-29.4, 446.2], [-9.2, 442.6], [17.7, 436.6], [58.9, 426.1], [77.3, 425.7], [104.7, 418.9], [177.2, 403.5], [185, 404.2]]
bay = [[17.7, 436.6], [22.8, 441.4], [65.7, 430.7], [66, 425.9]]
behind = [[-150, 490], [-47, 459], [-10, 452], [0, 468], [11, 462.5], [19, 458.5], [32, 452], [46, 445.2], [70.5, 439.6], [76.7, 438.3], [97.2, 435.9], [102.7, 434], [110, 435], [146, 425], [160, 430], [185, 428]]
road, flush, raised = .05, .06, .17
lanes = 7
# the avenue falls that many degrees from east to south; the rows of the slabs lie along it
turn = -13.5


def teatralny_proezd():
    t = Landmark('teatralny-proezd', 'Театральный проезд', origin, 0, [1, 0], [])
    for name, skin, colour in (('asphalt', 'roadAsphalt', '#605f5c'), ('slabs', 'graniteSlabs', '#737271'), ('kerb', 'smoothStone', '#a09c95'), ('white', 'frame', '#cfcdc6'), ('yellow', 'frame', '#c39a45'), ('iron', 'metal', '#2b2e31'), ('wall', 'smoothStone', '#77767a'), ('glass', 'frame', '#e9e5d8'), ('blue', 'frame', '#1f58a8'), ('lime', 'frame', '#c9d63a'), ('red', 'frame', '#b3262b')):
        t.finish(name, skin, colour)
    f = t.front([0, 0], [1, 0])
    lay(f, line(south), line(north), 185, 3, lambda x, z: road, 'asphalt')
    lay(f, line(bay[1:3] + [[66, 430.6]]), line(south), 65.9, 1, lambda x, z: road + .005, 'asphalt', 18)
    lay(f, line(north), lambda x: max(edge_z + .05, line(north)(x) - (60 if x > -62 else 6)), 149, 2, lambda x, z: step(x) if z > edge_z + 1 else .03, 'slabs')
    front = lambda x: line(bay[1:3])(x) if 22.8 < x < 65.7 else line(south)(x)
    lay(f, line(behind), front, 185, 1, lambda x, z: raised, 'slabs')
    for points, side in ((north, -1), (south, 1)): kerb(f, line(points), side)
    lane_lines(f)
    arrows(f)
    yellow_box(f, 66.8, 82.7, 5)
    for x, z in ((-28, 420.6), (2, 413.4), (33, 406), (64.5, 392.6), (97, 389.6), (128, 382.6), (-50, 455), (-16, 447), (65.6, 428.6), (99, 423), (132, 415.6), (164, 408.8)): lamp(f, x, z)
    signs(t)
    wall(f, (103.9, 385.3), (116, 382.3))
    return t


def line(points):
    """Height z of a line at x"""
    def at(x):
        for (ax, az), (bx, bz) in zip(points, points[1:]):
            if x <= bx: return az + (bz - az) * max(0, x - ax) / (bx - ax)
        return points[-1][1]
    return at


def ground(x, z):
    k = min(max((x - edge_from) / 10, 0), len(edge) - 1.001)
    i = int(k)
    height, far = edge[i] + (edge[i + 1] - edge[i]) * (k - i), min(max((z - edge_z) / ease, 0), 1)
    return height + (mean - height) * far * far * (3 - 2 * far)


def step(x):
    """Lift of the north pavement: level with the road where Rozhdestvenka comes in"""
    return flush + (raised - flush) * min(max(abs(x - 70.7) - 4.5, 0) / 2, 1)


def spot(x, z, lift):
    return [x - origin[0], ground(x, z) + lift, z - origin[1]]


def places(first, last):
    """Every fold of the ground and of the lines between two x"""
    found = {first, last, *range(math.ceil(first / 10) * 10, math.ceil(last / 10) * 10, 10)}
    return sorted(found | {p[0] for points in (north, south, behind, bay) for p in points if first < p[0] < last})


def lay(f, front, back, last, rows, lift, finish, first=-150):
    """Ground between two lines, the front one to the south"""
    xs = places(first, last)
    f.add('skin', rows=[[spot(x, z, lift(x, z)) for x in xs for z in [front(x) + (back(x) - front(x)) * k / rows]] for k in range(rows + 1)], turn=turn, finish=finish)


def kerb(f, at, side):
    """Kerb stone of .25 m and its face to the road; side: 1 where the pavement lies to the south"""
    xs = [x for x in places(-150, 184) if side > 0 or x <= 149]
    lift = (lambda x: raised) if side > 0 else step
    near, far = ([spot(x, at(x) + side * out, lift(x) + .01) for x in xs] for out in (0, .25))
    f.add('skin', rows=[far, near] if side > 0 else [near, far], finish='kerb')
    low = [spot(x, at(x), road - .05) for x in xs]
    f.add('skin', rows=[low, near] if side < 0 else [near, low], finish='kerb')


def lane_lines(f):
    """Lines between the seven lanes, all of which but the northern one lead east: 3 m long with 6 m between them; the bus lane against them has short pieces by the crossing with Rozhdestvenka and two closed lines east of it"""
    for lane in range(1, lanes):
        x = -140
        while x < (92 if lane == 1 else 180):
            long, pause = (1, 1) if lane == 1 and x > 50 else (3, 6)
            stripe(f, across(x, lane), across(x + long, lane), .15, 'white')
            x += long + pause
    for a, b in zip([92, *range(100, 180, 10)], range(100, 190, 10)):
        for aside in (-.16, .16): stripe(f, across(a, 1, aside), across(b, 1, aside), .15, 'white')


def across(x, lane, aside=0):
    """Spot on the line south of so many lanes, or within a lane with a share; aside: metres further south"""
    a, b = line(main_kerb)(x), line(south)(x)
    return x, a + (b - a) * lane / lanes + aside


def stripe(f, a, b, wide, finish):
    """Painted line on the asphalt from a to b"""
    if a[0] > b[0]: a, b = b, a
    long = math.dist(a, b)
    sx, sz = (b[1] - a[1]) / long * wide / 2, (b[0] - a[0]) / long * wide / 2
    paint(f, ((a[0] - sx, a[1] + sz), (b[0] - sx, b[1] + sz), (b[0] + sx, b[1] - sz), (a[0] + sx, a[1] - sz)), finish)


def paint(f, spots, finish):
    """Flat shape on the road; its spots may run either way round, it always faces up"""
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(spots, [*spots[1:], spots[0]])) > 0: spots = spots[::-1]
    f.add('plane', points=[spot(x, z, road + .025) for x, z in spots], finish=finish)


def arrows(f):
    """Arrows before the lights of Teatralnaya square: two lanes turn left, four turn right"""
    for x in (141, 170):
        for lane in range(2, lanes + 1):
            (ax, az), (bx, bz) = across(x, lane - .5), across(x + 1, lane - .5)
            long, side = math.dist((ax, az), (bx, bz)), -1 if lane < 4 else 1
            ex, ez = (bx - ax) / long, (bz - az) / long
            at = lambda on, off: (ax + ex * on - ez * off * side, az + ez * on + ex * off * side)
            for shape in ([(0, -.6), (3.3, -.6), (3, -.3), (0, -.3)], [(3.3, -.6), (4.3, .1), (3.7, .1), (3, -.3)], [(2.9, .1), (5.1, .1), (4.3, 1)]):
                paint(f, [at(*spot) for spot in shape], 'white')


def yellow_box(f, first, last, cells):
    """Yellow frame on the bus lane before Rozhdestvenka where no one may stop: a row of crosses that touch at their ends, the near side straight along the paving"""
    near, far = ((first, 395.95), (last, 396.15)), (across(first, 1, -.4), across(last, 1, -.4))
    on = lambda side, k: tuple(side[0][i] + (side[1][i] - side[0][i]) * k / cells for i in (0, 1))
    for side in (near, far): stripe(f, *side, .2, 'yellow')
    for k in (0, cells): stripe(f, on(near, k), (on(far, k)[0] + .001, on(far, k)[1]), .2, 'yellow')
    for k in range(cells):
        stripe(f, on(near, k), on(far, k + 1), .2, 'yellow')
        stripe(f, on(far, k), on(near, k + 1), .2, 'yellow')


def lamp(f, x, z):
    """Dark post of 10.5 m on a stepped foot with three arms and bells"""
    u, y, d = spot(x, z, raised)
    f.add('turned', at=[u, y, d], shape=[[.34, 0], [.34, .25], [.24, .4], [.22, 1.5], [.14, 1.7], [.11, 5], [.15, 5.1], [.09, 5.3], [.07, 9.6], [.13, 9.7], [.05, 10.1], [.02, 10.8]], sides=10, finish='iron')
    for turn in (90, 210, 330):
        c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
        arm = lambda out, up: [u + c * out, y + up, d + s * out]
        f.add('bar', path=[arm(.05, 9), arm(.45, 9.15), arm(.8, 9.7), arm(1.15, 10), arm(1.4, 9.8), arm(1.4, 9.55)], radius=.035, sides=6, finish='iron')
        f.add('turned', at=arm(1.4, 9.05), shape=[[.3, 0], [.27, .18], [.12, .42], [.06, .52]], sides=10, finish='iron')
        f.add('turned', at=arm(1.4, 8.87), shape=[[.02, 0], [.17, .06], [.24, .2]], sides=10, finish='glass')
        f.add('lamp', at=arm(1.4, 8.95), size=[.4, .2, .4], height=8.9, colour='#ffe2b0')


def signs(t):
    """What drivers on Rozhdestvenka see at its end: the crossing on both sides, stop and the one-way street on the post of the lamp; seen from the avenue these are backs and edges"""
    f = t.front([0, 0], [-1, 0])
    # the front looks north, so that right and out are the other way round than x and z
    plate = lambda u, half, y0, y1, d0, d1, finish: f.add('box', min=[u - half, y0, d0], max=[u + half, y1, d1], finish=finish)
    for x, z in ((76.5, 387.5), (62.3, 388.5)):
        u, y, d = spot(x, z, .05); u, d = -u, -d
        f.add('bar', path=[[u, y, d], [u, y + 3.6, d]], radius=.035, sides=6, finish='iron')
        for half, out, finish in ((.45, .05, 'lime'), (.33, .07, 'blue')): plate(u, half, y + 3.1 - half, y + 3.1 + half, d + .03, d + out, finish)
        f.add('prism', outline=[[u - .27, y + 2.88], [u + .27, y + 2.88], [u, y + 3.37]], d=[d + .06, d + .085], finish='white')
        walker(f, u, y + 2.9, d + .085)
    u, y, d = spot(64.5, 392.6, raised); u, d = -u, -d + .16
    for size, out, finish in ((.38, .02, 'white'), (.35, .03, 'red')): f.add('prism', outline=[[u + size * math.cos(math.pi * (k + .5) / 4), y + 3.3 + size * math.sin(math.pi * (k + .5) / 4)] for k in range(8)], d=[d, d + out], finish=finish)
    f.add('letters', text='STOP', rect=[u - .25, u + .25, y + 3.2, y + 3.4], d=[d + .03, d + .04], colour='#f2f0ea')
    plate(u, .45, y + 2.5, y + 2.8, d, d + .02, 'blue')
    f.add('prism', outline=[[u + .35, y + 2.68], [u - .15, y + 2.68], [u - .15, y + 2.75], [u - .35, y + 2.65], [u - .15, y + 2.55], [u - .15, y + 2.62], [u + .35, y + 2.62]], d=[d + .02, d + .03], finish='white')


def walker(f, u, y, d):
    """Dark walking figure of .34 m on the white triangle"""
    limb = lambda *path, radius=.014: f.add('bar', path=[[u + a, y + b, d] for a, b in path], radius=radius, sides=5, finish='iron')
    limb((0, .15), (0, .27), radius=.024)
    limb((-.08, .01), (0, .15), (.08, .01))
    limb((-.065, .17), (0, .25), (.06, .18))
    limb((0, .3), (0, .335), radius=.022)


def wall(f, a, b):
    """Parapet of 1 m beside the stairs to the underpass"""
    (ax, az), (bx, bz) = a, b
    long = math.dist(a, b)
    nx, nz = (bz - az) / long * .2, -(bx - ax) / long * .2
    low = min(ground(*a), ground(*b))
    f.add('slab', outline=[[x - origin[0], z - origin[1]] for x, z in (a, b, (bx + nx, bz + nz), (ax + nx, az + nz))], y=[low - .2, max(ground(*a), ground(*b)) + 1.1], finish='wall')
