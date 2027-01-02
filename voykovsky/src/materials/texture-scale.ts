import { Vector2 } from 'three/webgpu'
import { uniform } from 'three/tsl'

const groups = ['all', 'walls', 'ground', 'bark'] as const

export type ScaleGroup = Exclude<(typeof groups)[number], 'all'>

/** How large the patterns of the scans appear compared with their real size, which 1 shows. Joints, tiles and everything drawn in a fixed place keep their size */
class TextureScale {
  readonly values = { all: 1, walls: 1, ground: 1, bark: 1 }
  private readonly sizes: { group: ScaleGroup; real: Vector2; shown: Vector2 }[] = []

  /** The uniform to divide texture coordinates by, for a scan that covers size (in the units of those coordinates) */
  follow({ group, size }: { group: ScaleGroup; size: [number, number] }) {
    const [real, shown] = [new Vector2(...size), new Vector2(...size)]
    this.sizes.push({ group, real, shown })
    return uniform(shown)
  }

  /** Call after changing the values */
  apply() {
    for (const { group, real, shown } of this.sizes) shown.copy(real).multiplyScalar(this.values.all * this.values[group])
  }

  reset() {
    for (const group of groups) this.values[group] = 1
  }

  /** What is not at its real size, such as all:2,walls:0.5 */
  write() {
    return groups.filter((group) => this.values[group] !== 1).map((group) => `${group}:${Number(this.values[group].toFixed(3))}`).join()
  }

  read(text: string) {
    for (const group of groups) {
      const value = Number(text.split(',').find((part) => part.startsWith(`${group}:`))?.slice(group.length + 1))
      if (value > 0) this.values[group] = Math.min(Math.max(value, 0.125), 8)
    }
  }
}

export const textureScale = new TextureScale()
