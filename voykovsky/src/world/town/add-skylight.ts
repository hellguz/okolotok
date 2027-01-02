import { Color, Vector3 } from 'three/webgpu'
import type { RoofJob } from './add-town-roof'
import type { RoofFeature } from './town-design'

const metalFrame = new Color('#4b4e50')
/** Number of an empty room for the glass, see add-window-unit.ts */
const emptyRoom = 5.4
const [rim, lift] = [0.08, 0.07]

/** Window that lies in the slope of the roof */
export function addSkylight({ job: { layers: { metal, glass }, top }, feature: { at: [x, y, z], out: [ox, oz], slope, size: [width, height] } }: { job: RoofJob; feature: RoofFeature }) {
  const steep = Math.hypot(1, slope)
  const right = new Vector3(oz, 0, -ox)
  const up = new Vector3(-ox / steep, slope / steep, -oz / steep)
  const normal = new Vector3().crossVectors(right, up)
  const origin = new Vector3(x, top + y, z)
  const place = { origin, right, up, normal }
  const [outer, inner] = [[-width / 2, width / 2, 0, height], [-width / 2 + rim, width / 2 - rim, rim, height - rim]].map(([a, b, low, high]) => [[a, low], [b, low], [b, high], [a, high]])
  for (let i = 0; i < 4; i++) {
    const k = (i + 1) % 4
    const [a, b, c, d] = [outer[i], outer[k], inner[k], inner[i]]
    metal.quad(spot(place, a, lift), spot(place, b, lift), spot(place, c, lift), spot(place, d, lift), [0, 0, 1, rim], metalFrame)
    metal.quad(spot(place, a, -0.02), spot(place, b, -0.02), spot(place, b, lift), spot(place, a, lift), [0, 0, 1, rim], metalFrame)
  }
  const [a, b, c, d] = inner.map((corner) => spot(place, corner, lift - 0.02))
  glass.quad(a, b, c, d, [rim, rim, width - rim, height - rim], new Color(width, height, emptyRoom))
}

function spot({ origin, right, up, normal }: { origin: Vector3; right: Vector3; up: Vector3; normal: Vector3 }, [u, v]: number[], off: number) {
  return origin.clone().addScaledVector(right, u).addScaledVector(up, v).addScaledVector(normal, off)
}
