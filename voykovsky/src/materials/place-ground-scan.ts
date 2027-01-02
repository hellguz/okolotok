import { positionWorld, vec2 } from 'three/tsl'
import { groundLayers, type GroundLayer } from './load-ground-arrays'
import { textureScale } from './texture-scale'

/** Shared by all places where a scan is laid */
const sizes = {
  asphalt: createSize('asphalt'),
  paving: createSize('paving'),
  pavers: createSize('pavers'),
  grass: createSize('grass'),
  soil: createSize('soil'),
  'asphalt-sound': createSize('asphalt-sound'),
  'asphalt-large': createSize('asphalt-large'),
}

/** Texture coordinates of a ground scan at its real size; turn is in radians */
export function placeGroundScan({ name, turn = 0 }: { name: GroundLayer; turn?: number }) {
  const { x, z } = positionWorld
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  return vec2(x.mul(cos).add(z.mul(sin)), z.mul(cos).sub(x.mul(sin))).div(sizes[name])
}

function createSize(name: GroundLayer) {
  return textureScale.follow({ group: 'ground', size: groundLayers[name].size })
}
