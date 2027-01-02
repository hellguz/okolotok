import { Vector3 } from 'three/webgpu'
import { findBone } from './find-bone'
import type { TramKit } from './tram-kit'

/** Red pantograph with one knee. It is built lying flat: the lower arm points ahead, the upper one back; the bones raise it. The base stands on the roof */
export function addHalfPantograph({ kit: { parts, bones, isNear }, body, base, foot, lower, upper, roof }: { kit: TramKit; body: string; base: number; foot: number; lower: number; upper: number; roof: number }) {
  const sides = isNear ? 8 : 4
  const knee = base + lower
  const top = knee - upper
  parts.use({ bone: findBone({ bones, name: body }), paint: 'red' })
  const frame = foot - 0.1
  for (const z of [-0.42, 0.42]) parts.box({ min: [base - 0.35, frame - 0.03, z - 0.03], max: [base + 0.75, frame + 0.03, z + 0.03] })
  for (const x of [base - 0.32, base + 0.7]) parts.box({ min: [x - 0.03, frame - 0.03, -0.42], max: [x + 0.03, frame + 0.03, 0.42] })
  parts.tube({ path: [new Vector3(base, foot, -0.45), new Vector3(base, foot, 0.45)], radius: 0.035, sides, hasEnds: true })
  parts.use({ paint: 'insulator' })
  for (const x of [base - 0.32, base + 0.7]) for (const z of [-0.42, 0.42]) parts.tube({ path: [new Vector3(x, roof, z), new Vector3(x, frame - 0.03, z)], radius: 0.05, sides })
  parts.use({ bone: findBone({ bones, name: 'armLow' }), paint: 'red' })
  parts.tube({ path: [new Vector3(base, foot, 0), new Vector3(knee, foot, 0)], radius: 0.045, sides })
  parts.tube({ path: [new Vector3(base - 0.05, foot - 0.12, 0.12), new Vector3(knee - 0.12, foot - 0.1, 0.06)], radius: 0.014, sides: 5 })
  parts.box({ min: [knee - 0.09, foot - 0.12, -0.11], max: [knee + 0.09, foot + 0.07, 0.11], bevel: isNear ? 0.02 : 0 })
  parts.use({ bone: findBone({ bones, name: 'armHigh' }) })
  for (const side of [1, -1]) parts.tube({ path: [new Vector3(knee, foot, side * 0.05), new Vector3(knee - 0.4, foot, side * 0.1), new Vector3(top, foot, side * 0.3)], radius: 0.022, sides })
  parts.tube({ path: [new Vector3(top, foot, -0.45), new Vector3(top, foot, 0.45)], radius: 0.016, sides })
  addBow({ parts, bone: findBone({ bones, name: 'bow' }), top, foot, sides })
}

/** Two carbon strips with horns that bend down at the sides, and the green light on them */
function addBow({ parts, bone, top, foot, sides }: { parts: TramKit['parts']; bone: number; top: number; foot: number; sides: number }) {
  parts.use({ bone })
  for (const x of [top - 0.17, top + 0.17]) {
    const horns = [-0.88, -0.78, -0.62, 0.62, 0.78, 0.88].map((z) => new Vector3(x, foot + 0.07 - Math.max(Math.abs(z) - 0.6, 0) ** 1.5 * 1.3, z))
    parts.use({ paint: 'red' })
    parts.tube({ path: horns, radius: 0.014, sides, hasEnds: true })
    parts.use({ paint: 'carbon' })
    parts.box({ min: [x - 0.02, foot + 0.075, -0.56], max: [x + 0.02, foot + 0.1, 0.56] })
    parts.use({ paint: 'greenLine' })
    parts.box({ min: [x + (x > top ? 0.02 : -0.03), foot + 0.075, -0.6], max: [x + (x > top ? 0.03 : -0.02), foot + 0.09, 0.6] })
  }
  parts.use({ paint: 'red' })
  for (const z of [-0.4, 0.4]) parts.tube({ path: [new Vector3(top - 0.17, foot + 0.05, z), new Vector3(top, foot, z), new Vector3(top + 0.17, foot + 0.05, z)], radius: 0.012, sides })
}
