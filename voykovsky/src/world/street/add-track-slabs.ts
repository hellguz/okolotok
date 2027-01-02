import { Color, Vector3 } from 'three/webgpu'
import type { MeshBuilder } from '../../geometry/mesh-builder'
import type { Deck } from '../area'
import type { StreetParts } from './street-parts'

const concrete = new Color('#a19d94')
const bedding = new Color('#4a463f')
const longestSlab = 3
const jointHalf = 0.012
/** The bedding shows this deep in the joints */
const jointDepth = 0.03

/** Concrete slabs across both tracks, level with the rail heads and with open joints; every slab has a slightly different grey */
export function addTrackSlabs({ parts, deck: { sections, thickness } }: { parts: StreetParts; deck: Deck }) {
  for (let s = 1; s < sections.length; s++) {
    const [near, far] = [sections[s - 1], sections[s]]
    const length = Math.hypot(far[0] - near[0], far[1] - near[1])
    const count = Math.max(Math.ceil(length / longestSlab), 1)
    const builder = parts.at({ material: 'deck', x: near[0], z: near[1] })
    addSides({ builder, near, far, thickness })
    addTop({ builder, near, far, lift: -jointDepth, colour: bedding })
    for (let i = 0; i < count; i++) {
      const [from, to] = [(i * length) / count + jointHalf, ((i + 1) * length) / count - jointHalf].map((at) => between({ near, far, t: at / length }))
      for (const [left, right] of [[0, 0.5], [0.5, 1]]) addTop({ builder, near: across({ section: from, left, right }), far: across({ section: to, left, right }), lift: 0, colour: concrete.clone().multiplyScalar(0.9 + (((s * 7 + i * 3 + left * 10) % 11) / 11) * 0.2) })
    }
  }
}

function between({ near, far, t }: { near: number[]; far: number[]; t: number }) {
  return near.map((value, k) => value + (far[k] - value) * t)
}

/** Part of a cross-section between two shares of its width */
function across({ section: [ax, az, bx, bz, y], left, right }: { section: number[]; left: number; right: number }) {
  const inset = 0.002
  return [ax + (bx - ax) * (left + inset), az + (bz - az) * (left + inset), ax + (bx - ax) * (right - inset), az + (bz - az) * (right - inset), y]
}

function addTop({ builder, near, far, lift, colour }: { builder: MeshBuilder; near: number[]; far: number[]; lift: number; colour: Color }) {
  const [a, b, c, d] = [new Vector3(near[2], near[4] + lift, near[3]), new Vector3(near[0], near[4] + lift, near[1]), new Vector3(far[0], far[4] + lift, far[1]), new Vector3(far[2], far[4] + lift, far[3])]
  builder.quad(a, b, c, d, [0, 0, a.distanceTo(b), a.distanceTo(d)], colour)
}

function addSides({ builder, near, far, thickness }: { builder: MeshBuilder; near: number[]; far: number[]; thickness: number }) {
  for (const edge of [0, 2]) {
    const [from, to] = [near, far].map((section) => new Vector3(section[edge], section[4], section[edge + 1]))
    const [first, last] = edge === 0 ? [from, to] : [to, from]
    builder.quad(first, first.clone().setY(first.y - thickness), last.clone().setY(last.y - thickness), last, [0, 0, thickness, first.distanceTo(last)], concrete)
  }
}
