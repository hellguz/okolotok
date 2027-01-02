import { SkinnedMesh, type BufferGeometry } from 'three/webgpu'
import type { Mover } from '../../movers/mover'
import type { Movers } from '../../movers/movers'
import type { Tram } from '../tram'
import { findOrigin } from './find-origin'
import type { TramType } from './tram-type'

/** Heights of a body, and of the one with the pantograph up to the wire */
const heights = { body: 3.6, bow: 5.9 }

/** Shadow, dark patch and lamps of one tram, which has them only while its group is visible */
export class TramLight {
  private readonly mover: Mover

  constructor({ tram, type, outline, movers }: { tram: Tram; type: TramType; outline: BufferGeometry; movers: Movers }) {
    const { bodies, bow, width, lamps: { front, tail, tone } } = type
    const first = bodies.reduce((best, body) => (body.to > best.to ? body : best))
    const last = bodies.reduce((best, body) => (body.from < best.from ? body : best))
    this.mover = movers.register({
      layer: 'trams',
      object: tram.group,
      casters: [addOutline({ tram, outline })],
      bodies: bodies.map((body, i) => ({ follows: tram.find(body.bone), from: body.from - findOrigin(body), to: body.to - findOrigin(body), width, height: i === bow.body ? heights.bow : heights.body })),
      lamps: {
        follows: tram.find(first.bone),
        front: { x: front.at - findOrigin(first), y: front.y, gap: front.gap },
        tail: { follows: tram.find(last.bone), x: tail.at - findOrigin(last), y: tail.y },
        tone,
      },
    })
  }

  brake(isBraking: boolean) {
    this.mover.isBraking = isBraking
  }
}

/** The simple shape on the same bones; it is never shown */
function addOutline({ tram, outline }: { tram: Tram; outline: BufferGeometry }) {
  const body = tram.group.children.find((part) => part instanceof SkinnedMesh)
  if (!body) throw new Error('The tram has no mesh to share its bones')
  const mesh = new SkinnedMesh(outline)
  mesh.bind(body.skeleton, body.bindMatrix)
  mesh.visible = false
  tram.group.add(mesh)
  return mesh
}
