import type { Area } from '../world/area'
import { groundAt } from '../world/ground-at'
import type { ShopFront, SignWall } from '../world/sign-wall'
import type { WallSign } from './sign-data'

/** Place of a sign on its wall: middle, distance from the wall and size */
export interface SignPlace { u: number; y: number; d: number; w: number; h: number; front?: ShopFront }
/** Part of the wall that is already taken: from u0 to u1 and y0 to y1 */
export type Taken = [number, number, number, number]

/** Air between two signs and the smallest sign worth hanging */
const [air, narrowest] = [0.12, 0.9]
/** A person walks below everything that sticks out */
const headroom = 2.25
const inBand = new Set(['letters', 'channel', 'fascia', 'box', 'panel', 'wood'])

/** Puts a sign where its wall has room for it: signs above shops go into the free strip over the windows and never over each other; undefined when nothing is left */
export function placeSign({ sign, wall, area, taken }: { sign: WallSign; wall: SignWall; area: Area; taken: Taken[] }): SignPlace | undefined {
  const { face } = wall
  const u = face.length - sign.at
  const w = Math.min(sign.size[0], face.length - 0.3)
  const ground = groundAt({ area, face }, Math.min(Math.max(u, 0), face.length))
  const h = sign.size[1]
  const wanted = ground + (sign.y ?? 3)
  const at = clamp(u, w / 2 + 0.1, face.length - w / 2 - 0.1)
  if (sign.make === 'roof') return { u: at, y: wall.top + 0.9 + h / 2, d: -0.6, w, h }
  if (wall.lean) return placeOnLean({ u: at, w, h, y: sign.y === null ? undefined : wanted, lean: wall.lean })
  const front = findFront({ fronts: wall.fronts, u })
  if (wall.isMeasured && sign.isPhoto && sign.make !== 'glass' && sign.make !== 'film') return placeMeasured({ wall, u: at, y: (wall.level ?? ground) + (sign.y ?? 3), w, h, stand: sign.stand ?? 0, thickness: sign.make === 'blade' ? 0.16 : w, isAwning: sign.make === 'awning', front, taken })
  if (sign.make === 'awning') return placeAwning({ sign, wall, u: at, w, h, ground, front })
  if (sign.make === 'glass' || sign.make === 'film') return placeOnGlass({ u, w, h, y: wanted, front })
  if (sign.make === 'blade') return claim({ place: { u: at, y: Math.max(wanted, ground + headroom + h / 2, wall.bandDepth ? wall.bandLow - h / 2 : 0), d: wall.bandDepth, w, h }, thickness: 0.16, taken, length: face.length })
  if (!inBand.has(sign.make)) return claim({ place: { u: at, y: wanted, d: 0.01, w, h }, thickness: w, taken, length: face.length })
  const room = wall.bandHigh - wall.bandLow
  const tall = Math.min(h, room * (wall.bandDepth ? 0.86 : 1))
  // signs that are only known from the map stand over the nearest shop window and are no wider than it
  const [middle, wide] = !sign.isPhoto && front ? [(front.u0 + front.u1) / 2, Math.min(w, Math.max(front.u1 - front.u0 + 0.4, 1.6))] : [at, w]
  // on a measured piece or a wall without shop windows the photo alone says how high a sign hangs
  const isSeen = wall.measuredSpans?.some(([from, to]) => at >= from && at <= to) || (!wall.fronts.length && !wall.bandDepth) || (wall.upstairs !== undefined && wanted - h / 2 > wall.upstairs - 0.1)
  if (sign.isPhoto && isSeen) return claim({ place: { u: at, y: wanted, d: sign.stand ?? 0, w, h }, thickness: w, taken, length: face.length })
  const y = clamp(sign.isPhoto ? wanted : wall.bandLow + tall / 2 + 0.05, wall.bandLow + tall / 2 + (wall.bandDepth ? 0.05 : 0), wall.bandHigh - tall / 2)
  return claim({ place: { u: middle, y, d: wall.bandDepth, w: wide, h: tall, front }, thickness: wide, taken, length: face.length })
}

