"""The avenue overpass and the tram bridge beside it: raised ground, walkable decks and the walls that carry them. Heights are estimates from photos; the avenue from 548904689620181 and 509375963537610."""
import math
import numpy as np
import shapely
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

deck_top, tram_top = 11.3, 11.0
# the ground keeps its natural level between these lines, where the decks take over
north_end, south_end = 250.0, 345.0
cos_road = .9126
road_half, edge_half = 14.3, 17.75 # metres square to the avenue: end of the carriageways, end of the pavements
removed_stairs = 444071746 # mapped, but photo 548904689620181 shows only a grass bank and the wing wall there
ramp = 190.0 # metres over which the avenue climbs
lane_start = 222.0
wall_length = 26.0 # the white wing walls run out in the bank after this distance
# the west stairs run down between the wing wall and a wall of their own with a solid parapet (photos 5844944695547457, 526391285267001); their width is a guess
stairs = {444071743: [(-124.59, 257.8), (-133.39, 238.0)], 358536192: [(80.4, 214.6), (69.3, 217.95)]}
stair_half = {444071743: 2.0, 358536192: 1.4}
stair_landing = 3.4 # level end of the west stairs, open to the pavement
# feet of the grass banks beside the avenue: along the pavement of the side street and round the corner to the street under the bridge
bank_feet = {1: LineString([(-161, 60), (-121.3, 150), (-93.3, 205), (-75.9, 239.2), (-74.6, 247.5), (-75.4, 254.4), (-82, 256.4), (-110, 256.4)]),
             -1: LineString([(-225.8, 60), (-148.3, 232), (-143.7, 240.5), (-138.6, 248.6), (-133.4, 254), (-127, 257.4), (-123, 258)])}
bank_areas = {side: Polygon([(-104.3 - 195 * .448, 60), *foot.coords, (-104.3, 254.9)]) for side, foot in bank_feet.items()}
shoulder = .7 # grass at pavement height before a bank falls

# the tram climbs steadily from the crossing: OSM says 3.8 %, and heights measured in photos 1189469868131800, 234483818539290 and 853622735278528 agree within half a metre
# the foot of the green fence stands at 7.6, 8.1, 8.4 and 8.6 m at z 118, 125, 133 and 141 (412566006862378 and 571439474014261)
tram_start, tram_climb, tram_foot = 91.0, .0275, 7.15   # the climb to the bridge, extended back to the crossing, would start at tram_foot
crossing_climb = .04   # from the crossing up to that line
# the middle between both tracks behind the bridge, where they turn to the west
tram_curve = [(69.1, 304), (68.9, 308.5), (68.4, 312.5), (67.4, 316.5), (66, 320.5), (64, 324.8), (61.2, 329), (57.5, 332.8), (53, 335.8), (47.5, 337.2)]
# the middle between both tracks on the bank behind the bridge, down to the street under the avenue
tram_west = [(41, 337.2), (33.6, 336.6), (28, 335.8), (23.8, 335.17), (12.7, 333.5), (2, 331.94), (-8.5, 330.4), (-16, 329.4), (-24, 328.5), (-31, 327.9), (-40, 327.6), (-58, 327.25)]
# The surface model of 30 m cells holds this bank (4 to 5 m above the ground at x 5 to 50), but the filter against roofs and crowns in bake-area.py takes it away with them.
# Photos 269084584951006 and 484264066220152 show the bed at the height of the deck behind the bridge, 541575613529409 and 792940844728051 a grass bank of 1 to 2 m beside the street at x -35.
# The rails cannot be steeper than about 6 %, so they already sink on the last metres of the bridge; the exact slope is a guess
descent_start, crest, sag = 304, 40.0, 20.0 # z on the bridge, and metres over which the slope begins and ends; it begins slowly, because the inner track of the bend is shorter
# metres square to the tracks, west is negative; by z: middle of the footway (OSM 100649064), foot of the east slope at the kerb, foot of the west slope
footway_offsets = [(91, 4.3), (205, 4.4), (215, 4.5), (227, 5.1), (239, 6.0), (249, 5.5), (300, 5.5), (310, 6.0), (337, 6.0)]
east_foot = [(91, 7.2), (110, 8.6), (122, 9.1), (140, 11.3), (165, 12.4), (185, 13.1), (196, 13.3), (210, 13.2), (212, 13.4), (218, 15), (250, 15)]
west_foot = [(91, 6.2), (125, 9.5), (165, 12.5), (212, 17.5), (225, 20), (250, 22)]
footway_half, slab_half, west_crown = 1.15, 2.9, 4.9
ballast_start = 222.0 # the concrete slabs end here (photo 736605917006496)
deck_west, walkway_west = 4.7, 3.25

