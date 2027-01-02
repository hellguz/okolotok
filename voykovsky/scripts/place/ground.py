"""surfaces.png, surface-kinds.png and data/baked/wear.png: what the ground is made of"""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
from ground_mask import GroundMask, edge_reach, save
from place_settings import at
from road_net import on_paving
from street_level import add_tones
from tree_feet import foot_outline

dark = {'primary': 1, 'primary_link': 1, 'trunk': 1, 'secondary': .5, 'secondary_link': .5, 'tertiary': .5, 'tertiary_link': .5, 'residential': .5, 'unclassified': .5}

greens = {'landuse': ('grass', 'flowerbed', 'forest', 'meadow', 'recreation_ground', 'village_green', 'cemetery'), 'leisure': ('park', 'garden'), 'natural': ('wood', 'scrub', 'grassland', 'heath', 'water')}

class Ground:
    """Which spot is asphalt, which paving, which soil; everything else is lawn"""
    def __init__(self, place, osm, net, buildings, blocks, floors, bare=()):
        world, rules = place.world.buffer(3, join_style='mitre'), place.rules
        self.place, self.net = place, net
        lawns = unary_union([net.walks['lawn'], net.drive_materials['lawn']])
        self.play = [g for _, g, t in osm.areas if t.get('leisure') in ('playground', 'pitch', 'track', 'fitness_station', 'dog_park') and t.get('surface') not in ('grass', 'artificial_turf', 'asphalt')]
        self.play_hard = [g for _, g, t in osm.areas if t.get('leisure') in ('pitch', 'track') and t.get('surface') == 'asphalt']
        tall = unary_union([Polygon(b['rings'][0]['points']).buffer(0) for b in buildings if b['levels'] > 2 or b['style'] == 'public'] or [Polygon()])
        apron = tall.buffer(rules['wallApron'], join_style='mitre').difference(blocks) if rules['wallApron'] else Polygon()
        # asphalt or paving from wall to kerb instead of a sliver of lawn
        hard = unary_union([net.drive, blocks, *(net.walks[m] for m in (*on_paving, 'asphalt'))]); reach = rules['forecourtReach']
        court = hard.buffer(reach).buffer(-reach).intersection(tall.buffer(3 * reach)).difference(unary_union([hard, lawns, net.walks['soil'], *self.play]))
        court = unary_union([court, apron, *floors]).difference(unary_union([net.drive, lawns]))
        self.tones = {m: unary_union([net.walks[m], net.drive_materials[m]]) for m in on_paving}
        made = rules['defaultSurface']['path']
        asphalt = [net.drive_materials['asphalt'], net.walks['asphalt'], *self.play_hard]
        if made == 'asphalt': asphalt.append(court)
        else: self.tones[made] = unary_union([self.tones[made], court.difference(unary_union(list(self.tones.values())))])
        for shape in bare: self.pave_like_around(shape)
        paved = unary_union(list(self.tones.values()))
        # paths lie right at the kerb, without lawn in between
        gap = unary_union([net.drive, paved, *asphalt]).buffer(1.3).buffer(-1.3).difference(unary_union([net.drive, paved, blocks, lawns, net.walks['soil'], *asphalt]))
        near_paving = gap.intersection(paved.difference(net.drive).buffer(2.7)) if not paved.is_empty else Polygon()
        self.paved = unary_union([paved, near_paving]).intersection(world)
        self.asphalt = unary_union([*asphalt, gap.difference(near_paving)]).intersection(world).difference(self.paved)
        if rules.get('yards') == 'asphalt': self.asphalt = unary_union([self.asphalt, self.bare_yards(osm, world, unary_union([self.asphalt, self.paved, net.drive, blocks, lawns, net.walks['soil'], *self.play]))])
        beds = [l.buffer(1.6) for l, _ in net.rails]
        self.soil = unary_union([net.walks['soil'], net.drive_materials['soil'], *self.play, *beds]).intersection(world)
        self.hard = unary_union([self.asphalt, self.paved])
        self.photos = place.corrections('street-level', None)

    def bare_yards(self, osm, world, taken):
        """An old town has no lawn that the map does not know: what is left between its houses is asphalt"""
        green = [g for _, g, t in osm.areas if any(t.get(k) in kinds for k, kinds in greens.items())]
        return world.difference(unary_union([taken, *green])).buffer(-.2).buffer(.2)

    def pave_like_around(self, shape, reach=3):
        """A landmark may be slimmer than the house it replaces: what is left gets the paving in front of it"""
        nearest = max(self.tones, key=lambda made: self.tones[made].intersection(shape.buffer(reach)).area)
        self.tones[nearest] = unary_union([self.tones[nearest], shape.difference(unary_union([self.net.drive, *(s for made, s in self.tones.items() if made != nearest)]))])

    def paint(self, trees, curbs):
        mask = GroundMask(self.place)
        asphalt, paved = mask.paint_edges(self.asphalt), mask.paint_edges(self.paved)
        soil = mask.paint_edges(self.soil.difference(unary_union([self.asphalt.buffer(-.4), self.paved.buffer(-.4)])))
        standing = [t for t in trees if t[0] != 'shrub']
        feet = unary_union([Polygon(c).buffer(0) for t in standing if (c := foot_outline(t[1], t[2], t[4]))] or [Polygon()])
        soil = np.maximum(soil, mask.paint_edges(feet.difference(self.hard)))
        kerbs = STRtree([LineString(c) for c in curbs]) if curbs else None
        pits = [pit(t[1], t[2], kerbs) for t in standing if self.hard.contains(Point(t[1], t[2]))]
        holes = mask.paint_edges(unary_union(pits or [Polygon()]).difference(self.net.drive))
        self.place.out.mkdir(parents=True, exist_ok=True); self.place.baked.mkdir(parents=True, exist_ok=True)
        save(np.stack([np.minimum(asphalt, 255 - holes), np.minimum(paved, 255 - holes), np.maximum(soil, holes)], -1).astype('uint8'), self.place.out / 'surfaces.png')
        busy = np.zeros(asphalt.shape)
        for level in sorted(set(dark.values())): busy = np.maximum(busy, level * mask.paint(unary_union([r.line.buffer(r.width / 2 + .3) for r in self.net.roads if dark.get(r.kind) == level] or [Polygon()])).astype(float))
        for area in self.place.corrections('added-areas', {}).get('areas', []):
            # many feet keep the snow of a square as thin and dirty as wheels do that of a street
            if 'footfall' in area: busy = np.maximum(busy, area['footfall'] * mask.paint(Polygon(area['points']).buffer(0)).astype(float))
        worn, tones = self.wear(mask)
        kinds = np.stack([gaussian_filter(busy, 2).round().astype('uint8'), worn, np.zeros(asphalt.shape, 'uint8')], -1)
        kinds = np.asarray(Image.fromarray(kinds).resize((mask.size[0] // 2, mask.size[1] // 2), Image.BOX)).copy()
        # a mean of two pavings would be a third one
        tones = tones[1::2, 1::2]; kinds[..., 1] = np.where(tones < 0, kinds[..., 1], tones)
        save(kinds[..., 1], self.place.baked / 'wear.png')
        kinds[..., 1] = np.where(tones < 0, (kinds[..., 1] / 15.0).round() * 15, tones).astype('uint8')
        save(kinds, self.place.out / 'surface-kinds.png')
        return len(pits)

    def wear(self, mask):
        """Green of surface-kinds.png: wear of the asphalt, and the number of the paving or -1"""
        drive = self.net.drive; level = np.full((mask.size[1], mask.size[0]), 128.0)
        level -= gaussian_filter(mask.paint(drive.difference(drive.buffer(-.7))).astype(float), 1.5) * .35
        level = add_tones(self.photos, mask, level)
        # a little too wide, so that the colour does not change at the edge of the paving
        tones = np.full(level.shape, -1)
        for made in on_paving:
            shape = self.tones[made]
            if shape.is_empty: continue
            tones = np.where(mask.paint(shape.buffer(.6).difference(unary_union([s.buffer(-.1) for m, s in self.tones.items() if m != made] + [self.asphalt.buffer(-.4)]))) > 127, self.place.rules['pavingTones'][made], tones)
        return level.clip(0, 255).round().astype('uint8'), tones

def pit(x, z, lines, half=.65):
    """A square of soil, turned like the nearest kerb"""
    line = lines.geometries[lines.nearest(Point(x, z))] if lines else LineString([(x, z), (x + 1, z)]); _, d = at(line, line.project(Point(x, z)))
    return Polygon([(x + d[0] * a - d[1] * b, z + d[1] * a + d[0] * b) for a, b in ((-half, -half), (half, -half), (half, half), (-half, half))])
