import { Texture, type Node } from 'three/webgpu'
import { dFdx, dFdy, float, Fn, fract, If, max, mix, positionWorld, texture, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import { markDepth, type Traces } from '../world/traces'
import { loadWeathering } from './load-weathering'

/** How much duller dirt makes a surface, and how much glossier damp does */
const [dulling, wetting] = [0.3, 0.45]
/** Metres over which a strip begins and ends */
const cutLength = 0.15

/** Factors for colour and roughness of a surface; runs is 1 where most water comes down a wall, for walls that get wet; pattern holds soft patches in blue */
export interface Stains { colour: Node<'vec3'>; roughness: Node<'float'>; runs: Node<'float'>; pattern: Texture }

/** Dirt, leaks and repairs on walls: every mark is one of the shapes of weathering.jpg, stretched, mirrored and tinted for itself */
export function createStains({ stains }: Traces): Stains {
  if (!config.weathering.isOn) return { colour: vec3(1), roughness: float(1), runs: float(0), pattern: new Texture() }
  const pattern = loadWeathering()
  // the detail part of the textures can change the width while the page runs
  const pixels = uniform(0).onRenderUpdate(() => config.picture.texturePixels)
  // smaller versions would mix neighbouring shapes
  const lastLevel = uniform(0).onRenderUpdate(() => Math.log2(config.picture.texturePixels) - 6)
  // roughness and runs are found along with the colour, in one pass over the marks
  const change = Fn(() => {
    const tint = vec4(1).toVar()
    const [across, down] = [dFdx(positionWorld).toVar(), dFdy(positionWorld).toVar()]
    const pixel = vec2(max(across.xz.length(), down.xz.length()), max(across.y.abs(), down.y.abs())).toVar()
    stains.visit((read) => {
      const [corner, frame] = [read(0).toVar(), read(1).toVar()]
      const away = positionWorld.sub(corner.xyz).toVar()
      const along = away.xz.dot(frame.xy).toVar()
      const below = along.mul(frame.w).sub(away.y).div(frame.z).toVar()
      const off = away.x.mul(frame.y).sub(away.z.mul(frame.x)).abs()
      If(along.greaterThan(0).and(along.lessThan(corner.w)).and(below.greaterThan(0)).and(below.lessThan(1)).and(off.lessThan(markDepth)), () => {
        const [cell, look] = [read(2).toVar(), read(3).toVar()]
        const spot = cell.xy.add(cell.zw.mul(vec2(along.div(corner.w), below)))
        const step = pixel.mul(cell.zw.abs()).div(vec2(corner.w, frame.z)).mul(pixels)
        const level = max(step.x, step.y).max(1).log2().toVar()
        const shape = texture(pattern, spot).level(level.min(lastLevel))
        const isSoft = look.w.floor().mod(2)
        const ends = along.min(corner.w.sub(along)).div(cutLength).min(1)
        const mask = mix(shape.r, shape.g, isSoft).mul(look.w.greaterThanEqual(2).select(ends, 1)).mul(level.sub(lastLevel).mul(0.6).oneMinus().clamp()).toVar()
        tint.assign(vec4(tint.rgb.mul(mix(vec4(1), look, mask).rgb), tint.a.min(mask.mul(fract(look.w)).oneMinus())))
      })
    })
    return tint
  })().toVar()
  const runs = change.a.oneMinus()
  return { colour: change.rgb, roughness: change.g.oneMinus().clamp().mul(dulling).add(1).mul(mix(float(1), float(1 - wetting), runs)), runs, pattern }
}