def ease(v):
    v = min(max(v, 0), 1)
    return v * v * (3 - 2 * v)
def middle_of_avenue(z): return -104.3 + (z - 254.9) * (.448 if z < 254.9 else .466)
def tram_middle(z): return float(np.interp(z, [91, 214, 229, 236, 254, 304, 312, 320, 328, 335], [7, 62.2, 68.1, 69.35, 69, 69.3, 68.3, 66.2, 60.4, 47]))
tram_axis = LineString([(tram_middle(z), z) for z in (tram_start, 214, 229, 236, 254)] + tram_curve + tram_west)
bridge_length = tram_axis.project(Point(tram_curve[-1])) # metres along the tram line to the west end of the bridge
# by x: edge of the level top of the west bank on the side of the footway, and the feet of its slopes on the side of the railway and on the other one; the feet are guesses
west_top = [(-40, 4.6), (0, 5.2), (30, 6.2), (36, 7.7)]
west_feet = {-1: [(-58, 6), (-30, 8), (0, 12), (37, 17)], 1: [(-58, 6), (-30, 10), (0, 15), (37, 22)]}
# room for the west bank: the railway in the north, the wall beside the garages and the kerb of the street
west_room = Polygon([(-62, 319), (62, 319), (83.3, 323.4), (54, 347.7), (40.7, 349.1), (41.6, 359), (10, 366), (-5.5, 367), (-12.84, 351.49), (-16.07, 345.59), (-19.22, 341.64), (-22.94, 338.68), (-28.54, 336.2), (-35.06, 334.18), (-40.6, 333.22), (-46.46, 332.53), (-62, 333)])
# slabs from the kerb of the avenue to the grass, about 4 m wide in the panoramas 481894006423400, 497061368281801 and 1807465222789304
avenue_pavement = Polygon([(middle_of_avenue(z) + off / cos_road, z) for off, zs in ((road_half, (60, north_end)), (edge_half + .4, (north_end, 60))) for z in zs])
def edge_drop(distance): return (deck_top - 3.6) * (1 - ease(distance / wall_length))

def avenue_rise(x, z, ground):
    """The raised road; beside it the ground hides under the pavement as low as the bank behind the edge"""
    if north_end < z < south_end: return 0
    distance = (north_end - z if z <= north_end else z - south_end) / cos_road
    full = (deck_top - ground) * (1 - ease(distance / ramp))
    off = (x - middle_of_avenue(z)) * cos_road
    if abs(off) <= road_half + .3: return full
    if z < south_end: return bank_top(z, ground, math.copysign(1, off)) if abs(off) <= edge_half + shoulder else 0
    return full - edge_drop(distance) - max(abs(off) - edge_half, 0) / 1.6

def bank_top(z, ground, side):
    """Height of a grass bank beside the avenue at its upper edge; near the bridge it falls and shows the wing wall, or the wall of the west stairs"""
    distance = max(north_end - z, 0) / cos_road
    full = (deck_top - ground) * (1 - ease(distance / ramp))
    if side > 0: return max(full - edge_drop(distance), 0)
    (_, foot), (_, head) = stairs[444071743]
    level = (deck_top - ground) * (1 - ease((north_end - head) / cos_road / ramp)) if z > head else full
    climb = level * (1 - max(z - head - stair_landing * cos_road, 0) / (foot - head - stair_landing * cos_road))
    return max(climb - ease((z - head + 5) / 6) * (.3 + ease(climb / 3)), 0)

