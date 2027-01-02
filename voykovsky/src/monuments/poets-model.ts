import type { Texture } from 'three/webgpu'

/** Corners of one level of the bronze, in metres from the middle of the upper edge of its plinth, with its front at +z */
export interface BronzePart { positions: Float32Array; normals: Float32Array; uv: Float32Array; indices: Uint16Array }

/** The double statue from near and from afar, its raised inscription and the pictures of its patina and relief */
export interface PoetsModel { near: BronzePart; far: BronzePart; letters: BronzePart; colour: Texture; relief: Texture }
