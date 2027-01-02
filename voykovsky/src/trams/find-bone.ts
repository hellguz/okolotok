import type { TramKit } from './tram-kit'

/** Number of a bone, fails for a wrong name */
export function findBone({ bones, name }: { bones: TramKit['bones']; name: string }) {
  const index = bones.get(name)
  if (index === undefined) throw new Error(`The tram has no bone ${name}`)
  return index
}
