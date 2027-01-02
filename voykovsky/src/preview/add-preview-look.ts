import { Vector2, type Node, type PassNode, type PerspectiveCamera } from 'three/webgpu'
import { rtt, uniform } from 'three/tsl'
import { createLookNode } from '../looks/create-look-node'
import { findFarShare } from '../looks/find-far-share'
import { LookValues } from '../looks/look-values'
import { looks, realistic } from '../looks/looks'
import { readLook } from '../looks/read-look'

/** The look of the address on top of a preview, whose pass must not have several samples per pixel for smoke and silk */
export function addPreviewLook({ picture, scenePass, camera, elevation }: { picture: Node<'vec4'>; scenePass: PassNode; camera: PerspectiveCamera; elevation: number }) {
  const name = readLook()
  if (name === realistic) return { node: picture, update: () => {} }
  const look = looks[name]
  const { depthTexture: depth } = scenePass.renderTarget
  if (!depth) throw new Error('The preview has no depth picture')
  const values = new LookValues({ look, settings: { ...look.settings }, camera })
  const { uniforms, palette } = values
  const drawn = rtt(picture)
  const node = createLookNode({ look, source: { picture: (at) => drawn.sample(at).rgb, palette: palette.texture, far: () => findFarShare({ depth, shift: uniform(new Vector2()), near: uniform(camera.near), far: uniform(camera.far) }), direction: () => values.findDirection(), uniforms } })
  return { node, update: () => values.update({ elevation, ratio: 1 }) }
}