def slope(v, bend=.15):
    """Share of the drop after a share of the way down a bank: straight, with a rounded shoulder and foot"""
    v = min(max(v, 0), 1)
    if v > .5: return 1 - slope(1 - v, bend)
    return (v * v / 2 / bend if v < bend else v - bend / 2) / (1 - bend)

def avenue_bank(x, z, ground):
    """The grass bank beside the avenue: one smooth slope from the pavement, or from the west stairs, down to its foot"""
    off = (x - middle_of_avenue(z)) * cos_road; side = 1 if off > 0 else -1; p = Point(x, z)
    if not bank_areas[side].contains(p): return 0
    stair_edge = 2 * stair_half[444071743] * ease((z - 235) / 3) if side < 0 else 0
    beyond = max(abs(off) - edge_half - shoulder - stair_edge, 0)
    return bank_top(z, ground, side) * (1 - slope(beyond / (beyond + bank_feet[side].distance(p)), .25))

def table(rows, v): return float(np.interp(v, *zip(*rows)))

def beside_tram(x, z):
    """Metres along the tram line, metres square to it with east positive, and the z of the nearest point on it"""
    p = Point(x, z); s = tram_axis.project(p); q = tram_axis.interpolate(s); ahead = tram_axis.interpolate(min(s + .5, tram_axis.length)); behind = tram_axis.interpolate(max(s - .5, 0))
    side = (x - q.x) * (ahead.y - behind.y) - (z - q.y) * (ahead.x - behind.x)
    return s, math.copysign(q.distance(p), side), q.y

def tram_height(s, ground_at):
    """Height of the rails after s metres: a steady climb from the crossing, a little flatter up to the bridge, and one even slope from its bend down to the street in the west"""
    return min(ground_at(*tram_axis.coords[0]) + .03 + s * crossing_climb, tram_foot + s * tram_climb, tram_top - descent(s, tram_top - .07 - ground_at(*tram_axis.coords[-1])))

def descent(s, drop):
    """Metres that the rails have sunk after s metres, with a rounded start and end"""
    first = station(descent_start); whole = tram_axis.length - first; at = min(max(s - first, 0), whole)
    begun = min(at, crest) ** 2 / 2 / crest + max(at - crest, 0); ended = max(at - whole + sag, 0) ** 2 / 2 / sag
    return drop / (whole - (crest + sag) / 2) * (begun - ended)

def bank_cut(last=215):
    """Ground that the tram bank takes from the mapped asphalt, so that its foot meets a straight kerb"""
    zs = np.arange(113, last + 1, 3).tolist()
    return Polygon([tram_spot(station(z), 0) for z in zs] + [tram_spot(station(z), table(east_foot, z)) for z in zs[::-1]])

def crown_east(z): return table(footway_offsets, z) + footway_half + .6

def tram_rise(x, z, ground_at, road):
    """The bank under the tram and its rounded end beside the abutment"""
    s, off, near_z = beside_tram(x, z)
    if near_z <= tram_start or z > 262: return 0
    ground = ground_at(x, z)
    if z > 251.8 and -deck_west - .3 < off < 7.3: return max(apron_height(z), 0)
    edge, foot = (crown_east(near_z), table(east_foot, near_z)) if off > 0 else (west_crown, table(west_foot, near_z))
    beyond, left = abs(off) - edge, foot - abs(off)
    # the slope ends before the kerb, so that kerb and carriageway stay flat
    if off > 0 and near_z < 216: left = min(left, road.distance(Point(x, z)) - .3)
    full = max(tram_height(s, ground_at) - .07 - ground, 0) * (1 - slope(beyond / max(beyond + left, .01) if left > 0 else 1, .25))
    return full * (1 - slope((z - north_end + 1) / 11))

