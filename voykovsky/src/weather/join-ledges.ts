import { Vector3 } from 'three/webgpu'
import type { Ledge } from './find-ledges'

/** Metres between slats that snow bridges, of difference in height, and the widest slat */
const gap = 0.05
const level = 0.02
const widest = 0.25
const shortest = 0.5
/** Metres across the squares in which neighbours are looked for */
const square = 2

/** A slat: its middle, its direction, half its length and how far it reaches aside, from its middle */
interface Slat { middle: Vector3; along: Vector3; half: number; from: number; to: number }

/** Makes one ledge of the slats of a bench, which deep snow covers as one block */
export function joinLedges(ledges: Ledge[]): Ledge[] {
  const joined: Ledge[] = []
  const squares = new Map<string, Slat[]>()
  for (const ledge of ledges) {
    const slat = readSlat(ledge)
    if (!slat) {
      joined.push(ledge)
      continue
    }
    const key = [slat.middle.x, slat.middle.y * 8, slat.middle.z].map((value) => Math.round(value / square)).join()
    const near = squares.get(key) ?? []
    squares.set(key, near)
    if (!near.some((other) => join({ slat: other, other: slat }))) near.push(slat)
  }
  return [...joined, ...[...squares.values()].flat().map(createLedge)]
}

function readSlat([a, b, c, d]: Ledge): Slat | undefined {
  const [long, wide] = [a.distanceTo(b), b.distanceTo(c)]
  const [length, width] = [Math.max(long, wide), Math.min(long, wide)]
  if (length < shortest || width > widest) return undefined
  const along = (long > wide ? b.clone().sub(a) : c.clone().sub(b)).normalize()
  if (along.x < 0 || (along.x === 0 && along.z < 0)) along.negate()
  return { middle: a.clone().add(b).add(c).add(d).multiplyScalar(0.25), along, half: length / 2, from: -width / 2, to: width / 2 }
}

/** Whether another slat lay beside this one and has become a part of it */
function join({ slat, other }: { slat: Slat; other: Slat }) {
  if (slat.along.dot(other.along) < 0.995 || Math.abs(slat.middle.y - other.middle.y) > level || Math.abs(slat.half - other.half) > 0.1) return false
  const away = other.middle.clone().sub(slat.middle)
  const aside = away.x * -slat.along.z + away.z * slat.along.x
  if (Math.abs(away.dot(slat.along)) > 0.1 || aside + other.from > slat.to + gap || aside + other.to < slat.from - gap) return false
  slat.from = Math.min(slat.from, aside + other.from)
  slat.to = Math.max(slat.to, aside + other.to)
  return true
}

/** Counter-clockwise from above */
function createLedge({ middle, along, half, from, to }: Slat): Ledge {
  const corner = (end: number, aside: number) => new Vector3(middle.x + along.x * end - along.z * aside, middle.y + along.y * end, middle.z + along.z * end + along.x * aside)
  return [corner(-half, to), corner(half, to), corner(half, from), corner(-half, from)]
}
