"""Houses around the Moscow Architectural Institute after street photos of 2017 to 2021; measures come from photos laid flat on the walls of the map"""
import math
from kit import arch, belt, crown, spread
from kuznetsky_fronts import kuznetsky_fronts
from kuznetsky_rows import kuznetsky_rows
from moscow_blocks import moscow_blocks
from moscow_churches import moscow_churches
from moscow_corners import moscow_corners
from moscow_monastery import moscow_monastery
from moscow_sandunovsky import moscow_sandunovsky
from moscow_sanduny import moscow_sanduny
from moscow_square import moscow_square
from petrovskie_linii import petrovskie_linii
from teatralny_proezd import teatralny_proezd
from town_front import TownFront, balcony, column, cornice, dress, foot, lantern, read_house, row, step_out


def moscow_fronts():
    return [make().mark for make in (rozhdestvenka_8, rozhdestvenka_10)] + kuznetsky_fronts() + kuznetsky_rows() + moscow_blocks() + moscow_churches() + moscow_corners() + moscow_monastery() + moscow_sandunovsky() + moscow_sanduny() + moscow_square() + [teatralny_proezd(), petrovskie_linii().mark]


def rozhdestvenka_8():
    """New office house of about 2010: red granite below, pale stone above, a giant gate bay and two bays with balconies"""
    stone, granite = ('smoothStone', '#ead9c0'), '#a8847e'
    t = TownFront(15353129, 'Рождественка 8 с1', read_house(15353129), 10.6, 18.3, dict(wall=stone, yard='#dccfb8', trim=('smoothStone', '#eee2cd'), base=('smoothStone', granite), deep=('smoothStone', '#94706a'), band=('smoothStone', '#e9d9c0'), roof='#5b5f62', frame='#6e4a33', frameDark='#3a2a22', glassy='#39424c', dark='#1f1a19'))
    t.mark.window('strip', 'frameDark', [[1, 2, 1, 14, 'glass']], 'office', frame=.06, leaf=.04)
    t.mark.window('slot', 'frameDark', [[1, 4, 1, 1, 'glass']], 'office', frame=.06, leaf=.05)
    f = t.wall((65.06, -9.5), (64.19, 58.18))
    end, gate, bays = 65.3, 33, (10.2, 57)
    tall = [4.8, 16.5, 21.6, 26.8, 40, 46, 52]
    great = row(tall, .55, 5.8, 3.5, 'hallDark', dress=None)
    pairs = [u + s * 1.0 for u in tall for s in (-1, 1)] + [62]
    small = [row(pairs, y, y + h, 1.4, 'one', dress='ledge', width=.1, lift=.02) for y, h in ((8.35, 1.65), (11.75, 1.8), (15, 1.5))]
    low = [row([62.2], 2.9, 4.6, 1.3, 'one', width=.15), row([61.2], .1, 2.5, 1.1, 'door', width=.12, sill=False)]
    cuts = [0, bays[0] - 2.6, bays[0] + 2.6, gate - 3.9, gate + 3.9, bays[1] - 2.6, bays[1] + 2.6, end]
    for a, b in zip(cuts[::2], cuts[1::2]):
        inside = [dict(r, at=[u for u in r['at'] if a < u < b]) for r in (great, *small, *low)]
        dress(f, [(foot, 6.1, 'base', .68, a, b), (6.1, 18.3, 'wall', None, a, b)], inside, reveal=.28)
    for u in tall:
        f.surround([u, 3.5, .55, 5.8, None, .0], .3, .1, 'band', foot=False)
        f.box(u - 2.05, u + 2.05, .15, .55, 0, .12, 'band')
        # the panes of these windows have round upper corners
        for s in (-1, 1): f.add('prism', outline=[[u + s * 1.75, 5.8], [u + s * 1.0, 5.8], [u + s * 1.4, 5.69], [u + s * 1.64, 5.43], [u + s * 1.75, 5.05]][::-s], d=[-.24, .02], finish='band')
    for a, b in zip(cuts[::2], cuts[1::2]):
        red_cornice(f, a, b, 0)
        cornice(f, a, b, 17.5, .85, .8, pitch=.62)
        f.box(a, b, 18.3, 19.6, -1.1, -1, 'glassy')
        f.add('window', rect=[a, b, 18.35, 19.5], d=-.95, style='slot')
        f.box(a, b, 19.5, 19.75, -1.3, -.7, 'trim')
        for m in spread(a, b, max(round((b - a) / 5), 1)): f.box(m - .5, m + .5, 18.3, 19.95, -1.2, -.25, 'trim')
    for m in bays: balcony_bay(f, m)
    gate_bay(f, gate)
    f.add('window', rect=[end, 67.68, 0, 18.3], d=-.1, style='strip')
    f.box(end - .04, end, foot, 18.3, -.2, 0, 'wall')
    for u in (7.15, 13.4, 19.05, 24.2, 29.4, 36.9, 43, 49, 54.2): lantern(f, u, 3.9)
    t.close(dict(rows=[1, 4.6, 8.2, 11.7, 15], pitch=3.1, w=1.5, h=1.9), slope=.28, cap=2.2)
    return t


