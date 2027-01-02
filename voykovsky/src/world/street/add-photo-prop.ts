import { Color, Vector3 } from 'three/webgpu'
import type { Area, Point2 } from '../area'
import { floorHeight } from '../floor-height'
import { scatter } from '../scatter'
import type { BarsProp, BoxProp, FenceProp, HumpProp, MarkProp, MastProp, PhotoProp } from './photo-prop'
import { Spot } from './spot'
import type { StreetParts } from './street-parts'

interface Job<T> { area: Area; parts: StreetParts; prop: T }

/** How far things reach into the ground, so that no gap shows on a slope */
const depth = 0.3
/** Lift of road paint above the asphalt */
const lift = 0.012
/** Half width and share of the full height across a speed hump */
const humpProfile = [[-1, 0], [-0.8, 0.45], [-0.45, 0.88], [0, 1], [0.45, 0.88], [0.8, 0.45], [1, 0]]

/** One object that a solved photo shows beside a street */
export function addPhotoProp({ area, parts, prop }: Job<PhotoProp>) {
  switch (prop.kind) {
    case 'mast': return addMast({ area, parts, prop })
    case 'box': return addBox({ area, parts, prop })
    case 'bars': return addBars({ area, parts, prop })
    case 'hump': return addHump({ area, parts, prop })
    case 'fence': return addFence({ area, parts, prop })
    case 'mark': return addMark({ area, parts, prop })
  }
}

function addMast({ area, parts, prop: { at: [x, z], profile, sides, angle = 0, colour, lean: [leanX, leanZ] = [0, 0], head } }: Job<MastProp>) {
  const foot = onFloor({ area, x, z })
  const top = profile[profile.length - 1][0]
  const path = profile.map(([h], i) => foot.clone().add(new Vector3((leanX * h) / top, (i === 0 ? -depth : h) + i * 0.0005, (leanZ * h) / top)))
  const builder = parts.at({ material: sides > 5 ? 'metal' : 'plaster', x, z })
  const paint = new Color(colour)
  // a square one is turned by moving its corners, because tubes start at a fixed side
  if (sides === 4) return addSquareMast({ builder, path, radii: profile.map(([, radius]) => radius), angle, paint })
  builder.tube({ path, radii: profile.map(([, radius]) => radius), sides, colour: paint })
  if (!head) return
  const lamp = path[path.length - 1]
  builder.tube({ path: [[-0.18, 0.05], [-0.1, 0.2], [0.1, 0.24], [0.24, 0.12], [0.28, 0]].map(([h]) => lamp.clone().add(new Vector3(0, h, 0))), radii: [0.05, 0.2, 0.24, 0.12, 0], sides: 10, colour: new Color(head) })
}

function addSquareMast({ builder, path, radii, angle, paint }: { builder: ReturnType<StreetParts['at']>; path: Vector3[]; radii: number[]; angle: number; paint: Color }) {
  const rings = path.map((spot, i) => [0, 1, 2, 3].map((k) => {
    const turn = angle + (k + 0.5) * (Math.PI / 2)
    return spot.clone().add(new Vector3(Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(radii[i] * Math.SQRT2))
  }))
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < 4; k++) {
    const next = (k + 1) % 4
    const [a, b, c, d] = [rings[i - 1][k], rings[i - 1][next], rings[i][next], rings[i][k]]
    builder.quad(a, b, c, d, [0, 0, a.distanceTo(b), a.distanceTo(d)], paint)
  }
  const [a, b, c, d] = rings[rings.length - 1]
  builder.quad(a, b, c, d, [0, 0, 1, 1], paint)
}

function addBox({ area, parts, prop: { at: [x, z], angle, size: [width, height, length], base = 0, colour, layer = 'metal', rim } }: Job<BoxProp>) {
  const spot = new Spot({ parts, origin: onFloor({ area, x, z }), angle })
  const [u, w] = [width / 2, length / 2]
  spot.box({ material: layer, min: [-u, base || -depth, -w], max: [u, base + height, w], colour: new Color(colour) })
  if (rim) spot.box({ material: layer, min: [-u - 0.02, base + height, -w - 0.02], max: [u + 0.02, base + height + 0.04, w + 0.02], colour: new Color(rim) })
}

