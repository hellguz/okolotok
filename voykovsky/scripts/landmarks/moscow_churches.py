"""Churches beside the institute: St Nicholas in Zvonari of 1781 and the bell tower gate of the Nativity monastery of 1835, after photos of 2018 to 2024"""
import math
from kit import belt, crown, spread
from town_front import TownFront, cornice, dress, foot, read_house, row
from kuznetsky_rows import storeys


def moscow_churches():
    return [make().mark for make in (saint_nicholas, bell_tower)]


faith = dict(wall='#efd392', trim='#f3efe4', base='#efd392', plinth='#b9b3a6', roof='#a3aea8', frame='#d9d6cc', frameDark='#40382f', gold=('metal', '#e0b04a'), pipe='#b9b6ae')
onion = [[.3, 0], [.34, .12], [.62, .3], [.86, .55], [.95, .82], [.9, 1.1], [.7, 1.4], [.4, 1.68], [.17, 1.95], [.05, 2.3], [.03, 2.5]]


def ring(centre, radius, sides, turn=0):
    return [(centre[0] + math.cos(math.tau * (k + .5) / sides + turn) * radius, centre[1] + math.sin(math.tau * (k + .5) / sides + turn) * radius) for k in range(sides)]


def tier(t, centre, radius, y0, y1, sides, rows, finish='wall', corner=.35, out=.4):
    """One storey of a tower: the same wall on every side, a cornice and white corners"""
    spots = ring(centre, radius, sides)
    for k, right in enumerate(spots):
        left = spots[(k + 1) % sides]
        f = t.add_wall(left, right)
        wide = math.dist(left, right)
        dress(f, [(y0, y1, finish, None, 0, wide)], [dict(r, at=[wide * share for share in r['at']]) for r in rows])
        for u in (corner / 2, wide - corner / 2): f.pilaster(u, corner, y0, y1 - .4, .1, 'trim')
        cornice(f, 0, wide, y1 - .55, .55, out)
        f.add('plane', points=[[-.1, y1, out], [wide + .1, y1, out], [wide / 2, y1 + .35, -radius * math.cos(math.pi / sides)]], finish='roof')
    t.body(spots, y1)


def cross(f, at, y, tall):
    """Gilded cross with three bars"""
    x, z = at
    f.add('bar', path=[[x, y, z], [x, y + tall, z]], radius=.045, sides=6, finish='gold')
    for share, half in ((.86, .14), (.7, .32)): f.add('bar', path=[[x, y + tall * share, z - half * tall / 2], [x, y + tall * share, z + half * tall / 2]], radius=.04, sides=6, finish='gold')
    f.add('bar', path=[[x, y + tall * .36, z - .1 * tall], [x, y + tall * .28, z + .1 * tall]], radius=.04, sides=6, finish='gold')
    f.add('ball', at=[x, y, z], size=[.2, .2, .2], finish='gold')


def dome(f, at, y, radius, tall, sides, finish='roof'):
    f.add('turned', at=[at[0], y, at[1]], shape=[[max(radius * math.cos(k * math.pi / 16), .05), tall * math.sin(k * math.pi / 16)] for k in range(9)], sides=sides, finish=finish)


