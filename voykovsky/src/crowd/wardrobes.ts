/** Bodies that come in one file with their pictures, see scripts/bake-people.py: what its files are called, and which numbers of all bodies are its own */
export interface Wardrobe { prefix: string; first: number; count: number }

/** Degrees at which the first people leave their winter coat at home, and at which the last do; the same for jackets */
export const thaw = { first: 6, last: 9 }
export const summer = { first: 14, last: 16 }

export const wardrobes = {
  /** man, child, old woman in winter clothes */
  cold: { prefix: '', first: 0, count: 3 },
  /** man, woman, child in a shirt, then the same in a jacket */
  warm: { prefix: 'warm-', first: 3, count: 6 },
} satisfies Record<string, Wardrobe>

export const bodyCount = wardrobes.cold.count + wardrobes.warm.count

/** The wardrobes that people need at this temperature: only one of them, but for a few degrees in between */
export function findWardrobes(temperature: number): Wardrobe[] {
  const needed: Wardrobe[] = []
  if (temperature < thaw.last) needed.push(wardrobes.cold)
  if (temperature >= thaw.first) needed.push(wardrobes.warm)
  return needed
}
