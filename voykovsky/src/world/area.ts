import type { PlaceSurface } from '../materials/place-surfaces'
import type { VillageHouse } from './village/village-house'
import type { MeasuredWall } from './details/wall-detail'
import type { Railway } from './railway/railway'
import type { PhotoProp } from './street/photo-prop'
import type { Landmark } from './landmark/landmark'
import type { TownDesign } from './town/town-design'

export type Point2 = [number, number]

/** side is the index into the wall designs of the building per edge, -1 without one; party is the top of the part that stands against an edge, 0 for a free wall */
export interface Ring { points: Point2[]; street: number[]; side?: number[]; party: number[] }

/** Place on a wall: edge index of a ring and metres from the start of that edge */
export interface WallSpot { ring: number; edge: number; at: number }

export interface Door extends WallSpot { main: boolean }

export interface Shop extends WallSpot { name: string; kind: string }

/** Details seen in street photos; an empty value was not seen, so the style decides. Colours are hex */
export interface Look {
  skin: 'plaster' | 'tile' | 'panel' | 'brick' | ''
  base: string
  baseLevels: number
  plinth: string
  /** Street and yard sides of some blocks differ */
  yardWall: string
  yardBase: string
  /** Top level below the cornice */
  crown: string
  balcony: string
  door: string
  windows: 'ribbon' | 'strip' | 'glazed' | 'dark' | ''
  band: string
  /** Vertical strips between the bays */
  pier: string
  seam: string
  /** Panels beside the loggia windows, or corner panels of a cabin */
  recess: string
  balconies: 'none' | 'bands' | ''
  hasBlankEnds: boolean
}

/** Entrance on a raised, tiled landing under a canopy between posts; at is a share of the wall length */
export interface Porch { at: number; width: number; depth: number; height: number; colour: string }
/** Flight of steps straight up to a door; at is a share of the wall, planters hold the metres along the wall where low walled beds start and end */
export interface StairPorch { at: number; width: number; steps: number; colour: string; planters: Point2[] }

/** Glazed shop entrance that takes a whole bay of a shop row; at is a share of the wall, flight and ramp hold the metres from its middle where the steps and the ramp start and end, canopy how far the glass roof stands out */
export interface GlassEntrance { at: number; width: number; height: number; steps: number; flight: Point2; ramp?: Point2; canopy: number }

export type WallSkin = 'plaster' | 'grooved' | 'tile' | 'largeTile' | 'stone' | 'panel' | 'brick' | 'ceramic' | 'paintedCeramic' | 'facing' | 'cassette' | PlaceSurface

/** Shop windows with a sign band, or with separate signs; gallery is how far they stand out, pier the wall on each side of a bay, blocks rough stone on the piers, shutters the share of windows with roller shutters, head the top of separate windows above the ground, names what the signs say where the map has no shop */
export interface ShopRow { levels: number; gallery?: number; sign?: string; frame?: string; arched?: boolean; pier?: number; separate?: boolean; blocks?: boolean; shutters?: number; names?: string[]; head?: number }

/** Emphasised entrance; at is a share of the wall length, block a porch with a balustrade that it stands in */
export interface Portal { at: number; width: number; height: number; kind: 'arch' | 'columns' | 'granite' | 'canopy'; colour?: string; block?: { width: number; height: number; depth: number } }

/** Canopy over a shop door; `at` is a share of the wall length */
export interface Awning { at: number; width: number; height: number; depth: number; colour: string; isFrame?: boolean }

/** Built on top of a wall; numbers without a unit are shares of the wall length */
export interface Roofline {
  /** Upright walls on the roof edge with a round top; at is the share of the wall, shoulder the height of their straight sides */
  roundGables?: { at: number; width: number; height: number; shoulder: number }[]
  gables?: { at: number; width: number; height: number; depth?: number }[]
  pediments?: number[]
  urns?: number[]
  flag?: number
  /** Open pavilions; at holds where they start, foot how far their base stands above the roof edge, columns and pier the number and width of those along the wall, mast, cornice and urn heights, urnRadius makes the urns baskets on posts, cornerPier the width of the outer columns, hasGarlands adds posts with balls and garlands between the urns */
  belvederes?: { width: number; depth: number; height: number; at?: number[]; foot?: number; columns?: number; pier?: number; mast?: number; cornice?: number; urn?: number; urnRadius?: number; cornerPier?: number; hasGarlands?: boolean }
  /** Fluted shells standing on the parapet; foot counts from the roof edge, lean moves the top along the wall */
  shells?: { at: number; foot: number; radius: number; height?: number; lean?: number }[]
  /** Measured sizes in metres, foot counts from the roof edge; an urn with a radius looks like a pine cone */
  sizes?: { pediment?: { foot: number; half: number; rise: number; rays?: number }; urn?: { foot: number; height: number; radius: number }; flag?: { foot: number; height: number } }
}