def red_cornice(f, a, b, d):
    f.ledge(a, b, belt(6.05, .28, .2, d), 'deep', wrap=.2, d=d)
    f.box(a, b, 6.33, 6.95, d, d + .06, 'band')
    f.ledge(a, b, [[d, 6.95], [d + .12, 7], [d + .12, 7.12], [d + .24, 7.2], [d + .24, 7.36], [d + .36, 7.44], [d + .36, 7.6], [d, 7.7]], 'deep', wrap=.36, d=d)


def balcony_bay(f, m):
    """Bay with an arched niche below, three balconies on iron rails and a low tower"""
    d, a, b = .2, m - 2.6, m + 2.6
    niche = [[m - 1.6, .0], [m + 1.6, .0], *arch([m - 1.6, m + 1.6, .1, 5.7], 1.6)[2:]]
    f.add('wall', outline=f.corners(a, b, foot, 7), holes=[niche], reveal=1.5, d=d, finish='base')
    f.box(m - 1.6, m + 1.6, 0, 5.7, -1.1, -.95, 'deep')
    f.add('window', rect=[m - .75, m + .75, .05, 2.5], d=-.93, style='glassDoor')
    f.add('window', rect=[m - .8, m + .8, 3.6, 5.5], d=-.93, style='pairDark')
    f.box(m - 1.75, m + 1.75, 2.75, 3.95, d - .5, d + .35, 'band')
    f.box(m - 1.85, m + 1.85, 3.9, 4.05, d - .5, d + .45, 'band')
    f.surround([m, 3.2, 0, 5.7, None, 1.6], .3, .08, 'base', d, foot=False)
    step_out(f, a, b, foot, 7.6, d, 'base')
    step_out(f, a, b, 7.6, 18.3, d, 'wall')
    red_cornice(f, a, b, d)
    rows = [row([m], y, y + h, 1.25, 'pair', dress=None) for y, h in ((8.0, 2.1), (11.4, 2.2), (14.8, 1.9))] + [row([m - 1.35, m + 1.35], y, y + h, .7, 'one', dress=None) for y, h in ((8.0, 2.1), (11.4, 2.2), (14.8, 1.9))]
    dress(f, [(7, 18.3, 'wall', None, a, b)], rows, d=d)
    for s in (-1, 1):
        f.pilaster(m + s * 2.2, .55, 7.7, 16.9, .16, 'trim', d)
        f.box(m + s * 2.2 - .38, m + s * 2.2 + .38, 16.9, 17.4, d, d + .28, 'trim')
        f.box(m + s * .84 - .1, m + s * .84 + .1, 7.9, 16.8, d, d + .1, 'trim')
    for y in (11.3, 14.7): balcony(f, m, 3.5, y, .5, d, 'trim', brackets=True)
    cornice(f, a, b, 17.4, .95, .8, pitch=.6, d=d)
    tower(f, a + .1, b - .1, 18.3, 22.3, d - .3, 4.5)


