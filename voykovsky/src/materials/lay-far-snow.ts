import type { Node } from 'three/webgpu'
import { float, int, min, mix, smoothstep, texture, vec2 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import type { Variable } from './variable'
import { snowLook, snowTileWidth } from './snow-look'
import { whereSeen } from './where-seen'

/** Snow and frost on the land beyond the mapped area: what laySnow() and addFrost() do on a lawn that nobody walks on, or a seam would show between the two. Three texture reads */
export function layFarSnow({ at, ground: { colour, relief, rough, gloss }, environment }: { at: Node<'vec2'>; ground: { colour: Variable<'vec3'>; relief: Variable<'vec3'>; rough: Variable<'float'>; gloss: Variable<'float'> }; environment: Environment }) {
  const { snowCover, snowDepth, slush, lamps } = environment.uniforms
  whereSeen(snowCover, () => {
    const { tile } = environment.cover
    const broad = texture(tile, at.div(23)).depth(int(0)).toVar()
    const fine = texture(tile, at.div(snowTileWidth)).depth(int(0)).toVar()
    const waves = texture(tile, at.div(vec2(8.5, 15))).depth(int(0)).bias(float(2.5)).toVar()
    const depth = snowDepth.mul(broad.r.mul(0.9).add(0.55))
    const share = smoothstep(-0.004, 0.014, depth.sub(fine.r.mul(0.045))).mul(snowCover).toVar()
    const slope = fine.gb.sub(0.5).mul(0.9).add(broad.gb.sub(0.5).mul(0.8)).add(waves.gb.sub(0.5).mul(vec2(2, 1.2))).toVar()
    slope.divAssign(slope.dot(slope).mul(1.6).add(1).sqrt())
    const lamplit = lamps.clamp().toVar()
    slope.mulAssign(lamplit.mul(-0.65).add(1))
    const shade = mix(fine.r.mul(0.3).add(fine.a.mul(0.15)).add(waves.r.mul(0.3)).add(broad.r.mul(0.25)), float(0.6), lamplit.mul(0.6)).toVar()
    const look = snowLook({ environment, shade, slope, dirt: float(0) })
    const melting = slush.mul(0.15)
    colour.assign(mix(colour, look.colour.mul(melting.mul(0.45).oneMinus()), share))
    rough.assign(mix(rough, mix(float(0.88), float(0.4), melting), share))
    gloss.assign(mix(gloss, float(0.5), share))
    relief.assign(mix(relief, look.relief, min(share.mul(1.3), 1)))
  })
}