/** Part fixed to a service building: at is its middle in metres from the left end seen from outside, from and to are heights above the ground */
export interface Fitting { kind: 'door' | 'gate' | 'louvre' | 'strip'; at: number; width: number; from: number; to: number; depth?: number; colours: string[] }

/** What photos show on one side of a building (data/reference/facade-designs.json) */
export interface WallDesign {
  wall?: string
  skin?: WallSkin
  base?: string
  baseSkin?: WallSkin
  baseLevels?: number
  plinth?: string
  crown?: string
  /** Colour of the parapets, or none */
  balcony?: string
  balconyFrom?: number
  /** Share of glazed balconies */
  glazed?: number
  /** One letter per bay, repeated: W window, P wide pair, n stairs, R ribbon, H window over two levels, O round, . blank, B balcony, G wide glazed balcony, L loggia, T bay window; | pilaster and ! strip stand before the next bay */
  pattern?: string
  /** Bays in the middle of the wall that replace the pattern */
  middle?: string
  bay?: number
  /** First level of the bay windows, otherwise the first one above the base */
  bayFrom?: number
  /** How many levels below the cornice the bay windows end */
  bayTop?: number
  strip?: string
  /** Strips lie flush in the tiling instead of standing out as pilasters */
  isStripFlush?: boolean
  /** Areas of another tile colour from a level up to the eaves inside a wide band; at holds the shares of the wall where they start and end */
  fields?: { at: Point2; level: number; colour: string; band: string }[]
  /** Flat strips of another colour: upright ones over the whole height, level ones along the floors named; at holds shares of the wall */
  stripes?: { colour: string; width: number; upright: Point2[]; level: { at: Point2; floors: number[] } }
  /** Colour of the panel joints where it differs from the rest of the building */
  seam?: string
  /** Share of brown window frames */
  darkFrames?: number
  /** First level and end level of the giant pilasters */
  pilasters?: Point2
  surrounds?: boolean
  surroundColour?: string
  /** Shops take single bays with a sign each instead of one long front */
  singleShops?: boolean
  /** Colour of the entrance doors */
  door?: string
  archedLevels?: number[]
  /** Windows stand in pairs from this level on */
  pairsFrom?: number
  tallGround?: boolean
  smallTop?: boolean
  fins?: boolean
  shops?: ShopRow
  portals?: Portal[]
  bars?: boolean
  /** Decorated grilles instead of plain bars */
  grille?: { kind: 'diamond' | 'belly'; colour: string }
  /** Parapet colours that change from apartment to apartment */
  balconies?: string[]
  /** Stone consoles under balconies and bay windows */
  brackets?: boolean
  /** Bay windows end in arched windows */
  bayArch?: boolean
  /** Colour of the small sloping sheet roofs above the doors */
  canopy?: string
  /** Colour of the sloping cellar lids beside the doors */
  cellar?: string
  awnings?: Awning[]
  /** Doors, gates, louvres and painted strips of service buildings */
  fittings?: Fitting[]
  gasPipe?: boolean
  notices?: boolean
  shafts?: boolean
  /** Fire ladder at this share of the wall */
  ladder?: number
  /** Share of windows with an air conditioner */
  acs?: number
  /** Share of ground level windows with one right under the balcony slab */
  lowAcs?: number
  isPlain?: boolean
  loggia?: { share: number; levels: Point2; columns: number }
  letters?: { at: number; level: number; text: string }
  /** Thin coloured strip along the whole wall with evenly spaced words on it; at is the height in metres above the ground level */
  signStrip?: { at: number; colour: string; texts: string[] }
  porches?: Porch[]
  stairPorch?: StairPorch
  glassEntrance?: GlassEntrance
  /** Height of the plinth above the ground */
  plinthHeight?: number
  plinthSkin?: WallSkin
  /** Wall colour of the bays with windows, which run as upright strips from the foot to the eaves */
  columns?: string
  /** Wall colour of the stairwell bays */
  stairs?: string
  /** Colour of the downpipes */
  pipes?: string
  /** Raised middle of the wall top */
  attic?: { share: number; height: number }
  roofline?: Roofline
}