def west_rise(x, z, ground_at):
    """The bank that carries the tram from the bridge down to the street in the west, with its rounded end under the bridge"""
    p = Point(x, z)
    if not west_room.contains(p): return 0
    s, off, _ = beside_tram(x, z)
    if s < bridge_length - 12 or s >= tram_axis.length: return 0
    side = 1 if off > 0 else -1; at = tram_axis.interpolate(s).x
    edge = table(west_top, at) if off > 0 else west_crown
    beyond, left = abs(off) - edge, min(table(west_feet[side], at) - abs(off), west_room.exterior.distance(p) - .3)
    full = max(tram_height(s, ground_at) - .07 - ground_at(x, z), 0) * ease((tram_axis.length - s) / 8)
    return full * (1 - slope(beyond / max(beyond + left, .01) if left > 0 else 1, .25)) * (1 - slope((bridge_length + .4 - s) / 11))

def apron_height(z): return 2.6 * (1 - (z - 253.4) / 4.4)

def side_road(line):
    """The road below the tram bank, moved up to 3.2 m east: the photos show several metres of slope between its kerb and the footway above, and their positions lie further east than the map; from z 120 on both kerbs lie another 1.9 m east (412566006862378, 571439474014261)"""
    return LineString([(x + (3.2 * ease((z - 92) / 16) + 1.9 * ease((z - 120) / 20)) * (1 - ease((z - 196) / 14)), z) for x, z in shapely.segmentize(line, 4).coords])

def stair_runs(ground_at):
    """Middle line, foot and head height of every flight of stairs"""
    runs = []
    for way, points in stairs.items():
        (fx, fz), (hx, hz) = points[0], points[-1]
        middle = middle_of_avenue(hz); under = ground_at(middle, hz)
        head = tram_height(beside_tram(hx, hz)[0], ground_at) + .06 if way == 358536192 else under + avenue_rise(middle, hz, under) + .13
        runs.append((LineString(points), ground_at(fx, fz) + (.05 if way == 358536192 else .13), head))
    return runs

def climbed(line, s):
    """Share of the height reached after s metres; the avenue stairs end in a level landing where they cross the wing wall"""
    return min(s / (line.length - (stair_landing if line.length > 15 else 0)), 1)

def stair_line(offset, first=0, last=None):
    """Points along the west stairs, metres east of their middle, between two distances from the foot"""
    line = LineString(stairs[444071743]).offset_curve(offset)
    return [[round(v, 2) for v in line.interpolate(s).coords[0]] for s in np.linspace(first, line.length if last is None else last, 9).tolist()]

def rise_grid(ground_at, drive):
    """Height added to the terrain by the banks of both bridges"""
    step, x0, x1, z0, z1 = 1.25, -240, 120, 60, 540
    xs, zs = np.arange(x0, x1 + .1, step).tolist(), np.arange(z0, z1 + .1, step).tolist()
    road = drive.intersection(box(0, 60, 120, 230))
    _, (line, low, high) = stair_runs(ground_at)
    def rise(x, z):
        if z > 262 and (west := west_rise(x, z, ground_at)) > 0: return round(west, 2)
        ground = ground_at(x, z); is_beside = z < 259 and abs(x - middle_of_avenue(z)) * cos_road > edge_half
        if x < -20: return round(max(avenue_bank(x, z, ground) if is_beside else avenue_rise(x, z, ground), 0), 2)
        best = max(tram_rise(x, z, ground_at, road), 0); p = Point(x, z)
        # the bank stays just below the steel stairs over their whole width and one cell of the grid beyond
        if best > 0 and line.distance(p) < stair_half[358536192] + step:
            s = line.project(p); gap = .2 + .15 * ease((line.length - s) / 2)
            best = min(best, max(low + (high - low) * climbed(line, s) - gap - ground, 0))
        return round(best, 2)
    return dict(x=x0, z=z0, step=step, columns=len(xs), rows=len(zs), fine=[-190, 95, 85, 265], heights=[rise(x, z) for z in zs for x in xs])