def tower(f, a, b, y0, y1, d, deep):
    """Square block over the eaves with a dark slot and a heavy cornice"""
    f.box(a, b, y0, y1 - .6, d - deep, d, 'wall')
    f.add('window', rect=[a + .7, b - .7, y1 - 2.1, y1 - 1.1], d=d + .01, style='slot')
    f.surround([(a + b) / 2, b - a - 1.4, y1 - 2.1, y1 - 1.1, None, 0], .15, .1, 'trim', d)
    f.ledge(a, b, crown(y1 - .6, .6, .5, d), 'trim', wrap=deep, d=d)
    f.box(a - .45, b + .45, y1 - .02, y1 + .08, d - deep, d + .45, 'roof')


def gate_bay(f, m):
    """Deep gate with a splayed lintel, above it round balconies between two giant columns under an arch"""
    d, a, b = .25, m - 3.9, m + 3.9
    f.add('wall', outline=f.corners(a, b, foot, 7), holes=[arch([m - 2, m + 2, foot + .1, 5.1], 0)], reveal=5, d=d, finish='base')
    f.box(m - 2, m + 2, foot, 5.2, -4.6, -4.4, 'dark')
    f.add('window', rect=[m - 1.9, m + 1.9, -.4, 4.4], d=-4.38, style='gate')
    for k in range(-2, 3):
        f.add('prism', outline=[[m + k * .55 - .25, 5.12], [m + k * .55 + .25, 5.12], [m + k * .78 + .36, 6.05], [m + k * .78 - .36, 6.05]], d=[d, d + .09], finish='base')
    step_out(f, a, b, foot, 7.6, d, 'base')
    step_out(f, a, b, 7.6, 18.3, d, 'wall')
    red_cornice(f, a, b, d)
    opening = arch([m - 1.9, m + 1.9, 7.75, 17.4], 1.9)
    f.add('wall', outline=f.corners(a, b, 7, 18.3), holes=[opening], reveal=1.5, d=d, finish='wall')
    f.box(m - 1.9, m + 1.9, 7.7, 17.4, -1.1, -.95, 'wall')
    for y, h in ((7.95, 2.4), (11.35, 2.4), (14.75, 1.9)):
        f.add('window', rect=[m - 1.3, m + 1.3, y, y + h], d=-.93, style='tripleDark')
    for y in (11.2, 14.6):
        bow = [[m + math.cos(k / 10 * math.pi) * 1.85, .05 + math.sin(k / 10 * math.pi) * .95] for k in range(11)]
        f.add('slab', outline=bow, y=[y - .25, y], finish='trim')
        f.add('bar', path=[[u, y + .95, o] for u, o in bow], radius=.035, sides=6, finish='iron')
        for k in range(1, 20):
            u, o = m + math.cos(k / 20 * math.pi) * 1.82, .05 + math.sin(k / 20 * math.pi) * .92
            f.add('bar', path=[[u, y, o], [u, y + .95, o]], radius=.012, sides=4, finish='iron')
    for s in (-1, 1):
        for o in (2.45, 3.45):
            f.box(m + s * o - .52, m + s * o + .52, 7.6, 8.5, d, d + 1.05, 'trim')
            column(f, m + s * o, 8.5, 16.6, .38, d + .52, 'trim')
    for s in (-1, 1): f.box(m + s * 2.95 - 1.1, m + s * 2.95 + 1.1, 16.6, 17.4, d, d + 1.05, 'trim')
    f.surround([m, 3.8, 7.75, 17.4, None, 1.9], .3, .12, 'trim', d, foot=False)
    cornice(f, a, b, 17.5, .95, 1.1, pitch=.6, d=d + .1)
    tower(f, a + .2, b - .2, 18.3, 24, d - .2, 5.5)