/** String course at the foot of a level, skip holds the edges where measured details take its place */
export interface Belt { level: number; height: number; depth: number; dentils?: boolean; colour?: string; skip?: number[] }

export interface BuildingDesign {
  /** How dirty the walls are: 0 new, 1 usual for an old house */
  soiling?: number
  /** Metres that differ from the usual ones of the style */
  proportions?: { plinth?: number; floor?: number; sill?: number; window?: Point2 }
  attic?: number
  atticWindows?: 'small' | 'round'
  belts?: Belt[]
  /** heavy adds mouldings under the slab and consoles close together, isEaves is a board in front of the roof edge without a parapet above it */
  cornice?: { isEaves?: boolean; depth: number; height: number; brackets?: boolean; /** Metres between the brackets */ spacing?: number; colour?: string; heavy?: boolean }
  rail?: 'steel' | 'stone'
  /** Walls up to solidBelow metres get a closed parapet in place of the balustrade, skip lists the edges without any */
  railShape?: { solidBelow?: number; skip?: number[] }
  turrets?: { x: number; z: number; radius: number; height: number }[]
}

/** Way through a building: height above the ground, and for both ends the metres along a ring edge where the opening starts and ends */
export interface Passage { building: number; height: number; arched: boolean; ends: { ring: number; edge: number; at: Point2 }[] }

export interface Building {
  id: number
  name: string
  style: 'stalinist' | 'panel' | 'brick' | 'small' | 'public'
  levels: number
  height: number
  ground: number
  groundTop: number
  wall: string
  trim: string
  brick: boolean
  roofColour: string
  hipped: boolean
  rings: Ring[]
  /** Missing for buildings that no clear photo shows */
  look: Look | null
  /** Entrances mapped in OSM; empty when nobody has mapped them */
  doors: Door[]
  /** Shops, banks and cafes mapped in OSM */
  shops: Shop[]
  /** Name of the part when a footprint is split into parts of different height */
  part: string
  sides: WallDesign[]
  design: BuildingDesign
  /** Surfaces that only photos show (data/reference/finishes.json) */
  finish?: { skin?: WallSkin; plinthSkin?: 'plinth'; balconySkin?: 'mosaic' }
  /** Covering of a pitched roof, when it is not the usual sheet metal */
  roofSkin?: PlaceSurface
  /** Walls measured in photos (data/reference/facade-details.json) */
  details?: MeasuredWall[]
  /** Flat list of roof triangle vertices: x, height above eaves, z */
  roof: number[]
  /** Private house with its own generator (world/village), which replaces walls and roof of the usual one */
  village?: VillageHouse
  /** House of a German old town, built by src/world/town */
  town?: TownDesign
  /** One of the bodies of a landmark: it throws shadows and stops walkers, while the pieces in landmarks are what is seen */
  landmark?: string
}

/** mean is the level that the ground outside the mapped area settles to */
export interface Terrain { step: number; columns: number; rows: number; mean: number; heights: number[]; /** Finer grids on top of the even one, for kerbs and raised paving; their borders are zero and lie on its 2.5 m squares */ fine?: Rise[] }

/** Simple surroundings beyond the mapped area */
export interface Beyond {
  roads: { width: number; points: Point2[] }[]
  /** Outlines in which landmarks bring their own asphalt, so that no road is drawn there */
  builtRoads?: Point2[][]
  blocks: (FarBlock | FarHouse)[]
  /** x, z, height, crown radius */
  trees: [number, number, number, number][]
  /** Trees up to this many metres beyond the edge get real crowns, 260 where it is left out */
  closeTrees?: number
  /** Metres beyond the edge over which the detailed lawn goes on, 80 where it is left out; 0 in towns, where land begins at once */
  lawnReach?: number
  /** Colours of the far crowns, for places whose trees are darker than the usual ones */
  crowns?: string[]
  /** Colours of fields, woods, yards and water on the ground; later ones lie on earlier ones */
  land?: { colour: string; points: Point2[] }[]
}

