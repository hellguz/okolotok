import type { MeshStandardNodeMaterial, Node } from 'three/webgpu'
import { specularColor, specularColorBlended, specularF90, vec3 } from 'three/tsl'

/** Mirrored light of anything that is not metal, seen head on */
const headOn = 0.04

/** Takes part of the mirrored light off rough ground: blades and grit shade one another, so a lamp behind a lawn does not turn it grey as it would a flat floor */
export function dullSheen({ material, gloss }: { material: MeshStandardNodeMaterial; gloss: Node<'float'> }) {
  material.setupSpecular = () => {
    specularColor.assign(vec3(headOn).mul(gloss))
    specularColorBlended.assign(vec3(headOn).mul(gloss))
    specularF90.assign(gloss)
  }
}
