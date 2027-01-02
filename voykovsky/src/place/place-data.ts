import type { AsphaltName, PavingName } from '../materials/ground-scans'
import type { PlaceTexture } from '../materials/place-surfaces'
import type { ClimateName } from '../weather/climates/climates'
import type { PlaceLocal } from './place-local'

type Point = [number, number]
type Colour = [number, number, number]
/** Where somebody stands and looks to, metres above the ground, and how far the look goes up or down */
export interface Viewpoint { name: string; from: Point; to: Point; up: number; pitch?: number }

/** How far streets have worn, each 0-1, and the light that sand there throws back */
export interface WornStreets { /** Paint of the road that is rubbed off */ paint: number; /** Sand and dirt on kerbs */ kerbs: number; /** Stones that show in the asphalt */ stones: number; /** Hue of the asphalt, about 1 each */ tint: Colour; /** How bright the asphalt of yards is beside that of streets, 1 if left out */ yards?: number; /** Sand that lies on asphalt and paving */ sand: Colour }

/** Kinds of trees that only some places have */
export type MoreTrees = 'apple' | 'thuja' | 'forest-pine'

/** What place.json says about a place; vite.config.js picks the file by the environment variable place */
export interface PlaceData {
  /** Name of its folder */
  name: string
  /** For the tab of the browser */
  title: string
  language: string
  centre: { latitude: number; longitude: number }
  /** Metres from the middle to the edges, the same as in area.json */
  half: { x: number; z: number }
  /** Hours ahead of UTC in winter, and whether clocks go one hour forward in summer, as in the EU */
  time: { zone: number; summerTime: boolean }
  climate: ClimateName
  /** Goes before the names of all that the browser keeps, as several places may lie on one site */
  storage: string
  /** Degrees by which most streets, and the lanes of the widest road, are turned against the map; paving, patches and puddles follow */
  ground: { streetTurn: number; avenueTurn: number; /** No low stones between paths and lawn, as in a village */ hasNoEdging?: boolean; /** Narrow strips of soil beside roads stay bare, without the roots and old leaves that lie around trunks in town */ hasBareVerges?: boolean; /** Streets that sand and years have worn; without it they look looked after */ worn?: WornStreets; /** Own kinds of paving for green in the kinds map below .27, .6, .82 and above; without it the usual slabs and pavers lie there */ paving?: PavingName[]; /** Colour of bare soil in beds and around trees, where photos show another than the usual */ earth?: string; /** Roads that nobody has mended for long */ asphalt?: AsphaltName; /** Blue of soil.png says how sound the asphalt is and how tall the grass grows; dry sand lies on hard ground, and lawns are poor */ wearMap?: boolean; /** Height of the snow up to which meltwater stands on lawns, as a share of its unevenness, where a forest floor drains better than yards; without it the usual .38 */ lawnPools?: number; /** Colours of painted kerbs, else yellow and green */ kerbPaint?: 'black-white'; /** Kerbs of natural stone: the colours between which the stones vary, and half their width in metres; without it grey concrete */ stoneKerbs?: { colours: [string, string]; halfWidth: number }; /** paving-pattern.json and paving-cells.png say which paving lies where, instead of the kinds map; set by scripts/place/paving_pattern.py */ pattern?: boolean }
  /** Surfaces of walls, roofs and tracks beyond the shared ones that the place uses; only these are loaded */
  surfaces?: PlaceTexture[]
  /** Share of the contrast of a surface that the place keeps: 1 for a patched roof, less for one of new and even tiles */
  surfaceContrast?: Partial<Record<PlaceTexture, number>>
  /** Kinds of trees beyond those that every place has; listed by scripts/place/more_trees.py */
  moreTrees?: MoreTrees[]
  start: { place: Viewpoint; scene: string; view: number }
  /** Share of the usual distance up to which trees have their finest crowns, for thickets right beside the path; without it all of it */
  finestTrees?: number
  views: Viewpoint[]
  /** What closes the horizon: the blocks of a large city, which is the usual, or none, only what area.beyond holds */
  skyline?: 'city' | 'none'
  /** Shop windows show the display that signs.json names for each shop */
  displays?: boolean
  traffic: { cars: boolean; trams: boolean; people: boolean; drivesOn: 'left' | 'right' }
  /** Number plates, cars, words and leaves of the place; without it they are as in Moscow */
  local?: Omit<Partial<PlaceLocal>, 'cars'> & { cars?: Partial<PlaceLocal['cars']> }
}