/** On a measured wall a sign keeps its height and lies on the field below it */
function placeMeasured({ wall, u, y, w, h, stand, thickness, isAwning, front, taken }: { wall: SignWall; u: number; y: number; w: number; h: number; stand: number; thickness: number; isAwning: boolean; front: ShopFront | undefined; taken: Taken[] }) {
  const under = wall.panels.filter(({ u0, u1, low, high }) => u > u0 && u < u1 && y > low && y < high).map(({ depth }) => depth)
  const place = { u, y, d: Math.max(stand, 0.002, ...under), w, h, front }
  return isAwning ? place : claim({ place, thickness, taken, length: wall.face.length })
}

function findFront({ fronts, u }: { fronts: ShopFront[]; u: number }) {
  return [...fronts].sort((a, b) => distance(a, u) - distance(b, u)).find((front) => distance(front, u) < 5)
}

function distance({ u0, u1 }: ShopFront, u: number) {
  return Math.abs((u0 + u1) / 2 - u)
}

/** The cinema leans out over its ground floor, so the distance grows with the height */
function placeOnLean({ u, w, h, y, lean: [low, near, high, far] }: { u: number; w: number; h: number; y: number | undefined; lean: [number, number, number, number] }): SignPlace {
  const middle = clamp(y ?? (low + high) / 2, low + h / 2 + 0.2, high - h / 2 - 0.2)
  return { u, y: middle, d: near + ((far - near) * (middle - low)) / (high - low), w, h }
}

/** An awning hangs over the nearest window or door, its upper edge below the signs */
function placeAwning({ sign, wall, u, w, h, ground, front }: { sign: WallSign; wall: SignWall; u: number; w: number; h: number; ground: number; front: ShopFront | undefined }): SignPlace {
  const top = sign.shape === 'kiosk' ? ground + (sign.y ?? 2.8) + h / 2 : Math.min(Math.max(ground + (sign.y ?? 3) + h / 2, (front?.high ?? 0) + 0.12), wall.bandLow + 0.25)
  const tall = Math.min(h, top - ground - headroom)
  const isNear = front && sign.shape !== 'tent' && distance(front, u) < 2
  return { u: isNear ? (front.u0 + front.u1) / 2 : u, y: top - tall / 2, d: 0, w, h: tall }
}

function placeOnGlass({ u, w, h, y, front }: { u: number; w: number; h: number; y: number; front: ShopFront | undefined }): SignPlace | undefined {
  if (!front) return
  const [wide, tall] = [Math.min(w, front.u1 - front.u0 - 0.16), Math.min(h, front.high - front.low - 0.3)]
  return { u: clamp(u, front.u0 + wide / 2 + 0.08, front.u1 - wide / 2 - 0.08), y: clamp(y, front.low + tall / 2 + 0.1, front.high - tall / 2 - 0.1), d: front.glass + 0.03, w: wide, h: tall, front }
}

/** Moves or narrows a sign until it touches no other one */
function claim({ place, thickness, taken, length }: { place: SignPlace; thickness: number; taken: Taken[]; length: number }): SignPlace | undefined {
  const [low, high] = [place.y - place.h / 2, place.y + place.h / 2]
  const others = taken.filter(([, , y0, y1]) => y0 < high + 0.02 && y1 > low - 0.02).sort((a, b) => a[0] - b[0])
  const starts = [0.05, ...others.map(([, u1]) => u1 + air)]
  const ends = [...others.map(([u0]) => u0 - air), length - 0.05]
  const gaps = starts.map((_, i) => ({ from: Math.max(...starts.slice(0, i + 1)), to: ends[i] })).filter(({ from, to }) => to - from >= Math.min(thickness, narrowest))
  const fitted = gaps.map(({ from, to }) => {
    const wide = Math.min(thickness, to - from)
    const u = clamp(place.u, from + wide / 2, to - wide / 2)
    return { u, wide, cost: Math.abs(u - place.u) + (thickness - wide) * 0.8 }
  }).sort((a, b) => a.cost - b.cost).at(0)
  if (!fitted || fitted.cost > 7) return
  taken.push([fitted.u - fitted.wide / 2, fitted.u + fitted.wide / 2, low, high])
  return { ...place, u: fitted.u, w: thickness === place.w ? fitted.wide : place.w }
}

function clamp(value: number, low: number, high: number) {
  return Math.max(Math.min(value, high), low)
}
