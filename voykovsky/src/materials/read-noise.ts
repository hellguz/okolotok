import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, RepeatWrapping, UnsignedByteType, type Node } from 'three/webgpu'
import { texture } from 'three/tsl'

/** Cells after which the noise repeats, and points per cell */
const [cells, points] = [64, 8]
/** The same scale that mx_noise_float has, which this stands in for */
const scale = 0.982
/** What the twelve directions of three-dimensional noise leave in a flat cut through whole numbers */
const slopes = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0, 1], [0, -1]]

const noise = createNoise()

/** Soft noise between -1 and 1 like mx_noise_float, read from a small picture instead of worked out at every point; one unit is one cell, and from afar it fades to its mean instead of flickering */
export function readNoise(at: Node<'vec2'>): Node<'float'> {
  return texture(noise, at.div(cells)).r.mul(2).sub(1)
}

function createNoise() {
  const side = cells * points
  const data = new Uint8Array(side * side)
  const corners = Array.from({ length: cells * cells }, (_, i) => slopes[scramble(i) % slopes.length])
  for (let row = 0; row < side; row++) for (let column = 0; column < side; column++) {
    data[row * side + column] = Math.round((readCell({ corners, x: (column + 0.5) / points, y: (row + 0.5) / points }) * scale * 0.5 + 0.5) * 255)
  }
  const picture = new DataTexture(data, side, side, RedFormat, UnsignedByteType)
  picture.wrapS = picture.wrapT = RepeatWrapping
  picture.magFilter = LinearFilter
  picture.minFilter = LinearMipmapLinearFilter
  picture.generateMipmaps = true
  picture.needsUpdate = true
  return picture
}

function readCell({ corners, x, y }: { corners: number[][]; x: number; y: number }) {
  const [left, top] = [Math.floor(x), Math.floor(y)]
  const [u, v] = [ease(x - left), ease(y - top)]
  const upper = blend(slope({ corners, left, top, x, y }), slope({ corners, left: left + 1, top, x, y }), u)
  const lower = blend(slope({ corners, left, top: top + 1, x, y }), slope({ corners, left: left + 1, top: top + 1, x, y }), u)
  return blend(upper, lower, v)
}

function slope({ corners, left, top, x, y }: { corners: number[][]; left: number; top: number; x: number; y: number }) {
  const [across, down] = corners[(top % cells) * cells + (left % cells)]
  return across * (x - left) + down * (y - top)
}

/** A whole number that looks random but is the same at every start */
function scramble(value: number) {
  const mixed = Math.imul(value ^ (value >>> 15), 0x2c1b3c6d) + 0x9e3779b9
  const again = Math.imul(mixed ^ (mixed >>> 12), 0x297a2d39)
  return (again ^ (again >>> 15)) >>> 0
}

function ease(t: number) {
  return t * t * t * (t * (t * 6 - 15) + 10)
}

function blend(from: number, to: number, share: number) {
  return from + (to - from) * share
}