def saint_nicholas():
    """St Nicholas in Zvonari: cube with eight sided drum and dome, low altar to the street, refectory and bell tower behind"""
    t = TownFront(6812719, 'Церковь Николая Чудотворца в Звонарях', read_house(6812719), 14.3, 6.6, faith, near=.3)
    points = t.house['points']
    for k in (0, 7, 1, 2, 3, 4, 5, 6):
        f = t.wall(points[(k + 1) % 8], points[k])
        long = f.width
        n = {0: 4, 7: 5, 1: 3, 3: 3, 4: 3}.get(k, 0)
        storeys(f, 0, long, 6.6, [row(spread(0, long, n), 1.9, 4.5, 1.2, 'arched', .6, dress='key', width=.25)] if n else [], [1], base=1, pitch=.5)
        for j in range(n + 1): f.pilaster(min(max(long * j / n, .4), long - .4) if n else .2, .6, 1.1, 5.9, .12, 'trim')
    t.close(slope=.35, cap=2.2)
    x0, x1, z0, z1 = (34.9 - t.origin[0], 45.6 - t.origin[0], -137.6 - t.origin[1], -119 - t.origin[1])
    top = 13.6
    for left, right, n in (((x1, z0), (x0, z0), 3), ((x0, z1), (x1, z1), 3), ((x1, z1), (x1, z0), 5), ((x0, z0), (x0, z1), 5)):
        f = t.add_wall(left, right)
        long = math.dist(left, right)
        at = spread(0, long, n)
        isLong = n == 5
        rows = [row(at, 7.9, 9.9, 1.15, 'arched', .57, dress='flat', width=.25)] if isLong else [row(at, 2, 5.9, 1.25, 'arched', .62, dress='key', width=.28), row(at, 8, 9.6, 1.5, 'arched', .75, dress='flat', width=.25)]
        dress(f, [(6 if isLong else foot, top, 'wall', None, 0, long)], rows)
        for j in range(n + 1): f.pilaster(min(max(long * j / n, .55), long - .55), .85, 6.9 if isLong else .6, top - .8, .18, 'trim')
        if not isLong: f.ledge(0, long, belt(6.7, .35, .3), 'trim', wrap=.3)
        cornice(f, 0, long, top - .9, .9, .7, pitch=.6)
    cube = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    t.body(cube, top)
    under, t.top = t.top, top
    t.roof(cube, .28, .4, 1.3)
    t.top = under
    middle = ((x0 + x1) / 2, (z0 + z1) / 2)
    tier(t, middle, 5.2, top, 21.6, 8, [row([.5], 15.6, 19.4, 1.35, 'arched', .67, dress='gable', width=.25, tall=.6)], out=.5)
    f = t.add_wall([0, 0], [1, 0])
    dome(f, middle, 21.8, 5.1, 4.7, 32)
    for k in range(8): lucarne(t, middle, math.tau * k / 8)
    tier(t, middle, 1.05, 26.2, 29.2, 8, [row([.5], 26.9, 28.3, .4, 'one', dress=None)], finish='trim', corner=.1, out=.15)
    dome(f, middle, 29.3, 1.0, .5, 16)
    f.add('turned', at=[middle[0], 29.7, middle[1]], shape=[[r * .95, y * .95] for r, y in onion], sides=20, finish='gold')
    cross(f, middle, 32, 2.2)
    tower = (27 - t.origin[0], -129 - t.origin[1])
    tier(t, tower, 3.6, 6, 11.4, 4, [row([.5], 7.4, 9.9, 1.3, 'arched', .65, dress='key', width=.25)])
    tier(t, tower, 2.9, 11.4, 17, 8, [row([.5], 12.4, 15.6, 1.2, 'archedDark', .6, dress='flat', width=.2)])
    dome(f, tower, 17.2, 2.8, 2.2, 24)
    f.add('turned', at=[tower[0], 19.3, tower[1]], shape=[[.4, 0], [.4, 1.2], [.5, 1.3]], sides=12, finish='trim')
    f.add('turned', at=[tower[0], 20.6, tower[1]], shape=[[r * .6, y * .6] for r, y in onion], sides=18, finish='gold')
    cross(f, tower, 22, 1.6)
    return t


def lucarne(t, centre, turn):
    """Small round-headed window on the dome"""
    out = (math.cos(turn), math.sin(turn))
    spot = [centre[i] + out[i] * 4.55 for i in (0, 1)]
    side = (out[1], -out[0])
    f = t.add_wall([spot[i] - side[i] * .5 for i in (0, 1)], [spot[i] + side[i] * .5 for i in (0, 1)])
    f.box(.05, .95, 23, 24.2, -1.2, 0, 'trim')
    f.add('window', rect=[.25, .75, 23.2, 24], d=.02, style='one')
    f.add('prism', outline=[[-.1, 24.2], [1.1, 24.2], [.5, 24.7]], d=[-1.4, .12], finish='roof')


def bell_tower():
    """Church of St Eugene over the monastery gate, 1835: two yellow storeys, two open tiers and a gilded spire"""
    t = TownFront(51259015, 'Колокольня Рождественского монастыря', read_house(51259015), 12.3, 9.6, faith, near=.3)
    points = t.house['points']
    for k, right in enumerate(points):
        left = points[(k + 1) % len(points)]
        f = t.wall(left, right)
        long = f.width
        n = round(long / 3.6) if long > 3 else 0
        at = spread(0, long, n) if n else []
        gate = [at.pop(len(at) // 2)] if k == 0 and n else []
        storeys(f, 0, long, 9.6, [row(at, 1.6, 3.8, 1.05, 'two', dress='flat', width=.2), row(at + gate, 6, 8.2, 1.05, 'arched', .52, dress='flat', width=.2), row(gate, 0, 4, 2.8, 'archedDark', 1.4, dress='flat', width=.35, sill=False)], [5], base=5, joints=.5, pitch=.5)
        if n:
            for j in range(n + 1): f.pilaster(min(max(long * j / n, .4), long - .4), .6, 5.3, 8.8, .14, 'trim')
    t.close(slope=.25, cap=1.5)
    at = (75.5 - t.origin[0], -309.4 - t.origin[1])
    tier(t, at, 5.4, 9.6, 17, 4, [row([.5], 11, 15.4, 2.2, 'archedDark', 1.1, dress='key', width=.35)], corner=1.0, out=.6)
    tier(t, at, 4.0, 17, 23.4, 8, [row([.5], 18.2, 21.8, 1.4, 'archedDark', .7, dress='flat', width=.25)], corner=.5, out=.5)
    f = t.add_wall([0, 0], [1, 0])
    dome(f, at, 23.6, 3.7, 3, 32)
    f.add('turned', at=[at[0], 26.4, at[1]], shape=[[.8, 0], [.8, 1.6], [1, 1.75], [.7, 1.9]], sides=16, finish='trim')
    f.add('turned', at=[at[0], 28.3, at[1]], shape=[[.6, 0], [.4, .6], [.06, 6]], sides=12, finish='gold')
    cross(f, at, 34.2, 2)
    return t