/** Plain block; rows and glass belong to office blocks with glass walls */
export interface FarBlock { height: number; points: Point2[]; rows?: number; glass?: string[] }

/** House with a roof and colours: height is that of the eaves, ridge has more corners of the roof (x, z, height above the eaves), faces are triangles of roof and gables by the numbers of points and then ridge; without them the roof is flat. levels counts rows of windows */
export interface FarHouse { height: number; points: Point2[]; ridge?: [number, number, number][]; faces?: number[]; levels: number; wall: string; cover: string }

/** Height that the banks of the bridges add to the terrain; x and z are the first grid point, fine the x and z range (from, to, from, to) where the drawn ground follows every grid point */
export interface Rise { x: number; z: number; step: number; columns: number; rows: number; fine: [number, number, number, number]; heights: number[] }

/** Surface to walk on above the ground; a section is x and z of the left edge, x and z of the right edge and the height */
export interface Deck { kind: 'avenue' | 'lane' | 'wing' | 'tram' | 'walkway' | 'apron' | 'slabs' | 'ballast' | 'path' | 'stairs' | 'platform'; thickness: number; sections: number[][]; look?: 'steel' }

export type BarrierKind = 'bars' | 'wall' | 'whitewashed' | 'mesh' | 'park' | 'low' | 'guardrail' | 'handrail' | 'pavement' | 'bridge' | 'balustrade' | 'cage' | 'parapet' | 'panels' | 'institution' | 'concrete' | 'low-bars' | 'green-bars' | 'oval-railing' | 'end-posts' | 'white-bars' | 'bed-kerb'
  | 'corrugated' | 'picket' | 'chain-link' | 'diamond-concrete' | 'brick-posts' | 'board-fence' | 'crowd' | 'pipe-rail' | 'forged' | 'pale-brick-posts' | 'red-bars' | 'white-kerb'

/** onDeck is 1 when the line follows the bridge decks instead of the ground below */
export interface Barrier { kind: BarrierKind; points: Point2[]; onDeck: number; /** Metres between posts when a photo shows them */ bay?: number; /** Metres of the posts when a photo shows them; the rest of the fence follows */ height?: number; /** Colour of sheet or pickets where it differs */ colour?: string }

/** Sizes in metres; the line runs along the middle of the hedge */
export interface ClippedHedge { points: Point2[]; height: number; width: number }

/** Yellow gas pipe on posts above the ground; it steps over the gates, given by their middle */
export interface GasPipe { points: Point2[]; height?: number; gates?: Point2[] }

/** Furniture of an old German town square, see street/add-square-item.ts */
export type SquareItemKind = 'slat-bench' | 'iron-bollard' | 'tree-grate' | 'litfass-column' | 'bike-rack' | 'cafe-table' | 'planter' | 'post-bin' | 'stone-fountain' | 'menu-board' | 'name-post' | 'poets'

export type StreetObjectKind =
  | TownItemKind
  | 'tram-shelter' | 'glass-shelter' | 'bus-shelter' | 'arched-shelter' | 'helsinki-shelter' | 'kiosk' | 'press-kiosk' | 'ticket-kiosk' | 'toilet' | 'waste-shelter' | 'waste-yard' | 'garage' | 'advert-column' | 'billboard' | 'billboard-led' | 'city-panel' | 'recycling' | 'sign-board' | 'direction-board'
  | 'bin' | 'park-bin' | 'stele' | 'cabinet' | 'island-post' | 'gate-pillar' | 'warrior' | 'warrior-mirrored' | 'winged' | 'bust' | 'mushroom' | 'deer'
  | 'slide' | 'swing' | 'carousel' | 'toy-train' | 'bars' | 'flower-bed' | 'bike-stand'
  | 'spring-rocker' | 'play-house' | 'play-roof' | 'play-column' | 'log-sandbox' | 'play-edging' | 'play-towers' | 'climbing-frame'
  | 'flower-fountain' | 'pergola'
  | 'white-bench' | 'vent-column' | 'green-block' | 'stone-sphere' | 'half-sphere' | 'swing-bin' | 'notice' | 'wire-pole' | 'trunk-wrap' | 'striped-post' | 'lime-foot'
  | 'boulder' | 'stone-steps' | 'carpet-rack' | 'cellar-slope'
  | VillageItemKind | SquareItemKind | MoscowItemKind

