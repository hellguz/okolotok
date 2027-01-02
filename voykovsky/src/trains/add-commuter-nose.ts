import { Vector3 } from 'three/webgpu'
import type { GlyphSet } from '../signs/glyph-set'
import { addTramLetters } from '../trams/add-tram-letters'
import type { PaintName } from '../trams/tram-paints'
import type { TramParts } from '../trams/tram-parts'
import { commuterShape } from './commuter-shape'
import { loftRings } from './loft-rings'

const { cab, nose, half, flat, shoulder, skirt } = commuterShape
/** Height that the front draws in to */
const tip = 1.62
const rows = 22
/** Right half of the section from the skirt to the middle of the roof */
const profile = [...[...skirt].reverse(), [half, 1.2], [half, 1.72], [half, 1.78], [half, 2.02], [half, 2.3], [half, 2.6], [half, 2.9], [half, 3.03], ...shoulder]
const middle = profile.length - 1
const outline = [...profile, ...profile.slice(0, -1).reverse().map(([z, y]) => [-z, y])]

/** Rounded front of the head car: the black mask with the windscreen, lamps, line number and the plough */
export function addCommuterNose({ parts, glyphs, text }: { parts: TramParts; glyphs: GlyphSet; text: string }) {
  const rings = Array.from({ length: rows + 1 }, (_, i) => ringAt(Math.sin(((i / rows) * Math.PI) / 2)))
  loftRings({ parts, rings, middle: new Vector3(cab - 1, 2, 0), isClosed: false, paintOf: paintAt })
  addLamps(parts)
  addPlough(parts)
  addWiper(parts)
  const at = placeAt({ t: 0.6, k: middle })
  const next = placeAt({ t: 0.66, k: middle })
  const up = new Vector3().subVectors(at, next).normalize()
  const right = new Vector3(0, 0, -1)
  parts.use({ paint: 'frontLetters' })
  addTramLetters({ kit: { parts, glyphs, glass: parts, bones: new Map(), isNear: true }, text, font: 'sans', middle: at.addScaledVector(new Vector3().crossVectors(right, up), 0.05), right, up, height: 0.17, widest: 1.5 })
}

/** How much of the section is left at a share of the way to the tip */
function sizeAt(t: number) {
  return { wide: (1 - t ** 6) ** (1 / 6), high: (1 - t ** 1.6) ** (1 / 1.6), low: (1 - t ** 7) ** (1 / 7) }
}

function placeAt({ t, k }: { t: number; k: number }) {
  const { wide, high, low } = sizeAt(t)
  const [z, y] = outline[k]
  return new Vector3(cab + (nose - cab) * t, tip + (y - tip) * (y > tip ? high : low), z * wide)
}

function ringAt(t: number) {
  return outline.map((_, k) => placeAt({ t: Math.min(t, 1), k }))
}

/** Colours follow the lines of the net, so their edges are smooth */
function paintAt(row: number, column: number): PaintName {
  const share = Math.sin((((row + 0.5) / rows) * Math.PI) / 2)
  const aside = Math.min(column, outline.length - 2 - column)
  const [, low] = profile[aside]
  if (low >= flat.high) return share > 0.42 ? 'mask' : 'trainRoof'
  if (low >= 1.78 && low < 3.03) return 'mask'
  if (low >= 1.72 && low < 1.78) return share > 0.3 ? 'trainOrange' : 'trainYellow'
  if (low < 1.2) return 'trainTeal'
  return share > 0.97 ? 'trainTeal' : 'trainWhite'
}

function addLamps(parts: TramParts) {
  const column = profile.findIndex(([, y]) => y === 1.72)
  const spots: { t: number; paint: PaintName; radius: number }[] = [{ t: 0.9, paint: 'headLamp', radius: 0.085 }, { t: 0.955, paint: 'headLamp', radius: 0.065 }, { t: 0.982, paint: 'tailLamp', radius: 0.05 }]
  for (const { t, paint, radius } of spots) for (const side of [-1, 1]) {
    const at = placeAt({ t, k: column })
    at.z *= side
    at.y += 0.1
    const forward = new Vector3(1, 0, 0)
    parts.use({ paint: 'mask' })
    parts.tube({ path: [at.clone().addScaledVector(forward, -0.25), at.clone().addScaledVector(forward, 0.05)], radius: radius + 0.03, sides: 20, hasEnds: true })
    parts.use({ paint })
    parts.tube({ path: [at.clone().addScaledVector(forward, 0.03), at.clone().addScaledVector(forward, 0.058)], radius, sides: 20, hasEnds: true })
  }
}

/** Steel blade that keeps things off the rails */
function addPlough(parts: TramParts) {
  parts.use({ paint: 'locoRed' })
  const foot = [[9.7, 1.4], [10.35, 0.95], [10.6, 0], [10.35, -0.95], [9.7, -1.4]]
  for (let i = 1; i < foot.length; i++) {
    const [[x0, z0], [x1, z1]] = [foot[i - 1], foot[i]]
    const normal = new Vector3(Math.abs(z1 - z0), 0, x1 > x0 ? x1 - x0 : x1 - x0).normalize()
    parts.flat({ corners: [new Vector3(x0, 0.17, z0), new Vector3(x1, 0.17, z1), new Vector3(x1 + 0.1, 0.72, z1), new Vector3(x0 + 0.1, 0.72, z0)], normal })
  }
}

function addWiper(parts: TramParts) {
  parts.use({ paint: 'rubber' })
  const [low, high] = [placeAt({ t: 0.93, k: middle }), placeAt({ t: 0.76, k: middle })]
  for (const point of [low, high]) point.x += 0.05
  parts.tube({ path: [low, high.setZ(0.35)], radius: 0.014, sides: 5 })
}
