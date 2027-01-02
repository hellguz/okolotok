import type { Node } from 'three/webgpu'
import { float, Fn, int, max, mix, positionWorld, smoothstep, texture, vec3, vec4 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { isOpen } from '../weather/is-open'
import type { DeckRoad } from './find-deck-road'
import { findDeckWays } from './find-deck-ways'
import { findRoadClear } from './find-road-clear'
import { findRoadCover } from './find-road-cover'
import { findRoadWear } from './find-road-wear'
import { findSaltFilm, saltColour } from './find-salt-film'
import { snowTileWidth } from './snow-look'
import { whereSeen } from './where-seen'

/** Metres of the picture of drifts, as on the ground (materials/lay-snow.ts) */
const driftWidth = 23
/** Metres from the rim of the asphalt over which snow is left lying as at a kerb */
const gutter = 1.1
/** The number that stands for the avenue in the map of roads */
const avenue = 2
/** Slush on the avenue */
const slushColour = vec3(0.26, 0.255, 0.24)

/** The snow of the avenue on its bridge, which is built as a thing and not painted on the ground: share is what is left of it, wet how bare and wet the asphalt is, stain makes the rest grey, and salted lays dried salt on the asphalt. Beside the road nothing changes */
export function findDeckSnow({ road, environment }: { road: DeckRoad; environment: Environment }) {
  const { snowCover, streetSnow, wetness } = environment.uniforms
  const found = Fn(() => {
    const result = vec4(1, 0, 0, 0).toVar()
    const { place, ways } = findDeckWays(road)
    const rim = place.sub(road.edges[0]).min(float(road.edges[1]).sub(place)).toVar()
    whereSeen(smoothstep(0, 0.05, rim).mul(snowCover), () => {
      const at = positionWorld.xz
      const [broad, fine] = [driftWidth, snowTileWidth].map((width) => texture(environment.cover.tile, at.div(width)).depth(int(0)).toVar())
      const busy = float(avenue)
      const clear = findRoadClear({ busy, environment })
      const { wear, under } = findRoadWear({ at, ways, clear, environment })
      const { bare, slushy } = findRoadCover({ wear, depth: streetSnow, busy, clear, byKerb: smoothstep(gutter, 0, rim), fine, broad, environment })
      const wet = bare.mul(snowCover).mul(isOpen({ environment, place: positionWorld })).mul(wetness.oneMinus())
      result.assign(vec4(bare.oneMinus(), wet, max(slushy.mul(0.8), under.mul(0.3).add(0.15)).mul(mix(0.7, 1, broad.a)), findSaltFilm({ clear, wear, broad, fine }).mul(wet)))
    })
    return result
  })().toVar()
  return { share: found.x, wet: found.y, stain: (colour: Node<'vec3'>) => mix(colour, slushColour, found.z.clamp()), salted: (colour: Node<'vec3'>) => mix(colour, saltColour, found.w) }
}
