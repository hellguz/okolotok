import { Vector3 } from 'three/webgpu'
import type { Leaf } from './mesh-tree'

/** Tries to find the spacing that leaves the wanted number of tips */
const tries = 5

/** About as many places as wanted out of those of the leaves, evenly spread, so no part of a bare crown is a dark clump; hollow widens the spacing towards the heart of the crown */
export function pickTwigTips({ leaves, random, count, hollow }: { leaves: Leaf[]; random: () => number; count: number; hollow: number }) {
  const places = shuffle({ places: leaves.map(({ position }) => position), random })
  const low = new Vector3(Infinity, Infinity, Infinity)
  const high = new Vector3(-Infinity, -Infinity, -Infinity)
  for (const place of places) {
    low.min(place)
    high.max(place)
  }
  const middle = low.clone().lerp(high, 0.5)
  const half = high.clone().sub(low).multiplyScalar(0.5)
  const widening = places.map((place) => 1 + hollow * Math.max(1 - place.clone().sub(middle).divide(half).length(), 0))
  let spacing = Math.cbrt((half.x * half.y * half.z * 4) / count)
  let tips: Vector3[] = []
  for (let i = 0; i < tries; i++) {
    tips = thinOut({ places, widening, spacing, low, high })
    if (Math.abs(tips.length / count - 1) < 0.08) break
    spacing *= Math.cbrt(Math.max(tips.length / count, 0.2))
  }
  return tips
}

/** Keeps a place only if none kept before is too close. Runs through thousands of places with dozens of cells each, so it works on plain numbers: first holds the last place kept in each cell, before the one kept there before it */
function thinOut({ places, widening, spacing, low, high }: { places: Vector3[]; widening: number[]; spacing: number; low: Vector3; high: Vector3 }) {
  const kept: Vector3[] = []
  const widest = widening.reduce((most, value) => Math.max(most, Math.ceil(value)), 0)
  const [left, bottom, back] = low.toArray().map((value) => Math.floor(value / spacing) - widest)
  const [wide, tall, deep] = [high.x - left * spacing, high.y - bottom * spacing, high.z - back * spacing].map((value) => Math.floor(value / spacing) + widest + 2)
  const first = new Int32Array(wide * tall * deep).fill(-1)
  const before = new Int32Array(places.length)
  const [xs, ys, zs] = [new Float64Array(places.length), new Float64Array(places.length), new Float64Array(places.length)]
  const around = Array.from({ length: widest + 1 }, (_, reach) => listCells({ reach, wide, tall }))
  for (let i = 0; i < places.length; i++) {
    const { x, y, z } = places[i]
    const room = spacing * widening[i]
    const cell = ((Math.floor(z / spacing) - back) * tall + Math.floor(y / spacing) - bottom) * wide + Math.floor(x / spacing) - left
    if (isTaken({ cells: around[Math.ceil(widening[i])], cell, first, before, xs, ys, zs, x, y, z, square: room * room })) continue
    const number = kept.length
    xs[number] = x
    ys[number] = y
    zs[number] = z
    before[number] = first[cell]
    first[cell] = number
    kept.push(places[i])
  }
  return kept
}

function isTaken({ cells, cell, first, before, xs, ys, zs, x, y, z, square }: { cells: Int32Array; cell: number; first: Int32Array; before: Int32Array; xs: Float64Array; ys: Float64Array; zs: Float64Array; x: number; y: number; z: number; square: number }) {
  for (let k = 0; k < cells.length; k++) {
    for (let other = first[cell + cells[k]]; other >= 0; other = before[other]) {
      const dx = xs[other] - x
      const dy = ys[other] - y
      const dz = zs[other] - z
      if (dx * dx + dy * dy + dz * dz < square) return true
    }
  }
  return false
}

/** Steps to the cells around one, the nearest first, as those most likely hold a place that is too close */
function listCells({ reach, wide, tall }: { reach: number; wide: number; tall: number }) {
  const steps = Array.from({ length: reach * 2 + 1 }, (_, i) => i - reach)
  const cells = steps.flatMap((dz) => steps.flatMap((dy) => steps.map((dx) => ({ step: (dz * tall + dy) * wide + dx, far: dx * dx + dy * dy + dz * dz }))))
  return Int32Array.from(cells.sort((a, b) => a.far - b.far), ({ step }) => step)
}

function shuffle({ places, random }: { places: Vector3[]; random: () => number }) {
  return places.map((place) => ({ place, key: random() })).sort((a, b) => a.key - b.key).map(({ place }) => place)
}
