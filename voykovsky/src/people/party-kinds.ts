/** Who walks together */
export type PartyKind = 'adult' | 'pair' | 'friends' | 'elder' | 'elders' | 'pupil' | 'pupils' | 'parentAndChild' | 'family' | 'pram' | 'dog'

/** Numbers of the ages in the drawing data. A toddler walks at a hand; dog is one so that it keeps to the same rules */
export const ages = { adult: 0, child: 1, pupil: 2, elder: 3, dog: 4 }

/** Members in order; the first one leads */
export const partyMembers: Record<PartyKind, number[]> = {
  adult: [ages.adult],
  pair: [ages.adult, ages.adult],
  friends: [ages.adult, ages.adult, ages.adult],
  elder: [ages.elder],
  elders: [ages.elder, ages.elder],
  pupil: [ages.pupil],
  pupils: [ages.pupil, ages.pupil, ages.pupil],
  parentAndChild: [ages.adult, ages.child],
  family: [ages.adult, ages.adult, ages.child],
  pram: [ages.adult],
  dog: [ages.adult, ages.dog],
}

export const partyKinds: PartyKind[] = ['adult', 'pair', 'friends', 'elder', 'elders', 'pupil', 'pupils', 'parentAndChild', 'family', 'pram', 'dog']
