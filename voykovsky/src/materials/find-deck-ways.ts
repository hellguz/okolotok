import type { Node } from 'three/webgpu'
import { float, positionWorld, vec2, vec3 } from 'three/tsl'
import { wayMap } from '../weather/way-map'
import type { DeckRoad } from './find-deck-road'

/** The ways of cars on the bridge of the avenue, in the measure of weather/way-map.ts, which only knows the street below: neighbouring lanes in different layers. Metres across the road come with them */
export function findDeckWays({ across, lanes }: DeckRoad) {
  const place = positionWorld.xz.dot(vec2(...across)).toVar()
  const layers = [0, 1].map((side) => lanes.filter((_, i) => i % 2 === side).map((lane): Node<'float'> => place.sub(lane).abs()).reduce((nearest, next) => nearest.min(next)))
  const [even, odd] = layers.map((distance) => distance.negate().add(wayMap.edge + wayMap.aside).max(0))
  return { place, ways: vec3(even, odd, float(0)).toVar() }
}
