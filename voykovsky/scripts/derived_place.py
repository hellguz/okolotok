"""The place that a script of the derived data works for: this project, or the folder given with --place. What only one place needs stands in its data/reference/derived.json."""
import json, math, os, sys
from pathlib import Path

here = Path(__file__).resolve().parent
sys.path.append(str(here / 'place'))
from place_settings import Place

class DerivedPlace(Place):
    """derived holds the corrections of data/reference/derived.json; its box is west, south, east, north of a map that was cut before place.json named a centre"""
    def __init__(self, folder=None, out=None, osm=None):
        folder = Path(folder or here.parent).resolve()
        super().__init__(folder)
        self.is_home = folder == here.parent
        if out: self.out = Path(out).resolve()
        self.derived = self.corrections('derived', {})
        if 'box' in self.derived:
            west, south, east, north = self.derived['box']
            self.longitude, self.latitude = (west + east) / 2, (south + north) / 2; self.kx = 111320 * math.cos(math.radians(self.latitude))
        cut = self.baked / 'osm-used.json'
        self.osm = Path(osm) if osm else cut if cut.exists() else self.raw / 'osm-pad.json'

    def elements(self):
        """What OpenStreetMap has here, with the corrections of the place where bake-place.py made them"""
        return json.loads(self.osm.read_text('utf8'))['elements']

    def local(self, point): return self.to_local(point['lon'], point['lat'])

    def read(self, name): return json.loads((self.out / name).read_text('utf8'))

    def lines(self, name):
        """Lines or outlines of derived.json"""
        return self.derived.get(name, [])

def add_place_options(parser):
    parser.add_argument('--place', help='folder of the place with its place.json, this project by default')
    parser.add_argument('--osm', help='another OpenStreetMap file than the one of the place')

def outline(entry):
    """An outline is a list of points or a name in added_asphalt.py"""
    from added_asphalt import added_asphalt
    return added_asphalt[entry] if isinstance(entry, str) else entry
