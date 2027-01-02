import { IndirectStorageBufferAttribute, Mesh, type ComputeNode, type Node } from 'three/webgpu'
import { atomicAdd, atomicStore, floor, Fn, If, instancedArray, instanceIndex, storage, vec2, vec4 } from 'three/tsl'
import { blownWay } from '../../litter/blown-way'
import { findGust } from '../../litter/find-gust'
import { createGrassMaterial } from './create-grass-material'
import { findLawn, type LawnInput } from './find-lawn'
import type { GrassLevel } from './grass-level'
import type { GrassScreen } from './grass-screen'

interface LayerInput extends LawnInput {
  level: GrassLevel
  /** Reads the height of the ground at a place */
  readHeight: (at: Node<'vec2'>) => Node<'float'>
  screen: GrassScreen
  viewer: Node<'vec3'>
  view: Node<'mat4'>
  bloom: Node<'vec3'>
}

/** Metres that blades reach out of their square */
const overhang = 0.2

/** One of the layers of the lawn. The graphics chip looks through the squares around the walker, cheapest questions first, and draws those that are in view, not behind a house and have lawn */
export class GrassLayer {
  readonly mesh: Mesh
  readonly steps: ComputeNode[]
  private readonly owned: { dispose: () => void }[]

  constructor({ level, readHeight, screen, viewer, view, bloom, ...input }: LayerInput) {
    const { cell, reach, geometry } = level
    const side = 2 * Math.ceil(reach / cell) + 1
    const total = side * side
    // most of them are never in view at once, but in a view from above they can be
    const [places, hards, tones, states] = [0, 1, 2, 3].map(() => instancedArray(total, 'vec4'))
    const draw = new IndirectStorageBufferAttribute(new Uint32Array([geometry.index?.count ?? 0, 0, 0, 0, 0]), 5)
    geometry.setIndirect(draw)
    const drawn = storage(draw, 'uint').toAtomic().element(1)
    const pick = Fn(() => {
      const number = instanceIndex.toFloat()
      const row = floor(number.add(0.5).div(side))
      const square = floor(viewer.xz.div(cell)).add(vec2(number.sub(row.mul(side)), row)).sub((side - 1) / 2)
      const middle = square.add(0.5).mul(cell).toVar()
      const radius = cell * 0.71 + overhang
      If(middle.sub(viewer.xz).length().lessThan(reach + cell * 0.71), () => {
        const ground = readHeight(middle).toVar()
        const seen = view.mul(vec4(middle.x, ground, middle.y, 1)).toVar()
        const edge = seen.w.max(0).mul(1.02).add(radius * 2)
        If(seen.w.greaterThan(-radius).and(seen.x.abs().lessThan(edge)).and(seen.y.abs().lessThan(edge)).and(screen.covers(middle).not()), () => {
          const slope = vec2(readHeight(middle.add(vec2(0.3, 0))).sub(readHeight(middle.sub(vec2(0.3, 0)))), readHeight(middle.add(vec2(0, 0.3))).sub(readHeight(middle.sub(vec2(0, 0.3))))).div(0.6).toVar()
          const { hard, isOpen, tone, height, sink, fluff } = findLawn({ ...input, middle, cell, slope })
          If(isOpen.and(tone.w.greaterThan(0.02)).and(sink.lessThan(height.mul(1.5))), () => {
            const slot = atomicAdd(drawn, 1).toVar()
            places.element(slot).assign(vec4(middle.x, ground, middle.y, height))
            hards.element(slot).assign(hard)
            tones.element(slot).assign(tone)
            states.element(slot).assign(vec4(slope, sink, floor(findGust({ environment: input.environment, along: middle.sub(blownWay) }).speed.mul(50)).add(fluff.mul(0.98))))
          })
        })
      })
    })
    this.steps = [Fn(() => { atomicStore(drawn, 0) })().compute(1), pick().compute(total)]
    const [place, hard, tone, state] = [places, hards, tones, states].map((list) => list.element(instanceIndex))
    this.mesh = new Mesh(geometry, createGrassMaterial({ level, place, hard, tone, state, viewer, bloom, environment: input.environment }))
    this.mesh.frustumCulled = false
    this.mesh.receiveShadow = true
    // before the ground, whose costly pixels then stay unworked where blades hide them
    this.mesh.renderOrder = -4
    this.owned = [...this.steps, ...[places, hards, tones, states].map(({ value }) => value), draw, geometry, ...[this.mesh.material].flat()]
  }

  /** Lets go of what it holds on the graphics chip */
  dispose() {
    for (const one of this.owned) one.dispose()
  }
}
