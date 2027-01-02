import { Vector3 } from 'three/webgpu'
import { roundOutline } from './round-outline'
import type { Place, TramParts } from './tram-parts'

/** Box along x with round corners seen from the front, and edges that curve over to both ends */
export function addSoftBox({ parts, middle, size, radius, bevel, steps = 8 }: { parts: TramParts; middle: Vector3; size: { depth: number; height: number; width: number }; radius: number; bevel: number; steps?: number }) {
  const half = size.depth / 2
  // place along x, how far the edge has drawn in, how far its normal looks along x
  const rows = [[-half, 1, -0.95], [-half + bevel * 0.3, 0.3, -0.7], [-half + bevel, 0, -0.1], [half - bevel, 0, 0.1], [half - bevel * 0.3, 0.3, 0.7], [half, 1, 0.95]]
  const rings = rows.map(([x, inset, lean]) => {
    const drawn = bevel * inset
    return roundOutline({ width: size.width - drawn * 2, height: size.height - drawn * 2, radius: Math.max(radius - drawn, 0.004), steps }).map((spot): Place => {
      const flat = Math.sqrt(1 - lean * lean)
      return { position: middle.clone().add(new Vector3(x, spot.y, spot.x)), normal: new Vector3(lean, spot.along * flat, spot.across * flat) }
    })
  })
  const count = rings[0].length
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < count; k++) {
    const next = (k + 1) % count
    parts.quad([rings[i - 1][k], rings[i - 1][next], rings[i][next], rings[i][k]])
  }
  for (const [ring, side] of [[rings[0], -1], [rings[rings.length - 1], 1]] as const) {
    const normal = new Vector3(side, 0, 0)
    const centre = { position: middle.clone().add(new Vector3(side * half, 0, 0)), normal }
    ring.forEach(({ position }, k) => parts.triangle([centre, { position, normal }, { position: ring[(k + 1) % count].position, normal }]))
  }
}
