import type { Node } from 'three/webgpu'
import { float, If, max, mix, smoothstep } from 'three/tsl'
import type { Environment } from '../environment/environment'
import type { Variable } from '../materials/variable'
import { readPrints } from './read-prints'

/** Share that painted prints on paths lose, because they point where nobody walks */
const calmed = 0.55

interface PrintedSnow {
  /** Metres on the map */
  at: Node<'vec2'>
  /** 0 to 1: how well snow takes a print here, less where it is packed hard */
  soft: Node<'float'>
  /** 1 where the snow is so thin that a sole lays the wet stones open */
  thin: Node<'float'>
  /** 1 on paths with painted prints, which stand back for the real ones */
  painted: Node<'float'>
  /** Slope, shade and pressed share of the snow, which the prints change, and the light that is left in them */
  slope: Variable<'vec2'>
  shade: Variable<'float'>
  stepped: Variable<'float'>
  left: Variable<'float'>
  environment: Environment
}

/** Lays the prints of real steps over snow. Where people really walk they take the place of the painted ones, the more the more steps there are */
export function addPrints({ at, soft, thin, painted, slope, shade, stepped, left, environment }: PrintedSnow) {
  const { slush, ice, sunDirection, dullDay, daylight } = environment.uniforms
  const prints = readPrints({ environment, at })
  const calm = painted.mul(calmed).toVar()
  slope.mulAssign(calm.oneMinus())
  shade.assign(mix(shade, float(0.55), calm))
  If(prints.w.greaterThan(0), () => {
    const share = prints.w.mul(soft).toVar()
    slope.assign(slope.mul(share.mul(0.9).oneMinus()).add(prints.xy.mul(soft).mul(1.7)))
    shade.assign(mix(shade, float(0.55), share.mul(0.8)).add(prints.z.mul(soft).mul(1.5)))
    stepped.assign(max(stepped, share))
    const hole = prints.z.mul(-2).clamp().mul(soft).toVar()
    // a low sun does not reach the bottom of a deep print, and thaw fills it with grey water
    const low = smoothstep(0.75, 0.1, sunDirection.y).mul(dullDay.oneMinus()).mul(daylight).mul(0.38)
    const wet = slush.mul(ice.mul(0.6).oneMinus()).mul(0.5)
    left.assign(float(1).sub(hole.mul(low.add(0.12))).mul(float(1).sub(smoothstep(0.05, 0.5, hole).mul(max(wet, thin.mul(0.42))))))
  })
}
