import { BufferAttribute, type BufferGeometry, type WebGPURenderer } from 'three/webgpu'

/** Corners of the edges of all triangles. three.js would make a list for every geometry, but here hundreds of them share the same index */
export class LineIndices {
  private readonly known = new WeakMap<BufferAttribute, BufferAttribute>()
  private readonly wireframes: WeakMap<WeakKey, unknown>
  private readonly renderer: WebGPURenderer

  constructor(renderer: WebGPURenderer) {
    this.renderer = renderer
    // three.js looks for the edges of a geometry here before it makes them
    const geometries: unknown = Reflect.get(renderer, '_geometries')
    const wireframes: unknown = typeof geometries === 'object' && geometries !== null ? Reflect.get(geometries, 'wireframes') : undefined
    if (!(wireframes instanceof WeakMap)) throw new Error('three.js keeps the edges for wireframes somewhere else now')
    this.wireframes = wireframes
  }

  /** Towns and trees let go of their triangles once the graphics chip has them (culling/drop-sent-copies.ts): asks the chip for them, and shows no edges until they are back */
  private fetchLines(index: BufferAttribute) {
    void this.renderer.getArrayBufferAsync(index).then((buffer) => {
      const array = index.array instanceof Uint32Array ? new Uint32Array(buffer, 0, index.count) : new Uint16Array(buffer, 0, index.count)
      this.known.set(index, createLines({ index, array }))
    })
    return createNoLines(index)
  }

  prepare(geometry: BufferGeometry) {
    const { index } = geometry
    if (!index) return
    let lines = this.known.get(index)
    if (!lines || lines.version !== index.version) {
      lines = index.array.length < index.count ? this.fetchLines(index) : createLines({ index, array: index.array })
      this.known.set(index, lines)
    }
    if (this.wireframes.get(geometry) !== lines) this.wireframes.set(geometry, lines)
  }
}

/** No edges yet: for triangles that only the graphics chip still holds, until they have come back from it. One line without length, as a draw of nothing makes the browser warn */
function createNoLines(index: BufferAttribute) {
  const lines = new BufferAttribute(index.array instanceof Uint32Array ? new Uint32Array(2) : new Uint16Array(2), 1)
  return Object.assign(lines, { version: index.version, __id: Reflect.get(index, 'id') })
}

/** Edges from a list of triangles; index is the list that three.js knows them by */
function createLines({ index, array }: { index: BufferAttribute; array: ArrayLike<number> }) {
  const { count } = index
  const corners = array instanceof Uint32Array ? new Uint32Array(count * 2) : new Uint16Array(count * 2)
  for (let i = 0; i + 2 < count; i += 3) {
    const [a, b, c] = [array[i], array[i + 1], array[i + 2]]
    corners.set([a, b, b, c, c, a], i * 2)
  }
  const lines = new BufferAttribute(corners, 1)
  // how three.js recognises that the edges still belong to the index
  return Object.assign(lines, { version: index.version, __id: Reflect.get(index, 'id') })
}