/** What stands in the streets of the middle of Moscow */
export type MoscowItemKind = 'granite-post' | 'granite-stub' | 'granite-tub' | 'parking-terminal' | 'square-bin' | 'antenna-mast' | 'trunk-cage' | 'granite-bed' | 'concrete-bench' | 'map-stele' | 'chain-post' | 'light-strings' | 'slat-seat' | 'granite-step' | 'ring-post' | 'side-parasol' | 'signal-arm' | 'signal-plates' | 'fir-tub' | 'flower-door' | 'tulip-tub'

/** What stands in the yards and lanes of a village */
export type VillageItemKind = 'shed' | 'bath-house' | 'greenhouse' | 'wood-pile' | 'well' | 'vegetable-bed' | 'yard-gate' | 'letter-box' | 'water-barrel' | 'wooden-pole' | 'concrete-pole' | 'transformer' | 'water-tower' | 'summer-toilet'

/** What stands on the square before a small station */
export type TownItemKind = 'flower-stand' | 'coffee-stand' | 'grill-kiosk' | 'market-stall' | 'taxi-stand' | 'parked-bus' | 'parcel-locker' | 'fighter-monument' | 'carrier-monument' | 'octagon-fountain' | 'chalet' | 'barrel-canopy'

export type StreetDetailKind = 'manhole' | 'hatch' | 'drain' | 'tactile' | 'bump' | 'traffic-light' | 'lift-gate' | 'block' | 'crack' | 'patch' | 'sunk-kerb'

export type RoadSignKind = 'crossing' | 'bus' | 'no-stopping' | 'no-entry' | 'give-way' | 'speed-60' | 'speed-80' | 'bump-ahead' | 'living-zone-end' | 'parking' | MoscowSignKind | GermanSignKind

/** Signs of the German road rules, see materials/german-sign-drawings.ts; no-entry, give-way and no-stopping look the same there */
/** One way street 5.5, pedestrian zone 5.33, paid parking and the plate of a tow truck below it, as they stand in the centre of Moscow */
export type MoscowSignKind = 'one-way-ahead' | 'pedestrian-area' | 'paid-parking' | 'tow-away'

export type GermanSignKind = 'pedestrian-zone' | 'pedestrian-zone-end' | 'footpath' | 'shared-path' | 'no-vehicles' | 'limited-stopping' | 'zone-30' | 'one-way' | 'german-crossing' | 'german-stop' | 'priority-road' | 'stop' | 'calm-zone' | 'german-parking' | 'no-stopping-left' | 'no-stopping-right' | 'no-stopping-both' | 'limited-stopping-left' | 'limited-stopping-right' | 'limited-stopping-both' | 'speed-30' | 'speed-20' | 'taxi-stand' | 'dead-end' | 'calm-zone-end' | 'straight-only' | 'right-only' | 'keep-right' | 'straight-or-right' | 'bus-lane' | 'cycle-track' | 'signals-ahead' | 'pedestrians-warning' | SignPlateKind

/** Plates half as high as wide that hang below a sign */
export type SignPlateKind = 'cycles-free' | 'fire-access' | 'monday-morning' | 'ticket-only' | 'residents' | 'half-hour' | 'taxi-free'

/** Metro entrance; front is the index of the outline edge with the doors */
export interface Pavilion { outline: Point2[]; front: number; number: string; roof: string }

export type LampKind = 'triple' | 'double' | 'twin' | 'single' | 'bell' | 'bent' | 'slim' | 'historic' | 'historic-wall' | 'iron-bells' | 'iron-pair'

/** Tram mast: x, z, then x and z of the contact wire it holds */
export type Mast = [number, number, number, number]

