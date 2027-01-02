import { SRGBColorSpace, Texture } from 'three/webgpu'
import { siteFiles } from '../storage/site-files'
import type { Area } from '../world/area'
import type { BronzePart, PoetsModel } from './poets-model'

/** One list of triangles in the file: counts, places of its lists after the header, and the box that its corners are shares of */
interface PackedPart { corners: number; triangles: number; start: number[]; size: number[]; points: number; normals: number; uv: number; indices: number }

const mostUint16 = 65535

/** Loads the bronze of Goethe and Schiller, which .work/kit-monument/blender/bake.py makes, for places that have the monument */
export async function loadPoets(area: Area): Promise<PoetsModel | undefined> {
  if (!area.street.objects.some(([kind]) => kind === 'poets')) return undefined
  const [packed, colour, relief] = await Promise.all([loadFile('goethe-schiller.bin'), loadPicture('goethe-schiller-colour.avif'), loadPicture('goethe-schiller-relief.avif')])
  colour.colorSpace = SRGBColorSpace
  return { ...unpack(await packed.arrayBuffer()), colour, relief }
}

async function loadFile(name: string) {
  const response = await siteFiles.load(`monuments/${name}`)
  if (!response.ok) throw new Error(`${response.status} for monuments/${name}`)
  return response
}

async function loadPicture(name: string) {
  const response = await loadFile(name)
  const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const map = new Texture(image)
  map.name = `monuments ${name}`
  map.flipY = false
  map.anisotropy = 8
  // the graphics chip has its own copy by then
  map.onUpdate = () => image.close()
  map.needsUpdate = true
  return map
}

function unpack(buffer: ArrayBuffer) {
  const headerLength = new DataView(buffer).getUint32(0, true)
  const { levels: [near, far], letters }: { levels: PackedPart[]; letters: PackedPart } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, headerLength)))
  const first = 4 + headerLength
  return { near: unpackPart({ buffer, first, part: near }), far: unpackPart({ buffer, first, part: far }), letters: unpackPart({ buffer, first, part: letters }) }
}

function unpackPart({ buffer, first, part: { corners, triangles, start, size, ...places } }: { buffer: ArrayBuffer; first: number; part: PackedPart }): BronzePart {
  const points = new Uint16Array(buffer, first + places.points, corners * 4)
  const packedNormals = new Int8Array(buffer, first + places.normals, corners * 4)
  const [positions, normals] = [new Float32Array(corners * 3), new Float32Array(corners * 3)]
  for (let corner = 0; corner < corners; corner++) for (let axis = 0; axis < 3; axis++) {
    positions[corner * 3 + axis] = (points[corner * 4 + axis] / mostUint16) * size[axis] + start[axis]
    normals[corner * 3 + axis] = packedNormals[corner * 4 + axis] / 127
  }
  return { positions, normals, uv: Float32Array.from(new Uint16Array(buffer, first + places.uv, corners * 2), (value) => value / mostUint16), indices: new Uint16Array(buffer, first + places.indices, triangles * 3) }
}
