import { MathUtils } from 'three/webgpu'
import type { DriftPlan } from './drift'
import { findHeapAge } from './find-heap-age'
import { findUnevenness } from './find-unevenness'
import { roundEnds } from './round-ends'
import type { LyingSnow, SnowPlan } from './snow-sheet'
import type { WeatherStores } from './weather-stores'

/** Shares of the usual height at which a heap has become the snow around it, and at which it begins to */
const runOut = { low: 0.1, high: 0.8 }

/** Metres of height per metre along a ridge over which its lumps are evened out: high snow slumps */
const slumped = 0.13
/** Share of the snow around it that a bank swallows instead of lying on it */
const swallowed = 0.75
/** How much dirtier an old bank is and how deep it is pitted: share of its height and metres at most */
const old = { soil: 0.36, pits: 0.5, deepest: 0.12 }
/** Metres of snow on open ground below which nobody clears any more, so that heaps just lie there */
const cleared = 0.05

/** Metres by which the rim of a heap hides below the snow around it, and height of the heap from which nothing hides */
const rim = { below: 0.03, whole: 0.03 }

/** What is left at a row of a heap, 0-1, and how far the ground shows there */
export interface Melted { kept: number; bare: number }

interface Heaps {
  plans: DriftPlan[]
  /** Height in metres where a plan says 1 */
  metres: (stores: WeatherStores) => number
  /** Whether people take it away where they clear the ground */
  isCarted?: boolean
  /** Whether it stands on the ground, not on the snow there */
  isBank?: boolean
  /** What warmth has taken away again, row by row */
  meltedAt?: (options: { stores: WeatherStores; row: number }) => Melted
}

/** Gives drifts, which are planned per metre of snow, their height for the snow that lies now, together with the snow on the ground there */
export function heapDrifts({ plans, metres, isCarted = false, isBank = false, meltedAt }: Heaps): SnowPlan[] {
  return plans.map(({ x, z, create }) => ({ x, z, create: (snow) => heap({ create, height: metres(snow.stores), isCarted, isBank, meltedAt, snow }) }))
}

function heap({ create, height, isCarted, isBank, meltedAt, snow }: { create: DriftPlan['create']; height: number; isCarted: boolean; isBank: boolean; meltedAt: Heaps['meltedAt']; snow: LyingSnow }) {
  if (height < 0.004) return undefined
  const { rows: planned, soil, isOnGround = false, ends } = create()
  const reach = Math.round(height / slumped)
  const { stores } = snow
  const rows = ends ? roundEnds({ rows: planned.map((row) => row.map((corner, i) => ({ ...corner, rise: even({ row, i, reach }) }))), ends, clearedAt: snow.clearedAt }) : planned
  const age = isBank ? findHeapAge(stores) : 0
  return {
    soil: soil.map((dirt) => dirt + age * old.soil),
    isOnGround,
    rows: rows.map((row, r) => row.map(({ x, y, z, sky = { x, z } }, i) => {
      const { kept, bare } = meltedAt?.({ stores, row: r }) ?? whole
      const rise = ends ? row[i].rise : even({ row, i, reach })
      const depth = snow.depthAt({ x, z })
      const share = isCarted && stores.depths.openGround > cleared ? Math.min((depth / stores.depths.openGround) * 1.5, 1) : 1
      const raised = rise * height * share
      const added = Math.max(raised - age * findPit({ x, z, height: raised }) - (isBank ? depth * swallowed : 0), 0) * (1 - snow.clearedAt({ x, z }))
      // the rim goes below the snow around it, so that no edge shows
      const up = (rise > 0 ? depth + added - rim.below * (1 - MathUtils.smoothstep(added, 0, rim.whole)) : depth + rise * Math.max(height, 0.1)) * kept
      return { x: sky.x, y, z: sky.z, outX: x - sky.x, outZ: z - sky.z, up, blend: 1 - MathUtils.smoothstep(Math.min(rise, added / height), runOut.low, runOut.high), bare }
    })),
  }
}

const whole: Melted = { kept: 1, bare: 0 }

/** Metres that sun and drops have eaten into an old heap, differently at every corner of it */
function findPit({ x, z, height }: { x: number; z: number; height: number }) {
  const rough = MathUtils.clamp(findUnevenness({ x: x * 0.7, z: z * 0.7 }) - 0.55, 0, 0.8)
  // pits in the thin foot would cut its edge into teeth
  return Math.min(Math.max(height, 0) * old.pits, old.deepest) * rough * 1.25 * MathUtils.smoothstep(height, 0.06, 0.32)
}

/** Mean along a row; less far towards its ends, where the next piece goes on with the same value */
function even({ row, i, reach }: { row: { rise: number }[]; i: number; reach: number }) {
  const most = Math.min(reach, i, row.length - 1 - i)
  let sum = 0
  for (let k = i - most; k <= i + most; k++) sum += row[k].rise
  return sum / (most * 2 + 1)
}
