import { MathUtils } from 'three/webgpu'
import type { Area } from '../world/area'
import { groundHeight } from '../world/ground-height'
import type { CarSpot } from './car-spot'
import { doorStep } from './car-traces'
import { findUnevenness } from './find-unevenness'
import { fromCarMetres } from './from-car-metres'
import { pickTraceCare } from './pick-trace-care'
import type { LyingSnow, SnowPlan, SnowPoint } from './snow-sheet'

const { clamp, lerp, smoothstep } = MathUtils
/** Metres between two points */
const step = 0.1
/** Metres of snow from which boots leave a trodden place, share of it that they leave and the most */
const trodden = { from: 0.04, share: 0.45, most: 0.16 }
/** Boots: how many steps, half their length and width in metres, share of the trodden snow that they sink into it and the most metres */
const boots = { count: 16, long: 0.15, wide: 0.055, share: 0.6, most: 0.045 }
/** Metres over which the snow falls from the edge to the trodden place */
const slope = 0.42
/** Metres from the edge to the middle of its round corners */
const round = doorStep.rim + 0.6

interface Print { along: number; aside: number; cos: number; sin: number }

/** Snow trodden down by the driver's door of cars that people drove, dug out or scraped */
export function planDoorSteps({ area, spots }: { area: Area; spots: CarSpot[] }): SnowPlan[] {
  return spots.filter(({ isGone }) => !isGone).map((spot) => ({ x: spot.x, z: spot.z, create: (snow) => {
    if (snow.stores.depths.openGround < trodden.from || pickTraceCare({ spot, stores: snow.stores }) === undefined) return undefined
    return createStep({ area, spot, snow })
  } }))
}

function createStep({ area, spot, snow }: { area: Area; spot: CarSpot; snow: LyingSnow }) {
  const side = spot.box.min.z
  const [long, wide] = [Math.round((doorStep.to - doorStep.from) / step), Math.round((doorStep.out + 0.2) / step)]
  const lies = snow.findAround(spot)
  const prints = Array.from({ length: boots.count }, (_, i) => createPrint({ i, spot }))
  const rows = Array.from({ length: wide + 1 }, (_, r) => Array.from({ length: long + 1 }, (_, k): SnowPoint => {
    const [along, aside] = [doorStep.from + k * step, side + 0.2 - r * step]
    const { x, z } = fromCarMetres({ spot, along, aside })
    const y = groundHeight({ area, x, z })
    const depth = lies({ x, z })
    const rough = findUnevenness({ x: x * 1.4, z: z * 1.4 })
    const inside = Math.min(along - doorStep.from, doorStep.to - along, aside - side + doorStep.out) - doorStep.rim
    // round corners and an edge that wanders
    const corner = Math.hypot(Math.max(round - (along - doorStep.from), round - (doorStep.to - along), 0), Math.max(round - (aside - side + doorStep.out), 0))
    const share = smoothstep(Math.min(inside, 0.6 - corner) + (rough - 0.9) * 0.2, 0.02, slope)
    const floor = Math.min(depth * trodden.share, trodden.most) * (0.7 + rough * 0.35)
    const sinks = Math.max(...prints.map((print) => press({ print, along, aside: aside - side })))
    const up = lerp(depth, floor - Math.min(floor * boots.share, boots.most) * sinks, inside <= 0.001 - doorStep.rim ? 0 : share)
    return { x, y, z, outX: 0, outZ: 0, up: depth < 0.03 ? -0.03 : up, blend: 1 - share * 0.7, bare: share * (0.12 + sinks * 0.25) }
  }))
  return { rows, soil: rows.map(() => 0), isOnGround: true, isFine: true }
}

/** Steps along the car and in and out of the door, others for every car */
function createPrint({ i, spot: { chance } }: { i: number; spot: CarSpot }): Print {
  const pick = (n: number) => (Math.abs(Math.sin((chance * 97 + i * 12.9898 + n * 78.233) * 3.7)) * 437.58) % 1
  const angle = (pick(0) - 0.5) * 1.3 + (i % 3 === 0 ? Math.PI / 2 : 0)
  return { along: lerp(doorStep.from + doorStep.rim + 0.35, doorStep.to - doorStep.rim - 0.35, pick(1)), aside: -lerp(0.12, doorStep.out - doorStep.rim - 0.3, pick(2)), cos: Math.cos(angle), sin: Math.sin(angle) }
}

/** How deep a boot has sunk in at a place, 0-1 */
function press({ print, along, aside }: { print: Print; along: number; aside: number }) {
  const [dx, dz] = [along - print.along, aside - print.aside]
  const [u, w] = [dx * print.cos + dz * print.sin, dz * print.cos - dx * print.sin]
  return clamp(1.6 - Math.hypot(u / boots.long, w / boots.wide) * 0.9, 0, 1)
}
