/** Height that a door needs under the next level */
const room = 2.6

/** Lowest level with room for a door over the ground at one place */
export function findStreetLevel({ floors, lower, ground }: { floors: number[]; lower: number; ground: number }) {
  for (let level = 0; level < lower; level++) if (floors[level + 1] - ground >= room) return level
  return lower
}
