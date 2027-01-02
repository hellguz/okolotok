import { BufferAttribute, BufferGeometry } from 'three/webgpu'
import { createRandom } from '../../geometry/create-random'

/** What a vertex belongs to, read by the material as the last number of blade; .4 more is the stem of a flower */
export const herbKinds = { clover: 0, plantain: 1, dandelion: 2, yellow: 3, white: 4 }

interface Plant { x: number; z: number; rank: number }

/** Clover, plantain and dandelions for one square of lawn, in metres; whole plants share a rank, so they come and go as one */
export function createHerbs({ cell, seed }: { cell: number; seed: number }) {
  const herbs = new HerbBuilder({ cell, random: createRandom(seed) })
  for (const rank of [0.1, 0.22, 0.4, 0.62, 0.85]) herbs.addClover(rank)
  for (const rank of [0.18, 0.55, 0.9]) herbs.addRosette({ rank, kind: herbKinds.plantain, leaves: 6, length: 0.075, width: 0.019 })
  for (const rank of [0.15, 0.5, 0.8]) herbs.addDandelion(rank)
  return herbs.build()
}

class HerbBuilder {
  private readonly cell: number
  private readonly random: () => number
  private readonly positions: number[] = []
  private readonly roots: number[] = []
  private readonly blades: number[] = []
  private readonly indices: number[] = []

  constructor({ cell, random }: { cell: number; random: () => number }) {
    this.cell = cell
    this.random = random
  }

  /** A patch of three-part leaves on thin stalks, which are too fine to draw, with some white heads */
  addClover(rank: number) {
    const middle = this.place(rank)
    for (let leaf = 0; leaf < 15; leaf++) {
      const [angle, away] = [this.random() * Math.PI * 2, Math.sqrt(this.random()) * 0.14]
      const plant = { ...middle, x: middle.x + (Math.cos(angle) * away) / this.cell, z: middle.z + (Math.sin(angle) * away) / this.cell }
      const [height, turn] = [0.045 + this.random() * 0.035, this.random() * 2]
      for (let part = 0; part < 3; part++) this.addLeaf({ plant, kind: herbKinds.clover, angle: turn + (part * Math.PI * 2) / 3, from: 0.001, length: 0.013 + this.random() * 0.004, width: 0.0065, low: height, high: height + 0.003 })
      if (leaf % 5 === 0) this.addHead({ plant, kind: herbKinds.white, radius: 0.009, height: height + 0.03 })
    }
  }

  addDandelion(rank: number) {
    const plant = this.addRosette({ rank, kind: herbKinds.dandelion, leaves: 8, length: 0.11, width: 0.011 })
    for (let flower = 0; flower < 3; flower++) this.addHead({ plant: { ...plant, x: plant.x + (this.random() - 0.5) * (0.1 / this.cell), z: plant.z + (this.random() - 0.5) * (0.1 / this.cell) }, kind: herbKinds.yellow, radius: 0.019, height: 0.07 + this.random() * 0.07 })
  }

  /** Leaves that rise from one point and lean outwards */
  addRosette({ rank, kind, leaves, length, width }: { rank: number; kind: number; leaves: number; length: number; width: number }) {
    const plant = this.place(rank)
    const turn = this.random() * 6
    for (let i = 0; i < leaves; i++) this.addLeaf({ plant, kind, angle: turn + (i * Math.PI * 2) / leaves + this.random() * 0.4, from: 0.004, length: length * (0.7 + this.random() * 0.5), width, low: 0.018, high: 0.03 + this.random() * 0.03 })
    return plant
  }

  build() {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3))
    geometry.setAttribute('root', new BufferAttribute(new Float32Array(this.roots), 3))
    geometry.setAttribute('blade', new BufferAttribute(new Float32Array(this.blades), 4))
    geometry.setIndex(this.indices)
    return geometry
  }

  private place(rank: number): Plant {
    return { x: (this.random() - 0.5) * 0.8, z: (this.random() - 0.5) * 0.8, rank }
  }

  private addLeaf({ plant, kind, angle, from, length, width, low, high }: { plant: Plant; kind: number; angle: number; from: number; length: number; width: number; low: number; high: number }) {
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)]
    const shade = this.random()
    const start = this.positions.length / 3
    for (const [along, aside, height] of [[0, 0, low], [0.6, -1, (low + high) / 2 + 0.004], [0.6, 1, (low + high) / 2 + 0.004], [1, 0, high]]) {
      const away = from + along * length
      this.addVertex({ plant, x: dx * away - dz * aside * width, y: height, z: dz * away + dx * aside * width, shade, kind })
    }
    this.indices.push(start, start + 1, start + 2, start + 2, start + 1, start + 3)
  }

  /** A flower as a low cone of six sides on a stem of one narrow triangle */
  private addHead({ plant, kind, radius, height }: { plant: Plant; kind: number; radius: number; height: number }) {
    const shade = this.random()
    const start = this.positions.length / 3
    this.addVertex({ plant, x: 0, y: height + radius * 0.45, z: 0, shade, kind })
    for (let i = 0; i < 6; i++) {
      this.addVertex({ plant, x: Math.cos((i * Math.PI) / 3) * radius, y: height, z: Math.sin((i * Math.PI) / 3) * radius, shade, kind })
      this.indices.push(start, start + 1 + i, start + 1 + ((i + 1) % 6))
    }
    for (const [x, y] of [[-0.0015, 0], [0.0015, 0], [0, height]]) this.addVertex({ plant, x, y, z: 0, shade, kind: kind + 0.4 })
    this.indices.push(start + 7, start + 8, start + 9)
  }

  private addVertex({ plant, x, y, z, shade, kind }: { plant: Plant; x: number; y: number; z: number; shade: number; kind: number }) {
    this.positions.push(x, y, z)
    this.roots.push(plant.x, plant.z, plant.rank)
    this.blades.push(0, 0, shade, kind)
  }
}
