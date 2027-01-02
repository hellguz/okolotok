import { Vector3 } from 'three/webgpu'
import { findBone } from './find-bone'
import type { TramKit } from './tram-kit'

interface Measures { base: number; foot: number; lower: number; upper: number; gap: number; roof: number }

/** Half the distance between the arms at the feet, at the knees and at the bow */
const spread = { foot: 0.5, knee: 0.62, top: 0.42 }

/** Red pantograph of two halves that meet under one bow. Built lying flat: the lower arms point away from each other, the upper ones back; the bones raise it */
export function addDiamondPantograph({ kit: { parts, bones, isNear }, base, foot, lower, upper, gap, roof }: Measures & { kit: TramKit }) {
  const sides = isNear ? 7 : 3
  const frame = foot - 0.07
  parts.use({ bone: findBone({ bones, name: 'body' }), paint: 'red' })
  for (const z of [-0.5, 0.5]) parts.box({ min: [base - 0.75, frame - 0.025, z - 0.025], max: [base + 0.75, frame + 0.025, z + 0.025] })
  for (const x of [base - 0.72, base - gap, base + gap, base + 0.72]) parts.box({ min: [x - 0.025, frame - 0.025, -0.5], max: [x + 0.025, frame + 0.025, 0.5] })
  parts.use({ paint: 'insulator' })
  for (const x of [base - 0.7, base + 0.7]) for (const z of [-0.5, 0.5]) parts.tube({ path: [new Vector3(x, roof - 0.04, z), new Vector3(x, frame, z)], radius: 0.045, sides: isNear ? 8 : 4 })
  let top = base
  for (const [mark, way] of [['', 1], ['Back', -1]] as const) {
    const start = base + way * gap
    const knee = start + way * lower
    const end = knee - way * upper
    if (way > 0) top = end
    parts.use({ bone: findBone({ bones, name: `armLow${mark}` }), paint: 'red' })
    for (const side of [1, -1]) parts.tube({ path: [new Vector3(start, foot, side * spread.foot), new Vector3(knee, foot, side * spread.knee)], radius: 0.03, sides })
    parts.tube({ path: [new Vector3(start, foot, -spread.foot), new Vector3(start, foot, spread.foot)], radius: 0.03, sides })
    parts.use({ paint: 'carbon' })
    parts.tube({ path: [new Vector3(knee, foot, -spread.knee - 0.05), new Vector3(knee, foot, spread.knee + 0.05)], radius: 0.014, sides, hasEnds: true })
    if (isNear) for (const side of [1, -1]) parts.box({ min: [knee - 0.045, foot - 0.045, side * spread.knee - 0.035], max: [knee + 0.045, foot + 0.045, side * spread.knee + 0.035] })
    parts.use({ bone: findBone({ bones, name: `armHigh${mark}` }), paint: 'red' })
    for (const side of [1, -1]) {
      parts.tube({ path: [new Vector3(knee, foot, side * spread.knee), new Vector3(end, foot, side * spread.top)], radius: 0.016, sides })
      // one brace runs across each half, the two make a cross seen from the front
      if (side === way) parts.tube({ path: [new Vector3(knee - way * 0.1, foot, side * spread.knee), new Vector3(end + way * 0.1, foot, -side * spread.top)], radius: 0.008, sides: isNear ? 5 : 3 })
    }
  }
  parts.use({ bone: findBone({ bones, name: 'bow' }), paint: 'carbon' })
  parts.tube({ path: [new Vector3(top, foot, -spread.top - 0.04), new Vector3(top, foot, spread.top + 0.04)], radius: 0.016, sides })
  addBow({ parts, x: top, foot, isNear })
}

/** Broad curved collector whose ends bend down */
function addBow({ parts, x, foot, isNear }: { parts: TramKit['parts']; x: number; foot: number; isNear: boolean }) {
  const line = (isNear ? [-0.9, -0.88, -0.8, -0.66, -0.45, 0, 0.45, 0.66, 0.8, 0.88, 0.9] : [-0.88, -0.66, 0, 0.66, 0.88]).map((z) => {
    const past = Math.max(Math.abs(z) - 0.62, 0)
    return { z, y: foot + 0.085 - z * z * 0.05 - past ** 1.7 * 2 }
  })
  for (const at of [x - 0.1, x + 0.1]) parts.tube({ path: line.map(({ z, y }) => new Vector3(at, y - 0.02, z)), radius: 0.011, sides: isNear ? 6 : 3, hasEnds: true })
  parts.box({ min: [x - 0.035, foot + 0.05, -0.55], max: [x + 0.035, foot + 0.095, 0.55] })
  if (!isNear) return
  for (const z of [-spread.top, spread.top]) {
    parts.tube({ path: [new Vector3(x, foot, z), new Vector3(x, foot + 0.07, z)], radius: 0.014, sides: 6 })
    parts.tube({ path: [new Vector3(x - 0.1, foot + 0.055, z), new Vector3(x + 0.1, foot + 0.055, z)], radius: 0.01, sides: 5 })
  }
}
