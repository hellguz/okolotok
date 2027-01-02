import place from 'place-data'
import { MeshStandardNodeMaterial, type Node, type Texture } from 'three/webgpu'
import { attribute, cameraPosition, float, Fn, int, luminance, mix, mx_noise_float, positionLocal, positionWorld, smoothstep, step, texture, vec2, vec3 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { readShelter } from '../weather/read-shelter'
import type { DeckRoad } from './find-deck-road'
import { findDeckWays } from './find-deck-ways'
import { findRoadClear } from './find-road-clear'
import { findRoadCover } from './find-road-cover'
import { findRoadWear } from './find-road-wear'
import { snowTileWidth } from './snow-look'
import { whereSeen } from './where-seen'

/** Share of the paint that is gone beyond the usual */
const worn = place.ground.worn?.paint ?? 0

/** Road paint worn by tyres: greyed and broken on streets and in yards, whiter on the avenue; kinds is the baked map that tells them apart (red). Snow hides it except where wheels have laid the road bare */
export function createRoadPaintMaterial({ surfaces, kinds, deckRoad, halfX, halfZ, environment }: { surfaces: Texture; kinds: Texture; deckRoad: DeckRoad | undefined; halfX: number; halfZ: number; environment: Environment }) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, transparent: false, alphaTest: 0.5 })
  material.userData.lift = float(0)
  const at = positionWorld.xz
  const place = at.add(vec2(halfX, halfZ)).div(vec2(halfX * 2, halfZ * 2))
  const kind = texture(kinds, place)
  const freshness = smoothstep(0.55, 0.9, kind.r)
  // wheel tracks are lighter in the map and rub the paint off first
  const rubbed = kind.g.sub(0.53).max(0)
  const flakes = mx_noise_float(at.mul(9)).add(mx_noise_float(at.mul(31)).mul(0.6))
  const paint = attribute<'vec3'>('color', 'vec3')
  const usual = flakes.mul(0.6).add(mx_noise_float(at.mul(0.9)).mul(0.5)).add(rubbed.mul(0.7))
  const wear = worn ? usual.add(findRubbed({ at, paint })) : usual
  const grey = mix(vec3(0.26, 0.26, 0.25), vec3(0.4, 0.4, 0.385), freshness)
  const { wetness, snowCover } = environment.uniforms
  const wet = wetness.max(snowCover).mul(config.weather.hasWetness ? 0.38 : 0)
  material.colorNode = (worn ? fade(paint) : paint).mul(grey).mul(wear.mul(-0.45).add(1).clamp(0.55, 1.2)).mul(wet.oneMinus())
  material.roughnessNode = wet.mul(-1).add(0.8)
  material.opacityNode = step(wear, mix(0.3, 0.5, freshness)).mul(config.weather.hasSnow ? findBare({ at, surfaces, place, busy: kind.r.mul(2), deckRoad, environment }) : 1)
  // it lies in the snow of the ground instead of under its own, see weather/cover-scene.ts
  material.userData.staysBare = true
  // depth is too coarse far away to tell the paint from the asphalt, so it moves towards the camera along the line of sight
  material.positionNode = mix(positionLocal, cameraPosition, 0.0025)
  return material
}

/** Old paint is gone from the stones first, and the yellow one before the white */
function findRubbed({ at, paint }: { at: Node<'vec2'>; paint: Node<'vec3'> }) {
  const yellowness = paint.r.sub(paint.b).clamp()
  return mx_noise_float(at.mul(62)).mul(0.4).add(yellowness.mul(0.25)).add(0.32).mul(worn)
}

/** Dirt in what is left of the paint */
function fade(paint: Node<'vec3'>) {
  return mix(paint, vec3(luminance(paint)).mul(vec3(1.03, 1, 0.92)), worn * 0.5).mul(1 - worn * 0.3)
}

/** 1 where the snow of the road leaves the asphalt bare, worked out as in lay-snow.ts */
function findBare({ at, surfaces, place, busy: baked, deckRoad, environment }: { at: Node<'vec2'>; surfaces: Texture; place: Node<'vec2'>; busy: Node<'float'>; deckRoad: DeckRoad | undefined; environment: Environment }) {
  return Fn(() => {
    const bare = float(1).toVar()
    whereSeen(environment.uniforms.snowCover, () => {
      const { tile } = environment.cover
      const broad = texture(tile, at.div(23)).depth(int(0)).toVar()
      const fine = texture(tile, at.div(snowTileWidth)).depth(int(0)).toVar()
      // the maps know the street under the bridge, not the avenue on it
      const isOnDeck = deckRoad ? step(deckRoad.from, at.y).mul(step(deckRoad.above, positionWorld.y)).toVar() : float(0)
      const below = readShelter({ environment, place: positionWorld }).gba
      const ways = (deckRoad ? mix(below, findDeckWays(deckRoad).ways, isOnDeck) : below).toVar()
      const busy = mix(baked, float(2), isOnDeck).toVar()
      const byKerb = smoothstep(0.97, 0.6, texture(surfaces, place).level(float(2)).r).mul(isOnDeck.oneMinus())
      const clear = findRoadClear({ busy, environment })
      const { wear } = findRoadWear({ at, clear, ways, environment })
      const cover = findRoadCover({ wear, depth: environment.uniforms.streetSnow, busy, clear, byKerb, fine, broad, environment })
      bare.assign(mix(float(1), cover.bare, environment.uniforms.snowCover))
    })
    return bare
  })()
}
