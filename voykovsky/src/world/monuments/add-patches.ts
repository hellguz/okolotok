import type { Color } from 'three/webgpu'
import type { Point3, Spot } from '../street/spot'

export interface Patch { colour: Color; /** Share of the length where the patch ends */ to: number }

const waves = 9

/** Skin in camouflage colours: patches follow each other along the surface and meet in wavy borders. surface takes shares of the length and of the width; isTurned swaps the side that is seen */
export function addPatches({ spot, surface, patches, wave = 0.05, rows = 12, isTurned = false }: { spot: Spot; surface: (along: number, across: number) => Point3; patches: Patch[]; wave?: number; rows?: number; isTurned?: boolean }) {
  patches.forEach(({ colour, to }, i) => {
    const from = i ? patches[i - 1].to : 0
    const columns = Math.max(Math.ceil((to - from) * 26), 2)
    const points = Array.from({ length: rows + 1 }, (_, r) => {
      const across = (isTurned ? rows - r : r) / rows
      const [a, b] = [borderAt({ share: from, index: i, across, wave }), borderAt({ share: to, index: i + 1, across, wave })]
      return Array.from({ length: columns + 1 }, (_, k) => surface(a + ((b - a) * k) / columns, across))
    })
    spot.skin({ material: 'metal', points, colour })
  })
}

/** The outer ends stay straight */
function borderAt({ share, index, across, wave }: { share: number; index: number; across: number; wave: number }) {
  if (share <= 0 || share >= 1) return share
  return share + wave * (Math.sin(across * waves + index * 2.3) * 0.7 + Math.sin(across * waves * 2.1 + index * 4.1) * 0.3)
}
