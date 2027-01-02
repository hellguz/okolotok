import type { Node } from 'three/webgpu'
import { cameraPosition, float, int, mix, positionWorld, smoothstep, texture } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { slushLayer } from '../litter/litter-map-layout'
import { readWithoutRepeat } from './read-without-repeat'

/** Metres across the tile of crumbled ice */
export const slushWidth = 1.6
/** Mean height in the tile */
export const slushLevel = 0.64
/** Share of the ground that all grains together cover, for places too far away to see single ones, as multiples of the width of the tile */
const grains = { cover: 0.16, near: 2.5, far: 8 }

/** Crumbled wet ice: height in x, slopes around the middle in y and z, marks of the grains in w, see weather/fill-slush-tile.ts. repeats costs half as much and is for places where a second, larger picture hides the repetition */
export function readSlush({ environment, at, width = slushWidth, repeats = false }: { environment: Environment; at: Node<'vec2'>; width?: number; repeats?: boolean }) {
  if (!repeats) return readWithoutRepeat({ environment, uv: at.div(width), layer: slushLayer })
  return texture(environment.cover.tile, at.div(width)).depth(int(slushLayer))
}

/** Where a grain of dirt lies, if the place is dirty by this amount from 0 to 1. More dirt adds grains and moves none */
export function findGrains({ marks, dirt, width = slushWidth }: { marks: Node<'float'>; dirt: Node<'float'>; width?: number }) {
  const mark = dirt.clamp().mul(0.8).oneMinus()
  const far = smoothstep(width * grains.near, width * grains.far, positionWorld.sub(cameraPosition).length())
  return mix(smoothstep(mark, mark.add(0.1), marks), float(grains.cover).mul(dirt.clamp()), far)
}