function addBars({ area, parts, prop: { lines, size, colour } }: Job<BarsProp>) {
  const paint = new Color(colour)
  for (const line of lines) {
    const path = line.map(([x, h, z]) => onFloor({ area, x, z }).add(new Vector3(0, h, 0)))
    parts.at({ material: 'metal', x: line[0][0], z: line[0][2] }).tube({ path, radii: [size / 2, size / 2], sides: 4, colour: paint })
  }
}

function addHump({ area, parts, prop: { from, to, width, height, colour } }: Job<HumpProp>) {
  const { along, across, length } = directions({ from, to })
  const builder = parts.at({ material: 'plaster', x: from[0], z: from[1] })
  const count = Math.ceil(length)
  const steps = [0, 0.06, ...Array.from({ length: count - 1 }, (_, i) => (length * (i + 1)) / count), length - 0.06, length]
  const points = humpProfile.map(([side, share]) => steps.map((t, i) => {
    const place = new Vector3(from[0], 0, from[1]).addScaledVector(along, t).addScaledVector(across, (side * width) / 2)
    // the ends slope down like the sides
    const rise = i === 0 || i === steps.length - 1 ? 0 : share
    return onFloor({ area, x: place.x, z: place.z }).add(new Vector3(0, rise * height + (rise ? 0 : -0.02), 0))
  }))
  builder.grid({ points: points.reverse(), colour: new Color(colour) })
}

function addFence({ area, parts, prop: { from, to, height, post, pitch, bar, gap, rails, colour } }: Job<FenceProp>) {
  const { along, length } = directions({ from, to })
  const paint = new Color(colour)
  const builder = parts.at({ material: 'metal', x: from[0], z: from[1] })
  const foot = (t: number) => onFloor({ area, x: from[0] + along.x * t, z: from[1] + along.z * t })
  const upright = (t: number, size: number, low: number) => builder.tube({ path: [low, height].map((h) => foot(t).add(new Vector3(0, h, 0))), radii: [size * Math.SQRT1_2, size * Math.SQRT1_2], sides: 4, colour: paint })
  const count = Math.round(length / pitch)
  for (let i = 0; i <= count; i++) upright((i * length) / count, post, -depth)
  for (const h of rails) builder.tube({ path: Array.from({ length: count + 1 }, (_, i) => foot((i * length) / count).add(new Vector3(0, h, 0))), radii: Array.from({ length: count + 1 }, () => bar), sides: 4, colour: paint })
  for (let t = gap; t < length; t += gap) upright(t, bar, 0.08)
}

function addMark({ area, parts, prop: { from, to, rows, square, colour, worn, isChequered = false } }: Job<MarkProp>) {
  const { along, across, length } = directions({ from, to })
  const builder = parts.at({ material: 'paint', x: from[0], z: from[1] })
  const paint = new Color(colour)
  const start = new Vector3(from[0], 0, from[1])
  const corner = (u: number, w: number) => {
    const place = start.clone().addScaledVector(along, u * square).addScaledVector(across, (w - rows / 2) * square)
    return onFloor({ area, x: place.x, z: place.z }).add(new Vector3(0, lift, 0))
  }
  for (let i = 0; i < Math.round(length / square); i++) for (let k = 0; k < rows; k++) {
    if (isChequered && (i + k) % 2) continue
    if (scatter(i, k + from[0]) < worn) continue
    // what is left of a square is smaller than it was
    const [a, b] = [0.12 * scatter(i, k + 7), 0.12 * scatter(i, k + 8)]
    builder.quad(corner(i + a, k + 1 - b), corner(i + 1 - b, k + 1 - a), corner(i + 1 - a, k + b), corner(i + b, k + a), [0, 0, square, square], paint)
  }
}

/** Unit vectors along a strip and to its right */
function directions({ from, to }: { from: Point2; to: Point2 }) {
  const along = new Vector3(to[0] - from[0], 0, to[1] - from[1])
  const length = along.length()
  along.normalize()
  return { along, across: new Vector3(-along.z, 0, along.x), length }
}

function onFloor({ area, x, z }: { area: Area; x: number; z: number }) {
  return new Vector3(x, floorHeight({ area, x, z }), z)
}
