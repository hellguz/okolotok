"""Roads, footways and hard ground from the map: what cars drive on, what people walk on, and of what it is made"""
from dataclasses import dataclass, field
import math
import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from place_settings import number, polygons_of

foot_kinds = {'footway', 'path', 'cycleway', 'steps', 'pedestrian', 'track'}
on_paving = ('slabs', 'pavers', 'redPavers', 'setts')
materials = ('asphalt', *on_paving, 'soil', 'lawn')

@dataclass
class Road:
    line: LineString
    width: float
    lanes: float
    kind: str
    tags: dict
    id: int
    material: str

@dataclass
class RoadNet:
    roads: list = field(default_factory=list)
    foot_lines: list = field(default_factory=list)
    crossings: list = field(default_factory=list)
    """(line, tags) of footways on bridges and stairs up to them"""
    raised: list = field(default_factory=list)
    steps: list = field(default_factory=list)
    rails: list = field(default_factory=list)
    passages: list = field(default_factory=list)
    platforms: list = field(default_factory=list)
    drive: Polygon = None
    """Hard ground outside the drive by material"""
    walks: dict = None
    """Parts of the drive by material"""
    drive_materials: dict = None

    @property
    def big_roads(self): return [r for r in self.roads if r.kind != 'service']

def read_roads(place, osm):
    net, world, rules = RoadNet(), place.world, place.rules
    drive, walks = {m: [] for m in materials}, {m: [] for m in materials}
    wide = world.buffer(40)
    for i, points, t in osm.ways:
        line = LineString(points)
        if not line.intersects(wide): continue
        below = (number(t.get('layer'), 0) or 0) < 0 or t.get('tunnel') == 'yes'
        if t.get('railway') in ('rail', 'tram', 'light_rail', 'narrow_gauge') and not below: net.rails.append((line, t)); continue
        if t.get('railway') == 'platform' or t.get('public_transport') == 'platform' and t.get('train') == 'yes':
            if not any(i == other for other, *_ in net.platforms): net.platforms.append((i, points, t))
            continue
        kind = t.get('highway')
        if below or kind not in rules['roadWidths'] and kind not in rules['pathWidths']: continue
        if is_square(points, t): continue
        if t.get('tunnel') == 'building_passage':
            net.passages.append((i, line, t))
            if kind in foot_kinds: net.foot_lines.append(line); continue
        if kind in foot_kinds and (t.get('bridge') == 'yes' or (number(t.get('layer'), 0) or 0) > 0 and kind != 'steps'): net.raised.append((line, t)); continue
        lanes, own = number(t.get('lanes')), number(t.get('width')) or number(t.get('est_width'))
        if kind in foot_kinds:
            net.foot_lines.append(line)
            if kind == 'steps': net.steps.append((line, t))
            if 'crossing' in (t.get('footway'), t.get('cycleway'), t.get('path')): net.crossings.append((line, t)); continue
            walks[material_of(t, 'path', rules)].append(line.buffer((own or rules['pathWidths'][kind]) / 2))
            continue
        width = own or (rules['parkingAisleWidth'] if t.get('service') == 'parking_aisle' else lanes * rules['laneWidth'] + .6 if lanes else rules['roadWidths'][kind])
        made = material_of(t, 'road', rules)
        net.roads.append(Road(line, width, lanes, kind, t, i, made)); drive[made].append(line.buffer(width / 2))
    squares(place, osm, drive, walks)
    settle(place, net, drive, walks)
    return net

def is_square(points, t): return t.get('area') == 'yes' or t.get('highway') == 'pedestrian' and points[0] == points[-1] or 'area:highway' in t

def material_of(t, use, rules):
    surface = t.get('surface', '').split(';')[0]
    return rules.get('surfacesOf', {}).get(use, {}).get(surface) or rules['surfaces'].get(surface) or rules['defaultSurface'][use]

def squares(place, osm, drive, walks):
    rules = place.rules
    for _, shape, t in osm.areas:
        if not shape.intersects(place.world): continue
        if t.get('amenity') == 'parking' and t.get('parking') not in ('underground', 'multi-storey', 'rooftop'): drive[material_of(t, 'parking', rules)].append(shape)
        elif t.get('highway') in ('service', 'residential', 'living_street') and t.get('area') == 'yes': drive[material_of(t, 'road', rules)].append(shape)
        elif t.get('highway') in foot_kinds and t.get('area') == 'yes' or t.get('highway') == 'pedestrian' or t.get('area:highway') in foot_kinds or t.get('place') == 'square' and 'surface' in t: walks[material_of(t, 'square', rules)].append(shape)
    # ground that photos show and the map lacks
    for area in place.corrections('added-areas', {}).get('areas', []):
        shape = Polygon(area['points']).buffer(0)
        if area['kind'] == 'drive': drive[area.get('surface', 'asphalt')].append(shape); continue
        if area['kind'] == 'bed': continue
        made = area.get('surface') or {'asphalt': 'asphalt', 'paving': rules['defaultSurface']['square'], 'soil': 'soil', 'lawn': 'lawn'}[area['kind']]
        # one paving from wall to wall: the paths that the map draws across it do not show
        if area.get('hidesPaths'): walks.update({m: [g.difference(shape) for g in lying] for m, lying in walks.items()})
        walks[made].append(shape)

def settle(place, net, drive, walks):
    """Every spot belongs to one material: the drive first, then paths of finer make over coarser ones"""
    reach = place.world.buffer(3, join_style='mitre')
    everything = unary_union([g for made in drive.values() for g in made])
    net.drive = everything.buffer(2).buffer(-2).intersection(reach)
    net.drive_materials, taken = {}, Polygon()
    for made in ('setts', 'slabs', 'pavers', 'redPavers', 'soil', 'lawn'):
        shape = unary_union(drive[made]).buffer(1).buffer(-1).intersection(net.drive).difference(taken)
        net.drive_materials[made] = shape; taken = taken.union(shape)
    net.drive_materials['asphalt'] = net.drive.difference(taken)
    # a level yard: ways for cars cross it without kerbs
    net.level = unary_union([Polygon(area['points']).buffer(.3) for area in place.corrections('added-areas', {}).get('areas', []) if area.get('level')])
    # beds are cut out of the paving around them
    net.beds = beds = unary_union([Polygon(area['points']).buffer(0) for area in place.corrections('added-areas', {}).get('areas', []) if area['kind'] == 'bed'])
    walks['soil'].append(beds)
    net.walks, taken = {}, net.drive
    for made in ('redPavers', 'pavers', 'slabs', 'setts', 'asphalt', 'soil', 'lawn'):
        shape = unary_union(walks[made]).intersection(reach).difference(taken if made == 'soil' else taken.union(beds))
        net.walks[made] = shape; taken = taken.union(shape)

def nearest_road(net, p, only_big=True):
    """The road under a point and its direction there"""
    roads = net.big_roads if only_big else net.roads
    return min(roads, key=lambda r: r.line.distance(p), default=None)
