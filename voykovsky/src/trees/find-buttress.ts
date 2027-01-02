/** Root ridges near the ground, placed differently on trunks of different thickness: growth of the radius, and its change per radian */
export function findButtress({ angle, height, radius }: { angle: number; height: number; radius: number }) {
  const fade = Math.exp(-Math.max(height, 0) / (radius * 2.2))
  const [five, three] = [angle * 5 + radius * 97, angle * 3 + radius * 41]
  return {
    swell: 1 + (Math.sin(five) * 0.13 + Math.sin(three) * 0.1) * fade,
    turn: (Math.cos(five) * 0.65 + Math.cos(three) * 0.3) * fade,
  }
}
