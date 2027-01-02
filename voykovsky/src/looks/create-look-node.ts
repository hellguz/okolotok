import type { Node } from 'three/webgpu'
import { screenUV, vec4 } from 'three/tsl'
import { addDither } from './add-dither'
import { addGlass } from './add-glass'
import { addGrain } from './add-grain'
import { addHalftone } from './add-halftone'
import { addSilk } from './add-silk'
import { addSmoke } from './add-smoke'
import type { Look } from './looks'
import type { LookSource } from './look-source'
import { paintTones } from './paint-tones'

const effects: Record<Look['effect'], (source: LookSource) => Node<'vec3'>> = {
  clean: (source) => paintTones({ source, colour: source.picture(screenUV), separation: source.uniforms.amount }),
  grain: addGrain,
  dither: addDither,
  halftone: addHalftone,
  smoke: addSmoke,
  glass: addGlass,
  silk: addSilk,
}

/** The last step of the picture for one look */
export function createLookNode({ look, source }: { look: Look; source: LookSource }) {
  return vec4(effects[look.effect](source).clamp(), 1)
}
