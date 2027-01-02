import { tatraShape } from './tatra-shape'
import type { BoneSpec } from './vityaz-bones'

const { bogie, wheelbase, wheelRadius, doors, pantograph: { base, foot, lower, upper, gap } } = tatraShape

/** Bones of the T3: one body, two bogies with two axles each, twelve folding door leaves and the two halves of the pantograph */
export function listTatraBones(): BoneSpec[] {
  const bogies = [bogie, -bogie].flatMap((x, i): BoneSpec[] => [
    { name: `bogie${i}`, at: [x, 0, 0] },
    ...[1, -1].map((side): BoneSpec => ({ name: `axle${i}${side > 0 ? 'a' : 'b'}`, parent: `bogie${i}`, at: [x + (side * wheelbase) / 2, wheelRadius, 0] })),
  ])
  // the outer leaf of a pair turns inwards on the door post, the inner one folds back against it
  const leaves = doors.flatMap(({ from, to }, door) => [1, -1].flatMap((way): BoneSpec[] => {
    const [post, width] = [way > 0 ? from : to, (to - from) / 4]
    const outer = nameFold({ door, way, isInner: false })
    return [
      { name: outer, parent: 'body', at: [post, 0, 1.2], fold: way * 1.5 },
      { name: nameFold({ door, way, isInner: true }), parent: outer, at: [post + way * width, 0, 1.2], fold: way * -2.95 },
    ]
  }))
  const arms = [1, -1].flatMap((way): BoneSpec[] => {
    const [mark, start] = [way > 0 ? '' : 'Back', base + way * gap]
    return [{ name: `armLow${mark}`, parent: 'body', at: [start, foot, 0] }, { name: `armHigh${mark}`, parent: `armLow${mark}`, at: [start + way * lower, foot, 0] }]
  })
  return [{ name: 'body', at: [0, 0, 0] }, ...bogies, ...leaves, ...arms, { name: 'bow', parent: 'armHigh', at: [base + gap + lower - upper, foot, 0] }]
}

/** way is 1 for the pair at the rear post, whose leaves point ahead when closed */
export function nameFold({ door, way, isInner }: { door: number; way: number; isInner: boolean }) {
  return `fold${door}${way > 0 ? 'R' : 'F'}${isInner ? 1 : 0}`
}
