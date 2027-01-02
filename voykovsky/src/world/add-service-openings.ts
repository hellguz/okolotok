import { Color } from 'three/webgpu'
import type { Face } from '../geometry/face'
import type { Layers } from './add-facade'
import type { Area } from './area'
import { groundHeight } from './ground-height'

const surround = new Color('#c3c1ba')
const patch = new Color('#8d8f8e')
const joint = new Color('#77797a')
const stone = new Color('#7b766e')
const step = new Color('#a9a69e')
const leaf = new Color('#4a4e51')
const slat = new Color('#53585b')
const dark = new Color('#24272a')

/** Door, vents, joints and stone foot of a vent house, as photo 1244663332617652 shows on the one by 1-й Войковский */
export function addServiceOpenings({ area, layers: { metal, plaster, stone: masonry }, face, top }: { area: Area; layers: Layers; face: Face; top: number }) {
  const { length } = face
  const ground = Math.min(...[0, length].map((u) => groundAt({ area, face, u })))
  // the corner strips and the foot run round the building
  for (const u of [0.12, length - 0.2]) face.box({ builder: metal, min: [u, ground, 0], max: [u + 0.08, top, 0.06], colour: joint })
  face.box({ builder: masonry, min: [-0.12, ground - 1, 0], max: [length + 0.12, Math.max(groundAt({ area, face, u: length / 2 }), ground) + 0.55, 0.12], colour: stone })
  // only the side that faces roughly south has the door
  if (face.out.z < 0.7) {
    const middle = length / 2
    face.box({ builder: metal, min: [middle - 0.04, ground, 0], max: [middle + 0.04, top, 0.03], colour: joint })
    for (const side of [-0.75, 0.75]) addVent({ builder: metal, face, rect: [middle + side - 0.3, middle + side + 0.3, ground + 4.1, ground + 5.7] })
    return
  }
  const door = length * 0.4
  const foot = groundAt({ area, face, u: door })
  face.box({ builder: plaster, min: [door - 0.8, foot - 0.4, 0], max: [door + 0.8, foot + 2.6, 0.13], colour: surround })
  face.box({ builder: metal, min: [door - 0.5, foot + 0.15, 0.13], max: [door + 0.5, foot + 2.25, 0.16], colour: leaf })
  face.box({ builder: plaster, min: [door - 0.8, foot - 0.4, 0], max: [door + 0.8, foot + 0.14, 0.8], colour: step })
  addVent({ builder: metal, face, rect: [door - 0.65, door + 0.65, foot + 3.6, foot + 4.9] })
  face.box({ builder: plaster, min: [door + 1.2, ground, 0], max: [length - 0.5, foot + 2.3, 0.02], colour: patch })
}

function addVent({ builder, face, rect: [u0, u1, y0, y1] }: { builder: Layers['metal']; face: Face; rect: number[] }) {
  face.box({ builder, min: [u0, y0, 0], max: [u1, y1, 0.03], colour: dark })
  for (let y = y0 + 0.05; y < y1 - 0.1; y += 0.17) face.box({ builder, min: [u0 + 0.03, y, 0.03], max: [u1 - 0.03, y + 0.07, 0.07], colour: slat })
}

function groundAt({ area, face, u }: { area: Area; face: Face; u: number }) {
  const { x, z } = face.point(u, 0, 0.5)
  return groundHeight({ area, x, z })
}
