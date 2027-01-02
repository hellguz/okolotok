import type { Node } from 'three/webgpu'
import { mix, smoothstep, vec3 } from 'three/tsl'
import place from 'place-data'
import type { Environment } from '../environment/environment'
import { groundNoise } from './ground-noise'

const strawColour = vec3(0.19, 0.152, 0.088)
/** Dead grass that has lain wet under the snow */
const rottenColour = vec3(0.098, 0.082, 0.052)
/** Green that is left after a winter, against that of summer */
const winterGreen = vec3(1.15, 0.82, 0.95)

/** Lawns that nobody waters or sows: how much of them the dry patches take, where bare soil begins, and their duller green */
const poor = place.ground.wearMap ? { dry: 0.72, bareFrom: 0.42, bareTo: 0.8, green: vec3(1.14, 0.93, 1.1) } : undefined

/** The two larger sizes of patches, which hard ground uses as well */
export interface LawnPatches { large: Node<'float'>; medium: Node<'float'> }

/** Colour of the lawns at a place on the ground, with dry patches; bare is the share of trodden soil, thin the patchiness that the grass tufts follow. Three sizes of patches overlap, so bare soil is rare, gathers in some places and has no round outline */
export function createLawnColour({ at, environment: { uniforms: { straw, mud } }, patches = findLawnPatches(at) }: { at: Node<'vec2'>; environment: Environment; patches?: LawnPatches }) {
  const { large, medium } = patches
  const fine = groundNoise(at.mul(1.7).add(23))
  const thin = large.mul(0.9).add(medium.mul(0.6)).add(fine.mul(0.5))
  const green = mix(vec3(0.039, 0.075, 0.02), vec3(0.075, 0.111, 0.035), large.mul(0.6).add(medium.mul(0.45)).add(0.45).clamp())
  const lush = poor ? green.mul(poor.green) : green
  const colour = mix(lush, vec3(0.116, 0.114, 0.055), smoothstep(poor ? -0.1 : 0.15, 0.75, thin).mul(poor?.dry ?? 0.4))
  // straw and green take turns in patches of a few metres, and it rots first where the lawn is thin
  const strawy = medium.mul(0.7).add(large.mul(0.3)).add(1).mul(straw).clamp()
  return {
    colour: mix(colour.mul(mix(vec3(1), winterGreen, straw)), mix(strawColour, rottenColour, mud.mul(smoothstep(-0.25, 0.5, thin)).mul(0.8)), strawy),
    thin,
    bare: smoothstep(poor?.bareFrom ?? 0.6, poor?.bareTo ?? 0.86, thin).mul(0.7).add(smoothstep(0.05, 0.6, thin).mul(straw).mul(0.3)),
    large,
    medium,
    fine,
  }
}

/** Patches of about 20 and 2.5 metres; hand them to createLawnColour where they are needed before it */
export function findLawnPatches(at: Node<'vec2'>): LawnPatches {
  return { large: groundNoise(at.mul(0.045)), medium: groundNoise(at.mul(0.4)) }
}
