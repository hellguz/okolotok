import place from 'place-data'
import { MathUtils, type Node } from 'three/webgpu'
import { Fn, If, max, mix, mx_noise_float, smoothstep, vec2, vec3 } from 'three/tsl'
import { config } from '../config'

/** Water runs along the streets, so patches are longer in that direction */
const streetTurn = place.ground.streetTurn * MathUtils.DEG2RAD
const [cos, sin] = [Math.cos(streetTurn), Math.sin(streetTurn)]
/** Meltwater dries soon in the open and lasts by kerbs, in hollows and in cracks */
const openLoss = 0.45

/**
 * What the meltwater of spring leaves on hard ground: how much light is left by it (tone), and 0-1 the dark damp with frayed edges and the wet, shiny heart of the larger patches.
 * hollows and byKerb are 1 where water gathers, and frays says how far the patches fall apart into specks of a hand's width. Nothing is worked out in dry weather or where isNeeded is false
 */
export function createDampPatches({ at, damp, hollows, byKerb, frays = 1, isNeeded }: { at: Node<'vec2'>; damp: Node<'float'>; hollows: Node<'float'>; byKerb: Node<'float'>; frays?: number; isNeeded: Node<'bool'> }) {
  // specks have no sharper edges than large patches
  const soft = frays ** 2
  const found = Fn(() => {
    const result = vec3(1, 0, 0).toVar()
    // the road needs these in dry weather too, so they must not be declared inside the branch
    const [place, low, beside] = [at.toVar(), hollows.toVar(), byKerb.toVar()]
    If(damp.greaterThan(0).and(isNeeded), () => {
      const turned = vec2(place.x.mul(cos).add(place.y.mul(sin)), place.y.mul(cos).sub(place.x.mul(sin)).mul(0.55))
      const pools = mx_noise_float(turned.mul(0.5).add(13)).add(mx_noise_float(turned.mul(1.7)).mul(0.45)).div(frays)
      const frayed = mx_noise_float(place.mul(6)).mul(0.2).add(mx_noise_float(place.mul(19)).mul(0.13)).mul(frays)
      // the last damp of April covers less, but is as dark
      const cover = damp.sqrt()
      const depth = pools.add(frayed).add(beside.mul(0.5)).add(low.mul(0.3)).sub(cover.oneMinus().mul(openLoss)).sub(0.1 * frays).toVar()
      const isDamp = max(smoothstep(-0.05 * soft, 0.3 * soft, depth), low.mul(smoothstep(-0.45, 0.1, depth)).mul(0.8)).mul(smoothstep(0, 0.1, damp)).toVar()
      const wet = smoothstep(0.42, 0.8, depth).mul(cover).toVar()
      const tone = mix(isDamp, 1, damp.mul(0.3)).mul(config.asphalt.damp).oneMinus().mul(wet.mul(0.25).oneMinus())
      result.assign(vec3(tone, isDamp, wet))
    })
    return result
  })().toVar()
  return { tone: found.x, damp: found.y, wet: found.z }
}
