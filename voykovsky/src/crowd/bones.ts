/** The skeleton of .work/people-bodies/FORMAT.md: rest rotations are none, so one table of turns fits everybody. A person looks to +z, y is up and the left side is +x */
export const boneNames = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'clavicleLeft', 'upperArmLeft', 'forearmLeft', 'handLeft', 'fingersLeft', 'clavicleRight', 'upperArmRight', 'forearmRight', 'handRight', 'fingersRight', 'thighLeft', 'shinLeft', 'footLeft', 'toeLeft', 'thighRight', 'shinRight', 'footRight', 'toeRight', 'hemFront', 'hemBack', 'hemLeft', 'hemRight'] as const
export type BoneName = (typeof boneNames)[number]

export const boneCount = boneNames.length
/** Parents come before their children */
export const boneParents = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 9, 3, 11, 12, 13, 14, 1, 16, 17, 18, 1, 20, 21, 22, 1, 1, 1, 1]
/** Bones that each mesh level uses, and how many of them move one corner */
export const levelBones = [boneParents.map((_, i) => i), boneParents.map((_, i) => i), [1, 2, 3, 5, 7, 8, 9, 12, 13, 14, 16, 17, 18, 20, 21, 22], [1, 2, 3, 5, 7, 12, 16, 17, 20, 21]]
export const levelInfluences = [4, 2, 2, 1]

export function findBone(name: BoneName) {
  return boneNames.indexOf(name)
}
