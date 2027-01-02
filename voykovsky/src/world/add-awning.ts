import { Color } from 'three/webgpu'
import type { Awning } from './area'
import type { FacadeJob } from './facade-job'
import { groundAt } from './ground-at'

/** Shop canopy: a box roof with a coloured edge, or an open frame of thin steel tubes */
export function addAwning({ job, awning: { at, width, height, depth, colour, isFrame } }: { job: FacadeJob; awning: Awning }) {
  const { layers: { metal: builder }, face } = job
  const paint = new Color(colour)
  const u0 = Math.min(Math.max(face.length * at - width / 2, 0), face.length - width)
  const u1 = u0 + width
  const y = groundAt(job, (u0 + u1) / 2) + height
  if (!isFrame) job.traces.addShelter([[u0, 0], [u1, 0], [u1, depth], [u0, depth]].map(([u, d]) => face.point(u, y, d)))
  if (!isFrame) {
    face.box({ builder, min: [u0, y, 0], max: [u1, y + 0.42, depth], colour: paint })
    for (const u of [u0 + 0.1, u1 - 0.1]) builder.tube({ path: [face.point(u, y + 1.2, 0.02), face.point(u, y + 0.4, depth - 0.1)], radii: [0.02, 0.02], sides: 4, colour: paint })
    return
  }
  const radii = [0.025, 0.025]
  for (const [d, lift] of [[depth, 0.1], [depth * 0.66, 0.2], [depth * 0.33, 0.3]]) builder.tube({ path: [face.point(u0, y + lift, d), face.point(u1, y + lift, d)], radii, sides: 4, colour: paint })
  const count = Math.round(width / 0.9)
  for (let i = 0; i <= count; i++) {
    const u = u0 + (width * i) / count
    builder.tube({ path: [face.point(u, y + 0.4, 0), face.point(u, y + 0.1, depth)], radii, sides: 4, colour: paint })
    if (i % 3 === 0) builder.tube({ path: [face.point(u, y - 0.5, 0), face.point(u, y + 0.13, depth * 0.85)], radii, sides: 4, colour: paint })
  }
}
