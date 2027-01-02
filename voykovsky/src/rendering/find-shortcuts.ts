import type { NodeBuilder } from 'three/webgpu'

/** Work that a material may leave out of the light of the scene: the openness beside walls and the shade of small roofs, the openness beside walls only where the surface is too level for any wall to count, which changes nothing, haze per pixel instead of per corner, street lamps, and some of the reads that soften the edges of shadows. mirrorsSky is for panes, which work out themselves what hides the sky from them */
export interface Shortcuts { skipsWalls?: boolean; skipsLevelWalls?: boolean; hasCornerHaze?: boolean; skipsLamps?: boolean; shadowSamples?: number; mirrorsSky?: boolean }

/** What a material says in its userData.shortcuts, which the light of the whole scene follows */
export function findShortcuts({ material }: Pick<NodeBuilder, 'material'>): Shortcuts {
  return material?.userData.shortcuts ?? {}
}
