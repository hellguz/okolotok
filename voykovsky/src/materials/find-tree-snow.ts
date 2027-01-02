import type { Node } from 'three/webgpu'
import { mix, smoothstep, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'

/** Load from which snow on trees no longer gets whiter, only thicker */
const full = 0.8
/** The first boughs dump their load at the limit, the last ones this much later */
const spread = 0.4

/** How much snow trees carry, 0-1. With a key, 0-1, that differs from bough to bough, those whose limit is passed carry none */
export function findTreeSnow({ environment, key }: { environment: Environment; key?: Node<'float'> }) {
  const carried = environment.uniforms.branchSnow.div(full).min(1)
  return key ? carried.mul(findDumped({ environment, key }).oneMinus()) : carried
}

/** 1 where the bough with this key has dumped its snow */
export function findDumped({ environment: { uniforms: { branchSnow, branchLimit } }, key }: { environment: Environment; key: Node<'float'> }) {
  return smoothstep(-0.02, 0.02, branchSnow.sub(branchLimit).sub(key.mul(spread)))
}

/** How much higher cushions stand after a snowfall of many days */
export function findHeaped({ uniforms: { branchSnow } }: Environment) {
  return branchSnow.sub(full).max(0).mul(1.2).add(1)
}

/** The colours of the snow on the ground; hollows (shade 0) are bluer */
export function whiten(shade: Node<'float'>) {
  return mix(vec3(0.7, 0.76, 0.85), vec3(0.88, 0.9, 0.925), shade)
}
