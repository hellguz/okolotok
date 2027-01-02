import { IndirectStorageBufferAttribute, type BufferGeometry, type ComputeNode, type WebGPURenderer } from 'three/webgpu'
import { Fn, instanceIndex, select, storage } from 'three/tsl'

/** Numbers of one draw command: index count, instances, first index, first vertex, first instance */
const drawSize = 5

interface Doubled { draws: IndirectStorageBufferAttribute; copy: ComputeNode }

/** Draw commands that the graphics chip writes itself count triangles; lines need twice as many corners, so the chip copies them doubled */
export class LineDraws {
  private readonly known = new WeakMap<IndirectStorageBufferAttribute, Doubled>()
  private readonly changed: { geometry: BufferGeometry; draws: IndirectStorageBufferAttribute }[] = []
  private readonly renderer: WebGPURenderer

  constructor(renderer: WebGPURenderer) {
    this.renderer = renderer
  }

  /** Until restore() */
  use(geometry: BufferGeometry) {
    const draws = geometry.indirect
    if (!draws) return
    let doubled = this.known.get(draws)
    if (!doubled) {
      doubled = createDoubled(draws)
      this.known.set(draws, doubled)
    }
    this.renderer.compute(doubled.copy)
    this.changed.push({ geometry, draws })
    geometry.setIndirect(doubled.draws, geometry.indirectOffset)
  }

  restore() {
    for (const { geometry, draws } of this.changed) geometry.setIndirect(draws, geometry.indirectOffset)
    this.changed.length = 0
  }
}

function createDoubled(draws: IndirectStorageBufferAttribute): Doubled {
  const count = draws.array.length
  const own = new IndirectStorageBufferAttribute(new Uint32Array(count), drawSize)
  const [from, to] = [storage(draws, 'uint'), storage(own, 'uint')]
  const copy = Fn(() => {
    const part = instanceIndex.mod(drawSize)
    const isDoubled = part.equal(0).or(part.equal(2))
    const value = from.element(instanceIndex)
    to.element(instanceIndex).assign(select(isDoubled, value.mul(2), value))
  })().compute(count)
  return { draws: own, copy }
}
