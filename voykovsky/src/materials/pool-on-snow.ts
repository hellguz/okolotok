import type { Node } from 'three/webgpu'
import { float, max, mix, smoothstep, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { snowWater } from './standing-water'
import type { Variable } from './variable'
import { whereSeen } from './where-seen'

interface SnowPool {
  ground: { colour: Variable<'vec3'>; relief: Variable<'vec3'>; rough: Variable<'float'>; gloss: Variable<'float'> }
  /** Share of snow at this place */
  share: Node<'float'>
  /** Where feet and wheels have pressed the snow so hard that no water gets through */
  trampled: Node<'float'>
  /** 0 in the hollows of prints and ruts */
  shade: Node<'float'>
  /** The pictures of drifts and of waves */
  broad: Node<'vec4'>
  waves: Node<'vec4'>
  environment: Environment
}

/** Dirty meltwater: over the grey ice below it, and where it is deep; and how much a soaked rim darkens the snow */
const [shallow, deep, rim] = [vec3(0.105, 0.098, 0.086), vec3(0.04, 0.034, 0.026), 0.5]

/** Rain and meltwater stand in trodden snow, because the ice below holds them: first in single prints, then in wide pools with a grey, soaked rim. Where the frost is back they are ice, which lay-snow.ts paints */
export function poolOnSnow({ ground: { colour, relief, rough, gloss }, share, trampled, shade, broad, waves, environment }: SnowPool) {
  const { slush, rain, puddles, ice } = environment.uniforms
  const soaked = max(slush.mul(max(puddles, float(0.45))), rain.mul(1.4)).clamp().mul(ice.oneMinus()).toVar()
  whereSeen(soaked.mul(trampled).mul(share), () => {
    // wide hollows that feet have worn, and prints on their bottom
    const bed = broad.r.mul(0.5).add(broad.a.mul(0.25)).add(waves.r.mul(0.25)).sub(0.5).mul(1.5).add(shade.sub(0.5).mul(0.42)).add(0.5)
    const depth = soaked.mul(0.72).sub(bed).mul(smoothstep(0.2, 0.8, trampled)).sub(trampled.oneMinus().mul(0.3)).toVar()
    const wet = smoothstep(-0.2, 0.01, depth).mul(share)
    colour.mulAssign(wet.mul(-rim).add(1))
    rough.assign(mix(rough, float(0.34), wet.mul(0.8)))
    snowWater.assign(smoothstep(0, 0.035, depth).mul(smoothstep(0.35, 0.75, share)))
    colour.assign(mix(colour, mix(shallow, deep, smoothstep(0.02, 0.3, depth)), snowWater.mul(0.9)))
    relief.assign(mix(relief, vec3(waves.g.sub(0.5).mul(0.05), 1, waves.b.sub(0.5).mul(0.05)), snowWater.mul(0.97)))
    rough.assign(mix(rough, float(0.08), snowWater))
    gloss.assign(mix(gloss, float(0.75), snowWater))
  })
}
