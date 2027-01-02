import type { Node } from 'three/webgpu'

/** How much a lamp counts among those around a spot on the ground, about in step with its light there but much cheaper to work out. squared is the square of the distance from its foot in metres; from half its radius squared outwards it goes to 0 at the radius */
export function lampRankAt({ power, height, radius, squared }: Record<'power' | 'height' | 'radius' | 'squared', number>) {
  return (power * Math.min(Math.max(2 - (2 * squared) / radius ** 2, 0), 1)) / (squared + height ** 2)
}

/** The same for a shader */
export function lampRank({ power, height, radius, squared }: Record<'power' | 'height' | 'radius' | 'squared', Node<'float'>>) {
  return power.mul(squared.div(radius.mul(radius)).mul(-2).add(2).clamp()).div(squared.add(height.mul(height)))
}
