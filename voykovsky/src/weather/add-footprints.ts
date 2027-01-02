import { createRandom } from '../geometry/create-random'
import { addGrain } from './add-grain'

/** Metres across the tile of trodden snow, how it is turned on the map, which is along the streets here, and the middle of the lonely track in it as a share */
export const trailTile = { width: 6.8, turn: (-23 * Math.PI) / 180, lonely: 0.5 }

/** Metres: length and half width of a boot, how much narrower its waist is, between two steps, and from the middle of a track to a foot */
const boot = { length: 0.3, half: 0.053, waist: 0.24 }
const pace = trailTile.width / 10
const apart = 0.085
/** Angle by which toes point outwards */
const outwards = 0.13
/** Metres that a boot sinks and pushes up around it */
const [sunk, pushed] = [0.03, 0.006]
/** Metres by which a track leaves its straight line */
const sway = 0.16

/** People who walked across the tile: the side they went along, where, which way, and how fresh their steps are */
const walks: { isDown: boolean; at: number; way: number; depth: number }[] = [
  { isDown: false, at: trailTile.lonely, way: 1, depth: 1 },
  { isDown: false, at: 0.17, way: 1, depth: 0.95 }, { isDown: false, at: 0.255, way: 1, depth: 0.8 }, { isDown: false, at: 0.33, way: -1, depth: 0.55 },
  { isDown: false, at: 0.72, way: -1, depth: 0.9 }, { isDown: false, at: 0.79, way: 1, depth: 0.5 }, { isDown: false, at: 0.9, way: -1, depth: 0.65 },
  { isDown: true, at: 0.3, way: 1, depth: 0.8 }, { isDown: true, at: 0.77, way: -1, depth: 0.6 },
]
/** Older steps, half filled again, on the beaten strips */
const old = 420

interface Step { x: number; y: number; heading: number; side: number; depth: number; soft: number }

/** Presses tracks of people into a square of heights in metres, left and right in turn, that go on in the next tile */
export function addFootprints({ heights, size }: { heights: Float32Array; size: number }) {
  const random = createRandom(977)
  const crumble = new Float32Array(size * size)
  addGrain({ heights: crumble, size, count: 97, weight: 1, seed: 371 })
  addGrain({ heights: crumble, size, count: 211, weight: 0.8, seed: 372 })
  for (let i = 0; i < old; i++) press({ heights, crumble, size, random, step: createOldStep(random) })
  for (const walk of walks) for (const step of createTrack({ ...walk, random })) press({ heights, crumble, size, random, step })
}

function createOldStep(random: () => number): Step {
  const isAlong = random() < 0.7
  const strip = random() < 0.6 ? 0.25 : 0.81
  const [along, aside] = [random(), strip + (random() + random() - 1) * 0.16]
  const heading = (isAlong ? 0 : Math.PI / 2) + (random() < 0.5 ? Math.PI : 0) + (random() + random() - 1) * 0.9
  return { x: along * trailTile.width, y: aside * trailTile.width, heading, side: random() < 0.5 ? 1 : -1, depth: 0.15 + random() * 0.3, soft: 0.03 + random() * 0.03 }
}

/** Ten steps, an even number, so that left follows right across the edge of the tile */
function createTrack({ isDown, at, way, depth, random }: { isDown: boolean; at: number; way: number; depth: number; random: () => number }): Step[] {
  const [start, bend] = [random() * Math.PI * 2, random() * Math.PI * 2]
  return Array.from({ length: 10 }, (_, i) => {
    const side = i % 2 ? 1 : -1
    const along = (i + 0.5) * pace + (random() - 0.5) * 0.07
    const turn = (along / trailTile.width) * Math.PI * 2
    const isLonely = at === trailTile.lonely
    const swing = isLonely ? 0.3 : 1
    const middle = at * trailTile.width + (Math.sin(turn + start) + Math.sin(turn * 2 + bend) * 0.4) * sway * swing
    const slope = ((Math.cos(turn + start) + Math.cos(turn * 2 + bend) * 0.8) * sway * swing * Math.PI * 2) / trailTile.width
    const aside = middle + side * way * apart + (random() - 0.5) * 0.03
    const heading = Math.atan(slope) + (way < 0 ? Math.PI : 0) + side * outwards + (random() - 0.5) * 0.12
    const step = { side, depth: depth * (0.8 + random() * 0.35), soft: 0.015 + (1 - depth) * 0.022 }
    return isDown ? { ...step, x: aside, y: along, heading: Math.PI / 2 - heading, side: -side } : { ...step, x: along, y: aside, heading }
  })
}

/** A boot sinks, least under its arch; the snow around crumbles up */
function press({ heights, crumble, size, random, step: { x, y, heading, side, depth, soft } }: { heights: Float32Array; crumble: Float32Array; size: number; random: () => number; step: Step }) {
  const [ahead, aside] = [Math.cos(heading), Math.sin(heading)]
  const pixel = trailTile.width / size
  const reach = boot.length / 2 + 0.03 + soft * 2.7
  const far = Math.ceil(reach / pixel)
  const [column, row] = [Math.round(x / pixel), Math.round(y / pixel)]
  const level = findLevel({ heights, size, column, row })
  const roll = (random() - 0.5) * 0.2
  for (let j = -far; j <= far; j++) {
    for (let i = -far; i <= far; i++) {
      const [dx, dy] = [(column + i) * pixel - x, (row + j) * pixel - y]
      const along = dx * ahead + dy * aside
      const across = (dy * ahead - dx * aside) * side
      const outside = findSole({ along, across })
      const at = wrap(row + j, size) * size + wrap(column + i, size)
      const loose = crumble[at]
      const inside = fade(0.5 - (outside + loose * soft * 0.35) / soft)
      const rim = fade(1 - Math.abs(outside - soft * 1.3) / (soft * 1.3 + 0.006))
      const tread = soft > 0.02 ? 0 : Math.cos((along / 0.03) * Math.PI * 2 + Math.abs(across) * 60) * 0.0007 * fade(-outside / 0.012 - 0.3)
      const arch = Math.exp(-(((along + 0.03) / 0.035) ** 2)) * 0.3
      const floor = level - sunk * depth * (1 + along * (roll * 4 - 0.9) - arch) + tread + loose * 0.0012
      heights[at] += (floor + (heights[at] - level) * 0.35 - heights[at]) * inside
      heights[at] += rim * (1 - inside) * pushed * depth * Math.max(0.55 + loose * 1.6, 0)
    }
  }
}

/** Metres outside the sole of a boot, below 0 inside */
function findSole({ along, across }: { along: number; across: number }) {
  const t = along / (boot.length / 2)
  const half = boot.half * (1 + t * 0.09 - boot.waist * Math.exp(-(((t + 0.2) / 0.3) ** 2)))
  const share = Math.max((Math.abs(t) ** 2.6 + Math.abs((across + t * 0.004) / half) ** 2.6) ** (1 / 2.6), 0.01)
  return share < 1 ? (share - 1) * half : (1 - 1 / share) * Math.hypot(along, across)
}

function findLevel({ heights, size, column, row }: { heights: Float32Array; size: number; column: number; row: number }) {
  const far = Math.round(size * 0.02)
  let sum = 0
  for (const j of [-far, 0, far]) for (const i of [-far, 0, far]) sum += heights[wrap(row + j, size) * size + wrap(column + i, size)]
  return Math.max(sum / 9, -0.012)
}

function wrap(value: number, size: number) {
  return ((value % size) + size) % size
}

function fade(value: number) {
  const t = Math.min(Math.max(value, 0), 1)
  return t * t * (3 - 2 * t)
}
