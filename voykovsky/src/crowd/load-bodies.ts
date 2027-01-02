import { BufferAttribute, BufferGeometry, SRGBColorSpace, Texture } from 'three/webgpu'
import { config } from '../config'
import { siteFiles } from '../storage/site-files'
import type { PeopleAtlas, PersonBody } from './person-body'
import type { Wardrobe } from './wardrobes'

/** One mesh level in the file: counts, places of its lists after the header, and the box that its corners are shares of */
interface PackedLevel { corners: number; triangles: number; start: number[]; size: number; points: number; normals: number; uv: number; bones: number; weights: number; indices: number }
interface PackedBody { height: number; joints: number[]; foot: PersonBody['foot']; levels: PackedLevel[] }

/** The bodies of a wardrobe and the pictures that they share */
export interface LoadedWardrobe { wardrobe: Wardrobe; bodies: PersonBody[]; atlas: PeopleAtlas }

const mostUint16 = 65535

/** Loads the bodies and their pictures, which scripts/bake-people.py makes of the glb files */
export async function loadBodies(wardrobe: Wardrobe): Promise<LoadedWardrobe> {
  const { prefix, count } = wardrobe
  const [packed, colour, relief] = await Promise.all([loadFile(`${prefix}bodies.bin`), loadPicture(`${prefix}colour.avif`), loadPicture(`${prefix}relief.avif`)])
  colour.colorSpace = SRGBColorSpace
  const bodies = unpackBodies(await packed.arrayBuffer())
  if (bodies.length !== count) throw new Error(`${bodies.length} bodies instead of ${count} in ${prefix}bodies.bin`)
  return { wardrobe, bodies, atlas: { colour, relief } }
}

async function loadFile(name: string) {
  const response = await siteFiles.load(`people/${name}`)
  if (!response.ok) throw new Error(`${response.status} for people/${name}`)
  return response
}

/** Unpacked beside the page and shrunk to what the device can afford; the alpha is a number and must not touch the colours */
async function loadPicture(name: string) {
  const response = await loadFile(name)
  const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', resizeWidth: config.people.atlasPixels, resizeQuality: 'high' })
  const map = new Texture(image)
  map.name = `people ${name}`
  map.flipY = false
  map.anisotropy = 4
  // the graphics chip has its own copy by then
  map.onUpdate = () => image.close()
  map.needsUpdate = true
  return map
}

function unpackBodies(buffer: ArrayBuffer): PersonBody[] {
  const headerLength = new DataView(buffer).getUint32(0, true)
  const header: { bodies: PackedBody[] } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, headerLength)))
  const first = 4 + headerLength
  return header.bodies.map(({ height, joints, foot, levels }) => ({ height, foot, joints: Float32Array.from(joints), levels: levels.map((level) => unpackLevel({ buffer, first, level })) }))
}

function unpackLevel({ buffer, first, level }: { buffer: ArrayBuffer; first: number; level: PackedLevel }) {
  const { corners, triangles, start, size } = level
  const points = new Uint16Array(buffer, first + level.points, corners * 4)
  const packedNormals = new Int8Array(buffer, first + level.normals, corners * 4)
  const [positions, normals, parts] = [new Float32Array(corners * 3), new Float32Array(corners * 3), new Float32Array(corners)]
  for (let corner = 0; corner < corners; corner++) {
    for (let axis = 0; axis < 3; axis++) {
      positions[corner * 3 + axis] = (points[corner * 4 + axis] / mostUint16) * size + start[axis]
      normals[corner * 3 + axis] = packedNormals[corner * 4 + axis] / 127
    }
    parts[corner] = points[corner * 4 + 3]
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new BufferAttribute(Float32Array.from(new Uint16Array(buffer, first + level.uv, corners * 2), (value) => value / mostUint16), 2))
  geometry.setAttribute('part', new BufferAttribute(parts, 1))
  // as wide as the graphics chip wants them: three.js would put a wider list in the place of a narrow one when it sends it, and with the other kind of list write the program of every material a second time, in the first picture that shows it
  geometry.setAttribute('skinIndex', new BufferAttribute(Uint32Array.from(new Uint8Array(buffer, first + level.bones, corners * 4)), 4))
  geometry.setAttribute('skinWeight', new BufferAttribute(new Uint8Array(buffer, first + level.weights, corners * 4), 4, true))
  geometry.setIndex(new BufferAttribute(new Uint16Array(buffer, first + level.indices, triangles * 3), 1))
  return geometry
}
