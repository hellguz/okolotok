"""Kerbs, painted lines, turn arrows and road signs, after the rules of the country"""
import math
from collections import Counter
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import linemerge, unary_union
from place_settings import at, lines_of, number, r2
from road_net import on_paving

def kerbs(net, blocks, world):
    """Edges of the drive with the road on their right-hand side"""
    gaps = unary_union([l.buffer(1.6) for l, _ in net.rails] + [blocks.buffer(.6), net.level, world.buffer(9).difference(world.buffer(-1)), net.walks['soil'].buffer(.3), net.drive_materials['soil'].buffer(.3), net.drive_materials['lawn'].buffer(.3)])
    edge = net.drive.simplify(.08).boundary.difference(gaps)
    edge = linemerge(edge) if edge.geom_type == 'MultiLineString' else edge
    return [[[r2(x), r2(z)] for x, z in road_on_right(l, net.drive).coords] for l in lines_of(edge, .8)]

def road_on_right(line, drive):
    p, (dx, dz) = at(line, line.length / 2)
    return line if drive.contains(Point(p.x - dz * .3, p.y + dx * .3)) else line.reverse()

def aside(p, d, o): return Point(p.x - d[1] * o, p.y + d[0] * o)

class Paint:
    """Collects road markings [x, z, direction x, direction z, length, width, 1 when yellow]"""
    def __init__(self, place, net, osm, blocks):
        self.rules, self.world, self.net, self.blocks = place.rules, place.world, net, blocks
        self.marks, self.arrows, self.signs = [], [], []
        ends = Counter((round(x, 1), round(z, 1)) for r in net.big_roads for x, z in r.line.coords)
        self.forks = [Point(p) for p, c in ends.items() if c > 2]
        self.zebras(osm)
        self.zebra = unary_union([Point(m[0], m[1]).buffer(3.2) for m in self.marks] or [Polygon()])
        self.lanes()
        self.photo_lines(place.corrections('street-level', {}).get('lines', []))
        self.stops(osm)
        for road in net.roads: self.turn_arrows(road)

    def add(self, q, d, length, width, yellow=False): self.marks.append([r2(q.x), r2(q.y), round(d[0], 3), round(d[1], 3), r2(length), width] + ([1] if yellow else []))

    def crossed_road(self, p):
        road = min(self.net.big_roads, key=lambda r: r.line.distance(p), default=None)
        return road if road and road.line.distance(p) < 3 else None

    def zebras(self, osm):
        rule = self.rules['zebra']
        for _, p, t in osm.nodes:
            if t.get('highway') != 'crossing' or not self.world.contains(p) or t.get('crossing') == 'unmarked' or t.get('crossing:markings') == 'no': continue
            road = self.crossed_road(p)
            if not road: continue
            isZebra = t.get('crossing') in ('zebra',) or t.get('crossing_ref') == 'zebra' or t.get('crossing:markings') == 'zebra' or not self.rules.get('zebraOnlyTagged')
            _, d = at(road.line, road.line.project(p)); step = rule['bar'] + rule['gap']; middle, width = self.carriageway(p, d) if rule.get('kerbToKerb') else (p, road.width); count = int((width - .6) // step)
            if not isZebra:
                # a crossing with lights has two broken lines across the road
                if t.get('crossing') == 'traffic_signals':
                    for side in (1.6, -1.6):
                        for k in range(int(road.width // .7)): self.add(aside(Point(p.x + d[0] * side, p.y + d[1] * side), d, (k + .5) * .7 - road.width / 2), d, .12, .5)
                continue
            for k in range(count):
                o = (k - (count - 1) / 2) * step; self.add(aside(middle, d, o), d, rule['length'], rule['bar'])
                if (rule['yellowBetween'] or t.get('crossing:colour') == 'yellow') and k < count - 1: self.add(aside(middle, d, o + step / 2), d, rule['length'], rule['gap'], True)
            if self.rules['crossingSigns']: self.crossing_signs(p, d, road)

    def carriageway(self, p, d):
        """Middle and width of the asphalt across the road at p, from kerb to kerb"""
        across = LineString([aside(p, d, -9), aside(p, d, 9)]).intersection(self.net.drive)
        piece = min((g for g in getattr(across, 'geoms', [across]) if g.length > 0), key=lambda g: g.distance(p))
        return piece.interpolate(.5, normalized=True), piece.length

    def crossing_signs(self, p, d, road):
        for side in (1, -1):
            q = aside(Point(p.x - d[0] * 2.6 * side, p.y - d[1] * 2.6 * side), d, (road.width / 2 + .7) * side)
            if self.world.contains(q) and not self.net.drive.contains(q) and not self.blocks.contains(q): self.signs.append(['crossing', r2(q.x), r2(q.y), round(math.atan2(-d[0] * side, -d[1] * side), 3)])

    def add_line(self, line, off, dash, gap, width, skip):
        """Dashes (or a solid line when gap is 0), evenly spread so that they join up at the ends of a way"""
        count = max(round(line.length / (dash + gap)), 1); period = line.length / count
        for k in range(count):
            p, d = at(line, (k + .5) * period); q = aside(p, d, off)
            if self.world.contains(q) and self.net.drive.contains(q) and not skip.contains(q): self.add(q, d, dash if gap else period + .05, width)

    def lanes(self):
        middle, inner = self.rules['middleLine'], self.rules['laneLine']
        skip = unary_union([self.zebra, *[f.buffer(11) for f in self.forks]])
        for road in self.net.big_roads:
            marked = road.tags.get('lane_markings')
            if marked == 'no' or marked != 'yes' and road.kind in self.rules['unmarkedKinds'] or road.material in on_paving or road.width < 5.2: continue
            lanes = int(road.lanes or 2); wide = (road.width - .6) / lanes; back = lanes_back(lanes, road.tags)
            for k in range(1, lanes):
                off = (k - lanes / 2) * wide
                if k != back: self.add_line(road.line, off, inner['dash'], inner['gap'], inner['width'], skip)
                elif lanes >= middle['doubleFrom']:
                    for o in (-.15, .15): self.add_line(road.line, off + o, 3, 0, middle['width'], skip)
                else: self.add_line(road.line, off, middle['dash'], middle['gap'], middle['width'], skip)

    def photo_lines(self, lines):
        """Lines as photos show them, from street-level.json: points, dash, gap (0 when solid), width, yellow; they stop at a zebra"""
        for l in lines:
            line, dash, gap = LineString(l['points']), l.get('dash', 2.5), l.get('gap', 0)
            count = max(round(line.length / (dash + gap)), 1); period = line.length / count
            for k in range(count):
                p, d = at(line, (k + .5) * period)
                if self.world.contains(p) and self.net.drive.contains(p) and not self.zebra.contains(p): self.add(p, d, dash if gap else period + .05, l.get('width', .15), l.get('yellow', False))

    def stops(self, osm):
        """Stop lines before crossings with lights, on the lanes that arrive there"""
        for _, p, t in osm.nodes:
            if t.get('highway') != 'crossing' or t.get('crossing') != 'traffic_signals' or not self.world.contains(p): continue
            road = self.crossed_road(p)
            if not road: continue
            lanes = int(road.lanes or 2); middle = (lanes_back(lanes, road.tags) / lanes - .5) * (road.width - .6); _, d = at(road.line, road.line.project(p))
            for side, (low, high) in ((1, (middle, road.width / 2 - .3)), (-1, (-road.width / 2 + .3, middle))):
                before = Point(p.x - d[0] * 13 * side, p.y - d[1] * 13 * side)
                if high - low < 1.5 or any(f.distance(before) < 10 for f in self.forks): continue
                q = aside(Point(p.x - d[0] * 3.7 * side, p.y - d[1] * 3.7 * side), d, (low + high) / 2)
                if self.net.drive.contains(q): self.add(q, d, self.rules['stopLine'], r2(high - low - .3))

    def turn_arrows(self, road):
        tags = road.tags.get('turn:lanes') or road.tags.get('turn:lanes:forward')
        if not tags or not road.lanes or road.kind == 'service': return
        kinds, lanes = tags.split('|'), int(road.lanes)
        for s in (road.line.length - 14, road.line.length - 44):
            if s < 4: continue
            p, d = at(road.line, s)
            for k, kind in enumerate(kinds):
                q = aside(p, d, (lanes - len(kinds) + k + .5 - lanes / 2) * (road.width - .6) / lanes)
                if kind and kind != 'none' and self.world.contains(q) and self.net.drive.contains(q) and not self.zebra.contains(q): self.arrows.append([r2(q.x), r2(q.y), round(d[0], 3), round(d[1], 3), kind])

def lanes_back(lanes, t):
    """Lanes against the direction of the line, which lie on its left"""
    return 0 if t.get('oneway') == 'yes' else int(number(t.get('lanes:backward')) or (lanes - number(t.get('lanes:forward')) if t.get('lanes:forward') else lanes // 2))
