import type { Node } from 'three/webgpu'
import { max, smoothstep, vec2 } from 'three/tsl'
import type { Environment } from '../environment/environment'

interface GrimyPlace {
  environment: Environment
  /** 1 on lawns, on pavements and paths, and in lanes of yards and on streets */
  shares: { lawn: Node<'float'>; walked: Node<'float'>; driven: Node<'float'> }
  /** 1 in the middle of the avenue to 0 some metres beside a street */
  traffic: Node<'float'>
  /** See weather/read-soil.ts */
  soil: Node<'vec2'>
  /** The pictures of drifts, of waves and of crumbs, and 0 in hollows */
  broad: Node<'vec4'>
  waves: Node<'vec4'>
  fine: Node<'vec4'>
  shade: Node<'float'>
}

/** How much a thin film, the hollows and crumbs hide of the snow */
const film = { even: 0.34, hollows: 0.2, crumbs: 0.3, most: 0.66 }

/** What the days since the last snowfall have thrown on snow: in x how much of it that hides, in y how much of that is soil. It lies in ragged patches that grow together with time */
export function findSnowGrime({ environment, shares: { lawn, walked, driven }, traffic, soil, broad, waves, fine, shade }: GrimyPlace) {
  // patches some metres wide, with smaller ones in them
  const uneven = broad.r.mul(0.5).add(waves.r.mul(0.3)).add(broad.a.mul(0.2)).toVar()
  // wheels throw grit two metres far, single splashes further
  const spray = smoothstep(0.015, 0.26, traffic.add(uneven.sub(0.5).mul(0.12)).mul(smoothstep(0, 0.05, traffic))).toVar()
  // closed lawns hold 0.35 of soil below their snow and give none away
  const earth = max(max(smoothstep(0.42, 0.9, soil.x), soil.y.mul(0.8)).mul(lawn), soil.x.mul(lawn.oneMinus())).mul(0.75).toVar()
  const worn = max(walked.mul(0.58), driven.mul(0.8)).toVar()
  const cause = max(max(spray, earth), worn).add(0.04)
  // crumbs fray the edges of patches
  const patches = smoothstep(0, 0.5, cause.mul(environment.uniforms.snowGrime).sub(uneven.mul(0.36)).sub(fine.a.sub(0.5).mul(0.3)).add(0.06)).toVar()
  const crumbs = smoothstep(0.25, 0.95, fine.a)
  // where dirt lies everywhere it is still thick in one place and thin in the next
  const thick = smoothstep(0.68, 0.32, uneven).mul(1.05).add(0.4)
  const hides = crumbs.mul(film.crumbs).add(shade.clamp().oneMinus().mul(film.hollows)).add(film.even).mul(patches).mul(thick).min(film.most)
  return vec2(hides, earth.div(spray.add(earth).add(worn).max(0.05)))
}