def rozhdestvenka_10():
    """Three storeys of the 1870s, whitewashed over a red ground floor, with a row of little piers below the first floor"""
    t = TownFront(15353128, 'Рождественка 10/2', read_house(15353128), 11.9, 13.3, dict(wall='#e4e0d3', yard='#e6d6a4', trim='#f1eee6', base=('limePlaster', '#bd8b7c'), plinth='#77716a', roof='#73797a', frame='#f2f1ec', door='#3b2a22', red='#bd8b7c'))
    f = t.wall((65.9, -32.37), (65.06, -9.5))
    at = [1.28 + 2.54 * k for k in range(9)]
    white_rows(f, 22.89, at, [row(at[:7], .75, 2.85, 1.15, 'two', dress=None), row([at[7]], .05, 2.9, 1.2, 'door', dress=None)], (.3, 22.6))
    m = at[8] - .2
    f.add('window', rect=[m - .62, m + .62, .05, 2.5], d=.03, style='door')
    f.ledge(m - 1, m + 1, belt(2.75, .2, .5), 'trim', wrap=.5)
    bow = [[m + math.cos(k / 10 * math.pi) * 1.05, 2.95 + math.sin(k / 10 * math.pi) * .72] for k in range(11)]
    f.add('prism', outline=bow, d=[0, .5], finish='trim')
    for s in (-1, 1): f.add('prism', outline=[[m + s * .85 - .1, 2.75], [m + s * .85 - .1, 2.2], [m + s * .85 + .1, 2.2], [m + s * .85 + .1, 2.75]], d=[0, .35], finish='trim')
    # attic with a large shield and scrolls between iron rails
    c = 11.4
    f.add('prism', outline=[[c - 3.2, 13.9], [c + 3.2, 13.9], [c + 3.2, 14.5], [c + 1.9, 14.6], [c + 1.6, 15.5], [c + .8, 16.2], [c, 16.45], [c - .8, 16.2], [c - 1.6, 15.5], [c - 1.9, 14.6], [c - 3.2, 14.5]], d=[-.25, .1], finish='trim')
    f.add('ball', at=[c, 15.2, .1], size=[.55, .75, .2], finish='trim')
    for s in (-1, 1):
        f.spiral(c + s * 1.05, 15.1, .5, s, .1, 'trim', .12)
        f.spiral(c + s * 2.2, 14.35, .3, -s, .1, 'trim', .1)
        f.swag(c + s * .5, c + s * 1.5, 15.9, .3, .14, .11, 'trim')
    for a, b in ((.4, c - 3.3), (c + 3.3, 22.5)): f.add('railing', **{'from': [a, 13.95, 0], 'to': [b, 13.95, 0]}, height=.75, count=round((b - a) / .3), pattern='curls', finish='iron')
    g = t.wall((115.08, -28.46), (65.9, -32.37))
    far = 49.33
    axes = [far - 1.3 - 2.46 * k for k in range(20) if far - 1.3 - 2.46 * k > 1]
    white_rows(g, far, axes, [row([u for u in axes if u > 20], 1.9, 3.1, 1.0, 'pair', dress=None)], (.3, 16.6, 33, 49))
    t.close(dict(rows=[1.2, 5.3, 10.2], pitch=3, w=1.1, h=1.9), slope=.3)
    return t


def white_rows(f, end, at, low, pipes):
    first, second = row(at, 5.2, 7.65, 1.2, 'tee', dress='ledge', width=.14, lift=.22, sill=False), row(at, 10.15, 12.1, 1.15, 'tee', dress='flat', width=.13)
    dress(f, [(foot, 3.7, 'base', None, 0, end), (3.7, 13.3, 'wall', None, 0, end)], [*low, first, second], reveal=.22)
    f.box(0, end, foot, .35, 0, .07, 'plinth')
    f.ledge(0, end, belt(3.65, .28, .2), 'trim')
    f.box(0, end, 3.95, 4.75, 0, .03, 'red')
    f.ledge(0, end, belt(4.75, .3, .22), 'trim')
    for u in [a + s for a in at for s in (-.72, .72)]: f.box(u - .17, u + .17, 3.95, 4.75, 0, .14, 'trim')
    for a, b in zip(at, at[1:]):
        m = (a + b) / 2
        f.box(m - .2, m + .2, 5.3, 7.9, 0, .05, 'trim')
        f.add('garland', path=[[m, 7.6], [m, 6.5]], d=.07, radius=[.05, .09, .03], finish='trim')
    f.ledge(0, end, belt(8.75, .16, .12), 'trim')
    f.box(0, end, 8.9, 9.5, 0, .05, 'trim')
    f.ledge(0, end, belt(9.5, .22, .18), 'trim')
    f.ledge(0, end, belt(12.45, .14, .1), 'trim')
    cornice(f, 0, end, 13, .75, .6, pitch=.62)
    for u in pipes: f.pipe(u, .2, 13, 'pipe', .17)
