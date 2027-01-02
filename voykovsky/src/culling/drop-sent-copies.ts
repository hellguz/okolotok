import type { BufferAttribute } from 'three/webgpu'

/** What three.js remembers about the things it has sent to the graphics chip */
interface ChipData { has(item: object): boolean; get(item: object): { buffer?: object } }

/** Lets go of the numbers of every list that the graphics chip has got by now, and returns the lists that it has not. The empty list that takes their place keeps the kind of numbers, which three.js still asks for. Only for lists that nothing on the page reads again */
export function dropSentCopies({ renderer, copies }: { renderer: object; copies: BufferAttribute[] }) {
  const backend: ChipData = Reflect.get(renderer, 'backend')
  return copies.filter((attribute) => !dropCopy({ backend, attribute }))
}

function dropCopy({ backend, attribute }: { backend: ChipData; attribute: BufferAttribute }) {
  if (!backend.has(attribute) || !backend.get(attribute).buffer) return false
  attribute.array = attribute.array.subarray(0, 0).slice()
  return true
}
