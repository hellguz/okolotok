import { Color } from 'three/webgpu'
import type { TownJob } from './town-job'

const iron = new Color('#3a3b3a')
/** Width of the boards around the slats and depth of a leaf */
const [stile, thick, off] = [0.065, 0.035, 0.03]
const pitch = 0.085

/** Two leaves with slats, folded open against the wall, or closed over the window; left out where there is no room */
export function addShutters({ job, rect: [u0, u1, y0, y1], isClosed }: { job: TownJob; rect: number[]; isClosed: boolean }) {
  const { face, plan: { axes }, town, layers, skins } = job
  const leaf = (u1 - u0) / 2
  if (face.length / axes - (u1 - u0) < leaf * 2 + 0.06) return
  const colour = new Color(town.shutters)
  const gap = town.surround === 'none' ? 0.02 : 0.03
  const spots = isClosed ? [u0, u0 + leaf] : [u0 - leaf - gap, u1 + gap]
  const builder = layers[skins.timber]
  for (const u of spots) {
    const [a, b, low, high] = [u + 0.005, u + leaf - 0.005, y0 + 0.01, y1 - 0.01]
    const front = off + thick
    for (const [p, q, r, s] of [[a, a + stile, low, high], [b - stile, b, low, high], [a + stile, b - stile, low, low + stile * 1.4], [a + stile, b - stile, high - stile, high], [a + stile, b - stile, (low + high) / 2 - stile / 2, (low + high) / 2 + stile / 2]]) face.box({ builder, min: [p, r, 0.005], max: [q, s, front], colour })
    face.panel({ builder, rect: [a + stile, b - stile, low, high], d: off, uv: [0, 0, leaf, high - low], colour: colour.clone().multiplyScalar(0.6) })
    builder.isFine = true
    const count = Math.floor((high - low - stile * 2) / pitch)
    for (let i = 0; i < count; i++) {
      const y = low + stile * 1.4 + i * pitch
      builder.quad(face.point(a + stile, y, front - 0.004), face.point(b - stile, y, front - 0.004), face.point(b - stile, y + pitch * 0.85, off + 0.004), face.point(a + stile, y + pitch * 0.85, off + 0.004), [0, 0, leaf, pitch], colour)
    }
    builder.isFine = false
  }
  layers.metal.isFine = true
  if (!isClosed) for (const u of [u0 - leaf - gap, u1 + gap + leaf]) face.box({ builder: layers.metal, min: [u - 0.02, y0 - 0.06, 0], max: [u + 0.02, y0 + 0.05, off + thick + 0.015], colour: iron })
  layers.metal.isFine = false
}
