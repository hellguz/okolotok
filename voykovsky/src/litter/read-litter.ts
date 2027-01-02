import type { Node } from 'three/webgpu'
import { float, floor, fract, int, texture } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { catchReach, litterMapLayout } from './litter-map-layout'
import { tileSize } from '../weather/tile-size'

/** What the litter map knows about a place: amount of leaves that the crowns above drop, metres to the nearest wall, fence or trunk (negative inside houses), shares of maple and of small leaves */
export function readLitter({ environment, place }: { environment: Environment; place: Node<'vec2'> }) {
  const { tile, half } = environment.cover
  const { firstLayer, across, rim } = litterMapLayout
  // of the painted tile; until then the tile is one pixel that says that nothing lies anywhere
  const size = tileSize
  const at = place.div(half).mul(0.5).add(0.5).clamp(0, 0.9999).mul(across)
  const cell = floor(at)
  const spot = fract(at).mul(size - rim * 2).add(rim).div(size)
  const found = texture(tile, spot).depth(int(cell.x.add(cell.y.mul(across)).add(firstLayer))).level(float(0)).toVar()
  return { under: found.r, distance: found.g.sub(0.5).mul(catchReach * 2).toVar(), maple: found.b, small: found.a }
}
