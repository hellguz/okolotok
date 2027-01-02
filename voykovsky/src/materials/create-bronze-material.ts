import { MeshStandardNodeMaterial, type Texture } from 'three/webgpu'
import { float, max, mix, normalMap, normalView, normalWorld, select, smoothstep, texture, uv, vec2, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { addWetness } from './add-wetness'

const bare = vec3(0.3, 0.215, 0.12)
/** Green-blue salts, and the old brown metal that stays where no rain gets */
const salts = vec3(0.15, 0.235, 0.2)
const brown = vec3(0.05, 0.04, 0.028)

/** Old bronze outdoors: bare brown metal where hands and rain rub it, green-blue salts where rain and light reach, dark brown metal in folds and below; the letters of the plate, whose place in the pictures is 0, are rubbed bare; relief holds the slope in red and green and the shade of folds in blue */
export function createBronzeMaterial({ colour, relief, environment }: { colour: Texture; relief: Texture; environment: Environment }) {
  const material = new MeshStandardNodeMaterial()
  const baked = texture(relief)
  const patina = texture(colour).rgb
  const slope = baked.rg.mul(2).sub(1)
  const rise = slope.dot(slope).oneMinus().max(0.02).sqrt()
  const isLetter = uv().x.add(uv().y).lessThan(0.001)
  material.normalNode = select(isLetter, normalView, normalMap(vec3(slope, rise).mul(0.5).add(0.5), vec2(1, -1)))
  // the scan holds where water runs, the normal what looks at the sky
  const runs = smoothstep(0.004, 0.028, patina.g.sub(patina.r))
  const open = smoothstep(0.35, 0.95, baked.b).mul(smoothstep(-0.35, 0.55, normalWorld.y).mul(0.8).add(0.2))
  const green = max(open, runs.mul(0.9)).mul(select(isLetter, 0, 0.82)).toVar()
  const uneven = smoothstep(0.004, 0.09, patina.g).mul(0.5).add(0.75)
  const skin = mix(brown, salts.mul(uneven), green).mul(baked.b.mul(0.5).add(0.5))
  material.metalnessNode = mix(float(0.6), float(0.12), green)
  addWetness({ material, colour: select(isLetter, bare, skin), roughness: mix(float(0.42), float(0.72), green), environment })
  return material
}
