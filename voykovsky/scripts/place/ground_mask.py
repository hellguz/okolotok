"""Pictures of the ground: painted shapes whose value near an edge tells the distance to it, as scripts/bake-area.py draws them"""
import math
import numpy as np, shapely
from PIL import Image, ImageDraw
from shapely.geometry import LineString
from shapely.ops import unary_union
from shapely.strtree import STRtree
from place_settings import polygons_of

# metres from the middle of an edge to where its ramp is full or empty; src/materials/create-ground-material.ts counts on it
edge_reach = .31

class GroundMask:
    def __init__(self, place):
        self.world, self.half = place.world, (place.half_x, place.half_z)
        # never coarser than Voykovsky's picture
        self.scale = max(2048 / (2 * place.half_x), 4.876)
        self.size = tuple(round(2 * h * self.scale) for h in self.half)

    def paint(self, shape):
        """How much of every pixel the shape covers, 0-255"""
        fine = Image.new('L', (self.size[0] * 2, self.size[1] * 2)); draw = ImageDraw.Draw(fine)
        for p in polygons_of(shape.intersection(self.world)):
            parts = shapely.constrained_delaunay_triangles(p).geoms if p.interiors else [p]
            for part in parts: draw.polygon([((x + self.half[0]) * self.scale * 2, (z + self.half[1]) * self.scale * 2) for x, z in part.exterior.coords], fill=255, outline=255 if p.interiors else None)
        return np.asarray(fine.resize(self.size, Image.BOX))

    def paint_edges(self, shape, reach=edge_reach):
        """0.5 on the edge, 1 and 0 at reach. Filtered between pixels it stays a straight line at any angle"""
        # beyond the mapped area it goes on, or the edge of the picture would be drawn as one
        shape = shape.intersection(self.world.buffer(3, join_style='mitre'))
        solid = self.paint(shape)
        rings = [r for p in polygons_of(shape) for r in (p.exterior, *p.interiors)]
        if not rings: return solid
        near = Image.new('L', self.size, 0); draw = ImageDraw.Draw(near)
        wide, lines = 2 * math.ceil(reach * self.scale) + 3, []
        for ring in rings:
            corners = np.asarray(ring.coords); spots = [tuple(p) for p in (corners + self.half) * self.scale - .5]
            draw.line(spots, fill=255, width=wide, joint='curve')
            for x, z in spots: draw.ellipse((x - wide / 2, z - wide / 2, x + wide / 2, z + wide / 2), fill=255)
            lines += [LineString(pair) for pair in zip(corners, corners[1:])]
        rows, columns = np.nonzero(np.asarray(near))
        x, z = (columns + .5) / self.scale - self.half[0], (rows + .5) / self.scale - self.half[1]
        (which, _), far = STRtree(lines).query_nearest(shapely.points(x, z), return_distance=True, all_matches=False)
        away = np.full(len(x), reach); away[which] = np.minimum(far, reach)
        shapely.prepare(shape)
        value = .5 + np.where(shapely.contains_xy(shape, x, z), away, -away) / reach / 2
        # few steps keep the file small and still place the edge to a centimetre or two
        solid = solid.copy(); solid[rows, columns] = (value.clip(0, 1) * 20).round() * 12.75
        return solid

def save(picture, path): Image.fromarray(picture).save(path, optimize=True)
