import { Color } from 'three/webgpu'
import { config } from '../config'
import type { Area, LampKind } from '../world/area'
import type { Entrance } from '../world/facade-job'
import { groundHeight } from '../world/ground-height'
import { scatter } from '../world/scatter'
import { packLamps } from './lamp-list'
import { lampRankAt } from './lamp-rank'
import { rasteriseRoofs } from './rasterise-roofs'

/** Where all lamps are and which of them reach each cell of a grid, see StreetLamps.buffer for the numbers in data */
export interface LampPlan { data: Float32Array; grid: { cell: number; columns: number; rows: number; halfX: number; halfZ: number; start: number; least: number; shadows: number }; posts: { x: number; z: number }[]; /** Metres that houses reach up above every square metre, rounded up */ roofs: { heights: Uint8Array<ArrayBuffer>; columns: number; rows: number }; streetCount: number }

/** Metres per cell of the grid that knows which lamps are near */
export const lampCell = 4
const cell = lampCell
/** Metres per cell of the plan of the houses that stand between lamps and cells */
export const roofCell = 1
const fine = roofCell
/** Metres around the ends of a ray that may touch a house, since lamps hang and light falls close to walls */
const slack = 1.5
/** Lower roofs, in metres, stop no light */
export const leastRoof = 3
/** Spots of a cell that a lamp may see, in metres from its middle: one is enough, so that walls inside a cell stay lit */
const probes = [[0, 0], [-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]
/** Corners of a cell and its middle, from there */
const corners = [[0, 0], [-cell / 2, -cell / 2], [cell / 2, -cell / 2], [-cell / 2, cell / 2], [cell / 2, cell / 2]]
/** Head height, reach of the arm, light compared with one road lamp, radius of the pool, colour, and width of the glass next to config.lampShadows.glass */
const kinds: Record<LampKind, { height: number; reach: number; power: number; radius: number; colour: string; glass: number }> = {
  triple: { height: 11.6, reach: 1, power: 2, radius: 42, colour: '#ffdfba', glass: 1.5 },
  double: { height: 11.1, reach: 2.3, power: 1.6, radius: 42, colour: '#ffdfba', glass: 1.2 },
  twin: { height: 10.8, reach: 0, power: 1.6, radius: 38, colour: '#ffdfba', glass: 1.2 },
  single: { height: 9.2, reach: 2.1, power: 0.9, radius: 36, colour: '#ffeeda', glass: 1 },
  bell: { height: 3.6, reach: 0.66, power: 0.3, radius: 20, colour: '#ffc68a', glass: 1.8 },
  bent: { height: 4.45, reach: 0.8, power: 0.29, radius: 24, colour: '#fff0dc', glass: 0.8 },
  slim: { height: 4.48, reach: 0.27, power: 0.29, radius: 24, colour: '#ffc98e', glass: 1 },
  historic: { height: 4.1, reach: 0, power: 0.55, radius: 24, colour: '#ffd9a8', glass: 2 },
  'historic-wall': { height: 3.3, reach: 0.6, power: 0.22, radius: 18, colour: '#ffd9a8', glass: 1.2 },
  'iron-bells': { height: 7.1, reach: 0, power: 0.9, radius: 32, colour: '#ffdfba', glass: 1.4 },
  'iron-pair': { height: 3.9, reach: 0, power: 0.45, radius: 22, colour: '#ffd9a8', glass: 1.2 },
}
/** The same width for the small lamps above doors */
const entranceGlass = 0.7
/** Lamps this close to the rails belong to the tram street, which kept its old orange ones */
const tramReach = 22

/** Lists for every cell the lamps that light it; takes most of a second, so a worker does it */
export function planLamps({ area, entrances }: { area: Area; entrances: Entrance[] }): LampPlan {
  const [columns, rows] = [Math.round((area.halfX * 2) / cell), Math.round((area.halfZ * 2) / cell)]
  const lamps = [...area.lamps.map((_, index) => findStreetLamp({ area, index })), ...entrances.map(findEntranceLamp)]
  const posts = [...area.lamps.map(([x, z]) => ({ x, z })), ...entrances.map(({ x, z }) => ({ x, z }))]
  const start = lamps.length * 2
  const grid = { cell, columns, rows, halfX: area.halfX, halfZ: area.halfZ, start, least: start + columns * rows, shadows: start + columns * rows * 2 }
  const data = new Float32Array((lamps.length * 3 + columns * rows * 2) * 4)
  lamps.forEach(({ x, y, z, height, power, radius, colour, glass }, i) => {
    data.set([x, y, z, radius, colour.r * power, colour.g * power, colour.b * power, height], i * 8)
    data.set([-1, -1, 0, glass], (grid.shadows + i) * 4)
  })
  const plan = { columns: Math.round((area.halfX * 2) / fine), rows: Math.round((area.halfZ * 2) / fine) }
  const roofs = rasteriseRoofs({ area, cell: fine, ...plan })
  // as the shader counts it, by green, which always lies between the other two
  const greens = lamps.map(({ power, colour }) => power * colour.g)
  // the highest rank that each cell leaves out, and all ranks together at its corners
  const listed: { index: number; rank: number }[][] = []
  const [missing, total] = [new Float32Array(columns * rows), new Float32Array((columns + 1) * (rows + 1))]
  for (let i = 0; i < columns * rows; i++) {
    const [column, row] = [i % columns, Math.floor(i / columns)]
    const [x, z] = [(column + 0.5) * cell - area.halfX, (row + 0.5) * cell - area.halfZ]
    const near = lamps
      .flatMap((lamp, index) => {
        const distance = Math.hypot(lamp.x - x, lamp.z - z)
        if (distance > lamp.radius + cell) return []
        return [{ index, lamp, rank: Math.max(...corners.map(([aside, along]) => lampRankAt({ ...lamp, power: greens[index], squared: (lamp.x - x - aside) ** 2 + (lamp.z - z - along) ** 2 }))) }]
      })
      .filter(({ rank }) => rank > 0)
      .sort((a, b) => b.rank - a.rank)
    const seen = pickSeen({ near, isSeen: ({ lamp }) => probes.some(([aside, along]) => !isBlocked({ roofs, columns: plan.columns, height: lamp.height, from: [lamp.x + area.halfX, lamp.z + area.halfZ], to: [x + area.halfX + aside, z + area.halfZ + along] })) })
    listed.push(seen.slice(0, config.lamps.perCell))
    missing[i] = seen[config.lamps.perCell]?.rank ?? 0
    total[row * (columns + 1) + column] = seen.reduce((sum, { lamp, index }) => sum + lampRankAt({ ...lamp, power: greens[index], squared: (lamp.x - x + cell / 2) ** 2 + (lamp.z - z + cell / 2) ** 2 }), 0)
  }
  const least = findLeast({ missing, total, columns, rows })
  for (let i = 0; i < columns * rows; i++) {
    const corner = i + Math.floor(i / columns)
    const ends = [least[corner], least[corner + 1], least[corner + columns + 1], least[corner + columns + 2]]
    data.set(ends, (grid.least + i) * 4)
    // the others would count for nothing anywhere in the cell
    data.set(packLamps(listed[i].filter(({ rank }) => rank > Math.min(...ends)).map(({ index }) => index)), (grid.start + i) * 4)
  }
  return { data, grid, posts, roofs: { heights: Uint8Array.from(roofs, (height) => Math.min(Math.ceil(height), 255)), ...plan }, streetCount: area.lamps.length }
}

/** A lamp in the street; dirt, age and different bulbs make each a little different */
function findStreetLamp({ area, index }: { area: Area; index: number }) {
  const { spread, warmth, aged, agedPower } = config.lamps
  const { glass: usualGlass, glassSpread } = config.lampShadows
  const [x, z, angle, kind] = area.lamps[index]
  const { height, reach, power: usual, radius, colour: usualColour, glass } = kinds[kind]
  const [strength, tint, width] = [3, 5, 11].map((seed) => scatter(index % 997, seed) - 0.5)
  const colour = pickColour({ area, x, z, kind, index, colour: usualColour })
  const power = usual * (1 + strength * spread) * (colour === aged ? agedPower : 1)
  return { x: x + Math.sin(angle) * reach, y: groundHeight({ area, x, z }) + height, z: z + Math.cos(angle) * reach, height, power, radius, colour: warm({ colour: new Color(colour), by: tint * 2 * warmth }), glass: usualGlass * glass * (1 + width * glassSpread) }
}

/** A lamp above a door */
function findEntranceLamp({ x, y, z, height, colour }: Entrance, index: number) {
  const { spread, warmth, entrancePower, entranceRadius } = config.lamps
  const [strength, tint] = [3, 5].map((seed) => scatter(index % 991, seed) - 0.5)
  return { x, y, z, height, power: entrancePower * (1 + strength * spread), radius: entranceRadius, colour: warm({ colour: colour.clone(), by: tint * 2 * warmth }), glass: config.lampShadows.glass * entranceGlass }
}

/** Shifts a colour between blue and red without changing its brightness much */
function warm({ colour, by }: { colour: Color; by: number }) {
  return colour.setRGB(colour.r * (1 + by * 0.5), colour.g, colour.b * (1 - by * 1.5))
}

function pickColour({ area, x, z, kind, index, colour }: { area: Area; x: number; z: number; kind: LampKind; index: number; colour: string }) {
  const { tram, renewed, renewedEvery, aged, agedEvery } = config.lamps
  if (kind === 'slim' && index % renewedEvery === 0) return renewed
  if ((kind === 'slim' || kind === 'bent') && agedEvery && index % agedEvery === 2) return aged
  if (kind !== 'single') return colour
  return area.tracks.some(({ points }) => points.some((point) => Math.hypot(point[0] - x, point[1] - z) < tramReach)) ? tram : colour
}

/** The first lamps of a list that a cell sees, and the next one that has no room; looking only until there are enough saves most of the work */
function pickSeen<Candidate>({ near, isSeen }: { near: Candidate[]; isSeen: (candidate: Candidate) => boolean }) {
  const seen: Candidate[] = []
  for (const candidate of near) {
    if (seen.length > config.lamps.perCell) break
    if (isSeen(candidate)) seen.push(candidate)
  }
  return seen
}

/** Rank at every corner of the grid below which a lamp fades out: at least that of the highest lamp missing in any cell around it, so that no lamp ends at the border of a cell, and the share config.lamps.faintest of all ranks there */
function findLeast({ missing, total, columns, rows }: { missing: Float32Array; total: Float32Array; columns: number; rows: number }) {
  return total.map((all, corner) => {
    const [column, row] = [corner % (columns + 1), Math.floor(corner / (columns + 1))]
    const around = [[-1, -1], [0, -1], [-1, 0], [0, 0]].map(([dx, dz]) => {
      const [c, r] = [column + dx, row + dz]
      return c < 0 || r < 0 || c >= columns || r >= rows ? 0 : missing[r * columns + c]
    })
    return Math.max(all * config.lamps.faintest, ...around)
  })
}

/** A house between a lamp of some height and a spot, in metres from the corner of the area; light may pass above low ones */
function isBlocked({ roofs, columns, height, from, to }: { roofs: Float32Array; columns: number; height: number; from: [number, number]; to: [number, number] }) {
  const [wayX, wayZ] = [to[0] - from[0], to[1] - from[1]]
  const way = Math.hypot(wayX, wayZ)
  for (let gone = slack; gone < way - slack; gone += fine * 0.7) {
    const column = Math.floor((from[0] + (wayX * gone) / way) / fine)
    const row = Math.floor((from[1] + (wayZ * gone) / way) / fine)
    if (roofs[row * columns + column] > Math.max(height * (1 - gone / way), leastRoof)) return true
  }
  return false
}