/** Everything along the streets that photos show, from scripts/street_bridges.py and scripts/street_objects.py */
export interface Street {
  rise: Rise
  decks: Deck[]
  /** Bridge walls as x, z, foot and top height */
  masonry: number[][][]
  /** x, z, half width, 1 when square or 2 when eight-sided with a wide capital, top height */
  columns: number[][]
  /** Lane lines on the avenue bridge: x, z, direction x, direction z, length, width */
  deckMarks: number[][]
  barriers: Barrier[]
  /** kind, x, z, angle of the front, and the poster when a photo shows its colours */
  objects: [StreetObjectKind, number, number, number, number?][]
  /** Small things on the ground and at the kerbs: kind, x, z, angle of the front */
  details: [StreetDetailKind, number, number, number][]
  /** What solved photos show beside the streets */
  props: PhotoProp[]
  /** Where the kerb is lowered for a crossing: x, z */
  ramps: Point2[]
  pavilions: Pavilion[]
  gasPipes?: GasPipe[]
  hedges: Point2[][]
  /** Dense hedges cut to a box, from area-keys.json */
  clippedHedges?: ClippedHedge[]
  masts: Mast[]
  /** Wires across a street: x, z and height above the ground of both ends */
  cables: [number, number, number, number, number, number][]
  /** Outlines and open walls of objects that stop a walker */
  solids: Point2[][]
  screens: Point2[][]
  /** Edges of high platforms as x, z and height of the top: walkers step down over them, but do not get under the platform from the tracks */
  ledges?: [number, number, number][][]
  /** Buildings that are drawn as pavilions, kiosks or shelters instead */
  replaced: number[]
}

/** Running track or court: middle, direction of the long side, size and radius of the corners */
export interface SportsGround { kind: 'track' | 'basketball' | 'volleyball' | 'plain'; colour: string; x: number; z: number; dx: number; dz: number; length: number; width: number; radius: number }

export interface Area {
  halfX: number
  halfZ: number
  walk: { x: number; z: number }
  terrain: Terrain
  /** Buildings of their own shape, built by src/world/landmark */
  landmarks?: Landmark[]
  buildings: Building[]
  /** Road edges, with the road on the right-hand side */
  curbs: Point2[][]
  /** Edges of paths, drives and yards without a kerb where shovels heap up snow, with the cleared ground on the right-hand side; made by scripts/bake-heap-lines.py */
  heaps?: Point2[][]
  /** x, z, direction x, direction z, length, width, and 1 when yellow */
  marks: number[][]
  /** x, z, direction x, direction z, value of the OSM turn:lanes tag */
  arrows: [number, number, number, number, string][]
  /** Middle lines of the steel barriers between opposite carriageways */
  medians: Point2[][]
  /** species, x, z, height, crown radius, 1 when the tree is guessed, and how far a leaning one moves in x and z per metre of height */
  trees: [string, number, number, number, number, number, number?, number?][]
  /** x, z, angle of the arm, kind, and 1 when it stands on a bridge */
  lamps: [number, number, number, LampKind, number][]
  /** kind, x, z, angle the sign faces, and the height of its upper edge where it is known; signs at the same x and z share a pole */
  signs: [RoadSignKind, number, number, number, number?][]
  /** x, z, angle */
  benches: number[][]
  passages: Passage[]
  /** Middle (x, z) and radius of yards whose kerbs are painted */
  paintedYards: [number, number, number][]
  /** Places inside those yards where photos show bare kerbs: x, z, radius */
  plainKerbs: [number, number, number][]
  /** Kerbs level with the road: x, z, radius */
  sunkKerbs?: [number, number, number][]
  tracks: { kind: string; points: Point2[]; onDeck: number }[]
  sports: SportsGround[]
  street: Street
  /** Only places with a railway have one */
  railway?: Railway
  /** Level still water, see src/world/water/ponds.ts */
  ponds?: Pond[]
  beyond: Beyond
}

/** Outline in the bank and height of the water; its surroundings are photographed from a spot above it, and walls are the lines west, east, north and south of it on which most of what it mirrors stands */
export interface Pond { ring: Point2[]; level: number; mirror: { at: Point2; walls: [number, number, number, number] } }