def section(middle, z, west, east, y): return [round(v, 2) for v in (middle + west, z, middle + east, z, y)]

def stair_sections(line, half, low, high):
    """Cross-sections of a flight of stairs, square to its middle line"""
    corners = [*(line.project(Point(p)) for p in line.coords), max(line.length - stair_landing, 0)]; sections = []
    for s in sorted({*np.linspace(0, line.length, round(line.length / 2) + 1).tolist(), *corners}):
        a, b, p = line.interpolate(max(s - .4, 0)), line.interpolate(min(s + .4, line.length)), line.interpolate(s)
        d = math.hypot(b.x - a.x, b.y - a.y); nx, nz = (b.y - a.y) / d * half, -(b.x - a.x) / d * half
        sections.append([round(v, 2) for v in (p.x + nx, p.y + nz, p.x - nx, p.y - nz, low + (high - low) * climbed(line, s))])
    return sections

def avenue_top(z, ground_at):
    middle = middle_of_avenue(z); under = ground_at(middle, z)
    if north_end < z < south_end: return deck_top
    return under + avenue_rise(middle, z, under)

def decks(ground_at):
    """Surfaces to walk on above the ground, as cross-sections [x, z, x, z, height] from one edge to the other"""
    west, east = -edge_half / cos_road, edge_half / cos_road
    found = [dict(kind='avenue', thickness=1.7, sections=[section(middle_of_avenue(z), z, west, east, deck_top + .02) for z in [248.4, 254.9, *range(265, 342, 11), 346.4]])]
    for side in (-1, 1):
        edges = sorted((side * road_half / cos_road, side * edge_half / cos_road))
        found.append(dict(kind='wing', thickness=.3, sections=[section(middle_of_avenue(z), z, *edges, avenue_top(z, ground_at) + .14) for z in [*np.linspace(north_end - (wall_length + 3) * cos_road, 248.4, 9).tolist(), 254.9, 300, 346.4]]))
        # the terrain grid is too coarse for the drop behind the wing wall, so the outer lane beside it gets its own surface
        lane = sorted((side * 12.4 / cos_road, side * (road_half + .05) / cos_road))
        found.append(dict(kind='lane', thickness=.3, sections=[section(middle_of_avenue(z), z, *lane, avenue_top(z, ground_at) + .03) for z in np.linspace(lane_start, 248.45, 9).tolist()]))
    found += tram_surfaces(ground_at)
    # smooth concrete in front of the abutment of the tram bridge
    found.append(dict(kind='apron', thickness=.3, sections=[[64.3, z, 75.8, z, round(ground_at(70, z) + apron_height(z) + .06, 2)] for z in (253.4, 255.6, 257.7)]))
    return found + [dict(kind='stairs', thickness=.4, sections=stair_sections(line, stair_half[way], low, high), **(dict(look='steel') if way == 358536192 else {})) for way, (line, low, high) in zip(stairs, stair_runs(ground_at))]

