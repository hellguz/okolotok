import { DataTexture, DataUtils, HalfFloatType, NearestFilter, RGBAFormat } from 'three/webgpu'
import { boneCount } from './bones'
import type { PersonBody } from './person-body'
import { bodyCount } from './wardrobes'

/** All clips in one picture: a column per bone and one for the shift of the hips, a row per moment; below them a row per kind of body for the rest places of its joints, which addRest() writes */
export function createClipTexture(clips: Float32Array) {
  const width = boneCount + 1
  const clipRows = clips.length / (width * 4)
  const values = new Float32Array((clipRows + bodyCount) * width * 4)
  values.set(clips)
  const texture = new DataTexture(Uint16Array.from(values, DataUtils.toHalfFloat), width, clipRows + bodyCount, RGBAFormat, HalfFloatType)
  texture.minFilter = NearestFilter
  texture.magFilter = NearestFilter
  texture.name = 'clips of people'
  texture.needsUpdate = true
  return { texture, bodyRow: clipRows }
}

/** Writes the rest places of the joints of a body into its row */
export function addRest({ texture, row, body: { joints } }: { texture: DataTexture; row: number; body: PersonBody }) {
  const { data } = texture.image
  if (!(data instanceof Uint16Array)) throw new Error('The clips are no half floats')
  for (let bone = 0; bone < boneCount; bone++) {
    const at = (row * (boneCount + 1) + bone) * 4
    for (let axis = 0; axis < 3; axis++) data[at + axis] = DataUtils.toHalfFloat(joints[bone * 3 + axis])
  }
  texture.needsUpdate = true
}
