import type { TownHole, TownJob } from './town-job'

/** Height of a stone, lengths of short and long ones and how far they stand out */
const stone = { height: 0.4, gap: 0.025, short: 0.3, long: 0.48, depth: 0.035 }

/** Stones at both ends of a wall, long and short in turn */
export function addQuoins({ job, holes }: { job: TownJob; holes: TownHole[] }) {
  const { face, layers, colours: { trim }, floors, lower, town } = job
  const [low, high] = [floors[town.hasBase ? lower + 1 : 0] + 0.02, floors[floors.length - 1] - 0.05]
  const builder = layers.plaster
  const upper = holes.filter(({ rect }) => rect[3] > low)
  const room = [Math.min(...upper.map(({ rect }) => rect[0]), face.length / 2), face.length - Math.max(...upper.map(({ rect }) => rect[1]), face.length / 2)]
  const count = Math.floor((high - low) / stone.height)
  const height = (high - low) / count
  for (const end of [0, 1]) {
    if (room[end] < stone.long + 0.16) continue
    for (let i = 0; i < count; i++) {
      const long = i % 2 === end ? stone.long : stone.short
      const [u0, u1] = end ? [face.length - long, face.length] : [0, long]
      face.box({ builder, min: [u0, low + i * height + stone.gap / 2, 0], max: [u1, low + (i + 1) * height - stone.gap / 2, stone.depth], colour: trim })
    }
  }
}