def tram_surfaces(ground_at):
    """The tram bridge with its raised walkways, and the bed of the tracks and the footway on the bank before it"""
    end = bridge_length; bank_end = tram_axis.length - 12; steps = tram_axis.project(Point(36, 336.8)); start, ballast, bridge, foot = (station(z) for z in (96, ballast_start, 248.4, 247.6))
    def footway(z, side): return table(footway_offsets, z) + side * footway_half
    def deck_east(z): return footway(z, 1) + .25
    def ribbon(kind, first, last, west, east, lift, thickness): return tram_ribbon(ground_at, kind, first, last, west, east, lift, thickness)
    bed = ribbon('ballast', end, bank_end, lambda z: -slab_half - .3, lambda z: slab_half + .3, -.03, .35)
    # its end meets the ground, where the rails run on without a step
    bed['sections'][-1][4] = round(bed['sections'][-1][4] - .04, 3)
    return [ribbon('tram', bridge, end, lambda z: -deck_west, deck_east, -.06, 1.3),
            ribbon('slabs', start, ballast, lambda z: -slab_half, lambda z: slab_half, 0, .3),
            ribbon('ballast', start, ballast, lambda z: -slab_half - .6, lambda z: -slab_half, -.03, .3),
            ribbon('ballast', ballast, bridge, lambda z: -slab_half - .3, lambda z: slab_half + .3, -.03, .35),
            ribbon('ballast', bridge, end, lambda z: -walkway_west, lambda z: footway(z, -1) + .02, -.03, .06),
            bed,
            # photo 484264066220152: the footway goes on to the wooden steps (OSM 540213621 and 248890898)
            ribbon('path', end + .8, steps, lambda z: footway(z, -1), lambda z: footway(z, 1), .06, .35),
            ribbon('path', start, foot, lambda z: footway(z, -1), lambda z: footway(z, 1), .06, .35),
            ribbon('walkway', foot, end + .8, lambda z: footway(z, -1), deck_east, .15, .25),
            ribbon('walkway', bridge, end, lambda z: -deck_west, lambda z: -walkway_west, .15, .25)]

def tram_ribbon(ground_at, kind, first, last, west, east, lift, thickness):
    """A strip along the tram line between two offsets that depend on z"""
    corners = [s for s in (tram_axis.project(Point(p)) for p in tram_axis.coords) if first < s < last]
    stations = sorted({round(s, 2) for s in [*np.linspace(first, last, max(round((last - first) / 5), 1) + 1).tolist(), *corners]})
    sections = []
    for s in stations:
        z = tram_axis.interpolate(s).y
        sections.append([round(v, 2) for v in (*tram_spot(s, west(z)), *tram_spot(s, east(z)))] + [round(tram_height(s, ground_at) + lift, 3)])
    return dict(kind=kind, thickness=thickness, sections=sections)

def tram_spot(s, offset):
    """Point beside the tram line; directions blend over a few metres so that strips stay smooth in bends"""
    a, b, p = tram_axis.interpolate(max(s - 2.5, 0)), tram_axis.interpolate(min(s + 2.5, tram_axis.length)), tram_axis.interpolate(s)
    d = math.hypot(b.x - a.x, b.y - a.y)
    return p.x + (b.y - a.y) / d * offset, p.y - (b.x - a.x) / d * offset

def station(z):
    """Metres along the tram line at a z before the bend behind the bridge"""
    return tram_axis.project(Point(tram_middle(z), z))

def tram_line(offset, first, last, gap=6):
    """Points beside the tram line between two stations; the offset is a number or depends on z"""
    stations = np.linspace(first, last, max(round((last - first) / gap), 1) + 1).tolist()
    return [[round(v, 2) for v in tram_spot(s, offset(tram_axis.interpolate(s).y) if callable(offset) else offset)] for s in stations]

def tram_parts(rails, high_rails):
    """Tracks as (1 on a bridge, line, kind). The map starts the tram bridge at its abutment, 5 m inside the drawn deck, where the drawn bank already falls; here the tracks change to the bridge where the deck begins"""
    over = box(30, 248.8, 110, 256)
    return [(0, l.difference(over) if k == 'tram' else l, k) for l, k in rails] + [(1, l.intersection(over), k) for l, k in rails if k == 'tram' and l.intersects(over)] + [(1, l, k) for l, k in high_rails]

def outline(deck):
    return Polygon([s[:2] for s in deck['sections']] + [s[2:4] for s in deck['sections']][::-1]).buffer(0)

