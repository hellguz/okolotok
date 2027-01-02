import type { Environment } from '../../environment/environment'

/** Snow on the streets in metres, and share of ice, from which rails count as slippery */
const least = { snow: 0.01, ice: 0.3 }

/** Whether trams have to be careful in this weather */
export function isSlippery({ uniforms }: Pick<Environment, 'uniforms'>) {
  return uniforms.streetSnow.value > least.snow || uniforms.ice.value > least.ice
}
