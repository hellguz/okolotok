import { vityazShape } from './vityaz-shape'

/** travel is how far a door leaf slides along the tram, fold the angle by which it turns about its bone */
export interface BoneSpec { name: string; parent?: string; at: [number, number, number]; travel?: number; fold?: number }

/** Bones of the 71-931M: three bodies, three bogies with two axles each, ten door leaves and the pantograph. Places are those of the straight tram */
export function listVityazBones(): BoneSpec[] {
  const { joint, bogie, wheelbase, wheelRadius, doors, pantograph } = vityazShape
  const bodies: BoneSpec[] = [{ name: 'front', at: [joint, 0, 0] }, { name: 'middle', at: [0, 0, 0] }, { name: 'rear', at: [-joint, 0, 0] }]
  const bogies = [bogie, 0, -bogie].flatMap((x, i): BoneSpec[] => [
    { name: `bogie${i}`, at: [x, 0, 0] },
    ...[1, -1].map((side): BoneSpec => ({ name: `axle${i}${side > 0 ? 'a' : 'b'}`, parent: `bogie${i}`, at: [x + (side * wheelbase) / 2, wheelRadius, 0] })),
  ])
  const leaves = [1, -1].flatMap((end) => doors.flatMap(({ at, half, leaves: count }, i) => Array.from({ length: count }, (_, k): BoneSpec => ({
    name: nameLeaf({ end, door: i, leaf: k }), parent: end > 0 ? 'front' : 'rear', at: [end * at + (count === 1 ? 0 : (k - 0.5) * half), 0, 1.25],
    // single doors slide away from the end of the tram, double ones both ways
    travel: count === 1 ? -end * half * 1.95 : (k - 0.5) * 1.95 * half,
  }))))
  const { base, foot, lower } = pantograph
  return [...bodies, ...bogies, ...leaves, { name: 'armLow', parent: 'front', at: [base, foot, 0] }, { name: 'armHigh', parent: 'armLow', at: [base + lower, foot, 0] }, { name: 'bow', parent: 'armHigh', at: [base + lower - pantograph.upper, foot, 0] }]
}

/** Leaf 0 is the one further back */
export function nameLeaf({ end, door, leaf }: { end: number; door: number; leaf: number }) {
  return `door${end > 0 ? 'F' : 'R'}${door}${leaf}`
}