def masonry(ground_at):
    """White walls as points [x, z, foot, top]: the abutments of both bridges and the wing walls of the avenue"""
    def flat(z, west, east, top): return [[round(x, 2), z, round(ground_at(x, z) - .5, 2), round(top, 2)] for x in np.linspace(west, east, 6).tolist()]
    walls = [flat(z, middle_of_avenue(z) - 19.7, middle_of_avenue(z) + 19.7, deck_top - 1.55) for z in (253.4, 342.2)] + [flat(253.3, 64.4, 75.7, tram_top - 1.2), west_abutment(ground_at)]
    for side in (-1, 1):
        rows = []
        for z in np.linspace(253.4, north_end - (wall_length + 2) * cos_road, 12).tolist():
            x = middle_of_avenue(z) + side * edge_half / cos_road; top = avenue_top(min(z, north_end), ground_at)
            foot = ground_at(x, z) if z > north_end else top - edge_drop((north_end - z) / cos_road)
            rows.append([round(v, 2) for v in (x, z, foot - .6, top + .12)])
        walls.append(rows)
    return walls + [stair_wall(ground_at)]

def west_abutment(ground_at):
    """The wall inside the west end of the tram bridge, square to the tracks"""
    s = bridge_length - 4.9; top = tram_height(s, ground_at) - 1.2
    return [[round(v, 2) for v in (x, z, ground_at(x, z) - .5, top)] for x, z in (tram_spot(s, offset) for offset in np.linspace(-4.6, 7.1, 6).tolist())]

def stair_wall(ground_at):
    """The wall on the open side of the west stairs and across the end of their landing"""
    line, low, high = stair_runs(ground_at)[0]; edge = line.offset_curve(-stair_half[444071743] + .12); rows = []
    for s in np.linspace(0, line.length, 9).tolist() + [line.length - stair_landing]:
        p = edge.interpolate(s); height = low + (high - low) * climbed(line, s)
        rows.append((s, [p.x, p.y, max(ground_at(p.x, p.y) - .5, height - 3.2), height + .1]))
    rows = [row for _, row in sorted(rows)]; x, z, foot, top = rows[-1]
    return [[round(v, 2) for v in row] for row in [*rows, [x + (2 * stair_half[444071743] - .3) / cos_road, z + .01, foot, top]]]

def columns(ground_at):
    """White columns under the bridges [x, z, half width, 1 square or 2 eight-sided with a wide capital, top]"""
    found = []
    for row, z in enumerate((273.4, 280.8, 299.8, 311, 320)):
        middle = middle_of_avenue(z)
        found += [[round(middle + x, 2), z, .45, int(k in (0, 8) or row > 1), deck_top - 1.7] for k, x in enumerate(np.linspace(-17.6, 17.6, 9).tolist())]
        found += [[round(tram_middle(z) + x, 2), z, .55, 2, round(tram_height(station(z), ground_at) - 1.3, 2)] for x in (-3, 4.8)]
    return found

def lane_marks():
    """Lane lines on the avenue deck: [x, z, direction x, direction z, length, width]"""
    marks = []
    for side in (-1, 1):
        for k in range(5):
            edge = k in (0, 4); length, period = (3.05, 3) if edge else (3, 12)
            for z in np.arange(lane_start + 1.6 if k == 4 else 249 + (0 if edge else 5), 345, period * .9064).tolist():
                marks.append([round(middle_of_avenue(z) + side * (1.55 + k * 3.1) / cos_road, 2), round(z, 2), .4224, .9064, length, .15])
    return marks

decked = unary_union([box(-150, 250.4, -20, 344.6), box(30, 250.4, 90, 344)])

def bridge_ends(ways):
    """End points of the bridge ways; a way that starts at one of them continues the bridge on the bank"""
    return {(round(x, 1), round(z, 1)) for _, points, tags in ways if tags.get('bridge') == 'yes' for x, z in (points[0], points[-1])}

def on_ground(way, points, tags, ends):
    """The part of a way that lies on the ground; None for bridges, for the stairs that are modelled as decks and for the ones that do not exist"""
    if tags.get('bridge') == 'yes' or way in stairs or way == removed_stairs: return None
    is_upper = any((round(x, 1), round(z, 1)) in ends for x, z in (points[0], points[-1]))
    return LineString(points).difference(decked) if is_upper else LineString(points)
