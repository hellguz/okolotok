import { Color } from 'three/webgpu'
import type { Face } from '../geometry/face'
import type { MeshBuilder } from '../geometry/mesh-builder'
import type { Layers } from './add-facade'
import type { Area } from './area'
import { groundHeight } from './ground-height'

const frame = new Color('#74797c')
const leaf = new Color('#5b6164')
const dark = new Color('#24272a')
const pipe = new Color('#8f918f')
const lamp = new Color('#d9d9d4')
const step = new Color('#a9a69e')

interface Opening { builder: MeshBuilder; face: Face; u: number; ground: number }

/** Piers, slit windows, downpipes and doors of a one-storey brick shed; no photo shows them, so they are kept plain */
export function addShedOpenings({ area, layers: { metal: builder, brick, plaster }, face, top, wall, entrance }: { area: Area; layers: Layers; face: Face; top: number; wall: Color; entrance: 'gate' | 'door' | 'none' }) {
  const count = Math.round(face.length / 3.3)
  const width = face.length / count
  const doorBay = entrance === 'none' ? -1 : 1
  for (let i = 0; i <= count; i++) face.box({ builder: brick, min: [Math.max(i * width - 0.19, 0), groundAt({ area, face, u: i * width }) - 0.5, 0], max: [Math.min(i * width + 0.19, face.length), top, 0.12], colour: wall })
  for (const u of [0.5, face.length - 0.6]) face.box({ builder, min: [u, groundAt({ area, face, u }) + 0.15, 0.02], max: [u + 0.1, top, 0.12], colour: pipe })
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * width
    if (i !== doorBay) addSlitWindow({ builder, face, u, top })
  }
  const spot = { builder, face, u: (doorBay + 0.5) * width, ground: groundAt({ area, face, u: (doorBay + 0.5) * width }) }
  if (entrance === 'gate') addGate(spot)
  if (entrance === 'door') addSideDoor({ ...spot, plaster })
}

function addSlitWindow({ builder, face, u, top }: { builder: MeshBuilder; face: Face; u: number; top: number }) {
  face.box({ builder, min: [u - 0.55, top - 1.35, 0], max: [u + 0.55, top - 0.75, 0.04], colour: frame })
  for (const side of [-0.5, 0.03]) face.box({ builder, min: [u + side, top - 1.3, 0.04], max: [u + side + 0.47, top - 0.8, 0.05], colour: dark })
}

/** The leaves stand in front of the plinth, which sticks out 0.08 */
function addGate({ builder, face, u, ground }: Opening) {
  face.box({ builder, min: [u - 1.3, ground - 0.2, 0], max: [u + 1.3, ground + 2.5, 0.1], colour: frame })
  for (const side of [-1.2, 0.02]) {
    face.box({ builder, min: [u + side, ground + 0.08, 0.1], max: [u + side + 1.18, ground + 2.4, 0.13], colour: leaf })
    for (const y of [0.75, 1.6]) face.box({ builder, min: [u + side, ground + y, 0.13], max: [u + side + 1.18, ground + y + 0.06, 0.15], colour: frame })
  }
  addLamp({ builder, face, u, ground })
}

function addSideDoor({ builder, plaster, face, u, ground }: Opening & { plaster: MeshBuilder }) {
  face.box({ builder, min: [u - 0.6, ground - 0.2, 0], max: [u + 0.6, ground + 2.3, 0.1], colour: frame })
  face.box({ builder, min: [u - 0.5, ground + 0.15, 0.1], max: [u + 0.5, ground + 2.2, 0.13], colour: leaf })
  face.box({ builder, min: [u + 0.36, ground + 1.05, 0.13], max: [u + 0.4, ground + 1.25, 0.18], colour: lamp })
  face.box({ builder: plaster, min: [u - 0.8, ground - 0.5, 0], max: [u + 0.8, ground + 0.14, 0.9], colour: step })
  addLamp({ builder, face, u, ground })
}

function addLamp({ builder, face, u, ground }: Opening) {
  face.box({ builder, min: [u - 0.12, ground + 2.65, 0], max: [u + 0.12, ground + 2.8, 0.2], colour: lamp })
}

function groundAt({ area, face, u }: { area: Area; face: Face; u: number }) {
  const { x, z } = face.point(u, 0, 0.5)
  return groundHeight({ area, x, z })
}
