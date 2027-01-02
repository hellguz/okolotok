import type { WebGPURenderer } from 'three/webgpu'
import { PackedAttribute } from '../culling/packed-attribute'

/** The part of three.js that names the format of a list of corners for the graphics chip */
interface FormatReader { _getVertexFormat(attribute: object): string | undefined }

/** Has the graphics chip read a PackedAttribute in its own format, such as colours of ten bits, which three.js cannot name. Call once, before anything is drawn */
export function readPackedLists(renderer: WebGPURenderer) {
  const reader = findReader(renderer)
  if (typeof reader?._getVertexFormat !== 'function') throw new Error('This three.js names formats differently, see rendering/read-packed-lists.ts')
  const name = reader._getVertexFormat.bind(reader)
  reader._getVertexFormat = (attribute) => (attribute instanceof PackedAttribute ? attribute.format : name(attribute))
}

/** A part of the renderer that its types do not show */
function findReader(renderer: object): FormatReader | undefined {
  return Reflect.get(Reflect.get(renderer, 'backend') ?? {}, 'attributeUtils')
}
