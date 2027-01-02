/** When a thing appears, 0 to 1: from the middle of the plate outwards, with some disorder */
export function birthAt({ x, z, chance, radius }: { x: number; z: number; chance: number; radius: number }) {
  return Math.min((Math.hypot(x, z) / radius) * 0.78 + chance * 0.2, 1)
}
