/** Anything with sections like those of a bridge deck */
interface Sloped { sections: number[][] }

interface Box { west: number; east: number; north: number; south: number }

const boxes = new WeakMap<Sloped, Box>()

/** Height of a deck, a flight of stairs or a floor above a spot, or null beside it */
export function deckHeight({ deck, x, z }: { deck: Sloped; x: number; z: number }) {
  if (!isWithin({ box: findBox(deck), x, z })) return null
  const { sections } = deck
  for (let i = 1; i < sections.length; i++) {
    const [ax, az, bx, bz, y0] = sections[i - 1]
    const [dx, dz, cx, cz, y1] = sections[i]
    if (x < Math.min(ax, bx, cx, dx) || x > Math.max(ax, bx, cx, dx) || z < Math.min(az, bz, cz, dz) || z > Math.max(az, bz, cz, dz)) continue
    const height = heightInTriangle({ x, z, a: [ax, az, y0], b: [bx, bz, y0], c: [cx, cz, y1] }) ?? heightInTriangle({ x, z, a: [ax, az, y0], b: [cx, cz, y1], c: [dx, dz, y1] })
    if (height !== null) return height
  }
  return null
}

/** Kept, because nearly every spot lies beside all decks */
function findBox(deck: Sloped) {
  const known = boxes.get(deck)
  if (known) return known
  const [xs, zs] = [0, 1].map((axis) => deck.sections.flatMap((section) => [section[axis], section[axis + 2]]))
  const box = { west: Math.min(...xs), east: Math.max(...xs), north: Math.min(...zs), south: Math.max(...zs) }
  boxes.set(deck, box)
  return box
}

function isWithin({ box: { west, east, north, south }, x, z }: { box: Box; x: number; z: number }) {
  return x >= west && x <= east && z >= north && z <= south
}

function heightInTriangle({ x, z, a, b, c }: { x: number; z: number; a: number[]; b: number[]; c: number[] }) {
  const size = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
  if (size === 0) return null
  const v = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (z - a[1])) / size
  const w = ((b[0] - a[0]) * (z - a[1]) - (x - a[0]) * (b[1] - a[1])) / size
  const u = 1 - v - w
  return Math.min(u, v, w) < -1e-6 ? null : a[2] * u + b[2] * v + c[2] * w
}
