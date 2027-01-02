import { Color, Vector3 } from 'three/webgpu'
import { createRandom } from '../../geometry/create-random'
import { Face } from '../../geometry/face'
import { createSignWall } from '../../signs/create-sign-wall'
import type { WallSign } from '../../signs/sign-data'
import { addFootDirt } from '../add-foot-dirt'
import type { Area, Building, WallSpot } from '../area'
import type { Entrance, Layers } from '../facade-job'
import { facadeStyles } from '../facade-styles'
import type { SignWall } from '../sign-wall'
import type { Traces } from '../traces'
import { addWallDirt } from '../weathering/add-wall-dirt'
import { pickUpkeep } from '../weathering/pick-upkeep'
import { addLowerFloors } from './add-lower-floors'
import { addTownBands } from './add-town-bands'
import { addTownRoof } from './add-town-roof'
import { addTownWall } from './add-town-wall'
import { findLayer } from './find-layer'
import type { TownDesign } from './town-design'
import type { TownColours, TownJob } from './town-job'

/** Plaster in the old town is kept clean */
const soiling = 0.45

/** House of a German old town: plastered walls with their mouldings, windows, doors and shops under a steep roof */
export function addTownHouse({ area, layers, building, town, entrances, signs, traces, shopSigns, signWalls }: { area: Area; layers: Layers; building: Building; town: TownDesign; entrances: Entrance[]; signs: Map<string, number[]>; traces: Traces; shopSigns: WallSign[]; signWalls: Map<string, SignWall> }) {
  const colours = pickColours({ building, town })
  const top = building.groundTop + building.height
  const floors = stackFloors({ building, town })
  const skins = { wall: findLayer({ layers, skin: town.skin }), plinth: findLayer({ layers, skin: town.plinth.skin }), timber: findLayer({ layers, skin: 'timber' }) }
  const style = { ...facadeStyles[building.style], floor: town.floors[1] ?? town.floors[0], plinth: town.plinth.height, cornice: town.cornice.depth }
  const shared = { area, layers, building, town, colours, skins, floors, style, entrances, signs, traces, top, bottom: floors[0], soiling: soiling * pickUpkeep(building.id), random: createRandom(building.id), accent: colours.trim, parapet: colours.trim, side: undefined, isEnd: false, isPlain: false, openings: [] }
  building.rings.forEach((ring, ringIndex) => {
    ring.points.forEach(([ax, az], edge) => {
      const [bx, bz] = ring.points[(edge + 1) % ring.points.length]
      const face = new Face({ from: new Vector3(bx, 0, bz), to: new Vector3(ax, 0, az) })
      const own = addLowerFloors({ area, face, floors, plinth: town.plinth.height })
      const { street } = own
      const isSigned = shopSigns.length > 0 && ringIndex === 0
      const signWall = isSigned ? createSignWall({ face, bottom: own.floors[street], building, floor: own.floors[street + 1] - own.floors[street], top, signs: unrollSigns({ signs: shopSigns, points: ring.points, edge }) }) : undefined
      if (signWall) signWalls.set(`${building.id},${shopSigns[0].part},${edge}`, Object.assign(signWall, { upstairs: own.floors[street + 1] }))
      const job: TownJob = {
        ...shared, face, signWall, floors: own.floors, lower: own.lower, bottom: own.floors[0], ownSigns: shopSigns.filter((sign) => sign.edge === edge), plan: town.walls[ringIndex][edge], isStreet: ring.street[edge] === 1, party: ring.party[edge],
        doors: onEdge({ spots: building.doors, ringIndex, edge }).map(({ at }) => face.length - at),
        shops: onEdge({ spots: building.shops, ringIndex, edge }).map(({ at, name }) => ({ u: face.length - at, name })),
      }
      if (face.length > 1) {
        addFootDirt(job)
        addWallDirt(job)
      }
      addTownWall(job)
    })
    addTownBands({ layers, building, town, ring, ringIndex, floors, top, colours })
  })
  addTownRoof({ area, layers, building, town, top, colours })
}

function pickColours({ building, town }: { building: Building; town: TownDesign }): TownColours {
  const [wall, trim] = [new Color(building.wall), new Color(building.trim)]
  return { wall, trim, base: wall.clone().lerp(trim, 0.3).multiplyScalar(0.94), plinth: new Color(town.plinth.colour), frame: new Color(town.frame), door: new Color(town.door.colour), roof: new Color(building.roofColour) }
}

function stackFloors({ building, town }: { building: Building; town: TownDesign }) {
  const floors = [building.groundTop + town.plinth.height]
  for (const height of town.floors) floors.push(floors[floors.length - 1] + height)
  return floors
}

/** Signs of the whole house as if its walls lay in one line with this edge, so that a corner shop keeps its wares round the corner */
function unrollSigns({ signs, points, edge }: { signs: WallSign[]; points: number[][]; edge: number }) {
  const lengths = points.map(([x, z], i) => Math.hypot(points[(i + 1) % points.length][0] - x, points[(i + 1) % points.length][1] - z))
  const round = sum(lengths)
  const half = lengths[edge] / 2
  return signs.map((sign) => {
    const away = sum(lengths.slice(0, sign.edge)) + sign.at - sum(lengths.slice(0, edge)) - half
    return { ...sign, at: half + away - Math.round(away / round) * round }
  })
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0)
}

function onEdge<T extends WallSpot>({ spots, ringIndex, edge }: { spots: T[]; ringIndex: number; edge: number }) {
  return spots.filter((spot) => spot.ring === ringIndex && spot.edge === edge)
}
