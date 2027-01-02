import { Color, Vector3 } from 'three/webgpu'
import type { RoofJob } from './add-town-roof'
import type { Chimney } from './town-design'

const brick = new Color('#8f5a45')
const plaster = new Color('#b9b1a2')
const concrete = new Color('#a19d94')
const lead = new Color('#6d7274')
const pot = new Color('#9a5f45')

/** Chimney that comes out of the roof, with a wider head and either pots or a sheet on posts */
export function addChimney({ job: { layers, top }, chimney: { at: [x, y, z], along: [ax, az], size: [length, width], height, skin, hasCap } }: { job: RoofJob; chimney: Chimney }) {
  const frame = { origin: new Vector3(x, top + y, z), right: new Vector3(ax, 0, az), out: new Vector3(-az, 0, ax) }
  const [a, b] = [length / 2, width / 2]
  const builder = skin === 'brick' ? layers.brick : layers.plaster
  const colour = skin === 'brick' ? brick : plaster
  builder.box({ ...frame, min: [-a, -1.3, -b], max: [a, height, b], colour })
  builder.box({ ...frame, min: [-a - 0.05, height - 0.24, -b - 0.05], max: [a + 0.05, height - 0.08, b + 0.05], colour })
  layers.plaster.box({ ...frame, min: [-a - 0.07, height, -b - 0.07], max: [a + 0.07, height + 0.07, b + 0.07], colour: concrete })
  layers.metal.box({ ...frame, min: [-a - 0.02, -0.5, -b - 0.02], max: [a + 0.02, 0.1, b + 0.02], colour: lead })
  const flues = Math.max(Math.round(length / 0.42), 1)
  for (let i = 0; i < flues; i++) {
    const foot = frame.origin.clone().addScaledVector(frame.right, ((i + 0.5) / flues - 0.5) * length)
    layers.plaster.tube({ path: [foot.clone().setY(foot.y + height + 0.05), foot.clone().setY(foot.y + height + (hasCap ? 0.14 : 0.32))], radii: [0.12, 0.1], sides: 8, colour: pot })
  }
  if (!hasCap) return
  layers.metal.isFine = true
  for (const p of [-1, 1]) for (const q of [-1, 1]) layers.metal.box({ ...frame, min: [p * a - 0.015, height + 0.05, q * b - 0.015], max: [p * a + 0.015, height + 0.36, q * b + 0.015], colour: lead })
  layers.metal.isFine = false
  layers.metal.box({ ...frame, min: [-a - 0.08, height + 0.36, -b - 0.08], max: [a + 0.08, height + 0.385, b + 0.08], colour: lead })
}
