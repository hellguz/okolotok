import type { Node } from 'three/webgpu'

/** For the light from the surroundings of a scene, a way to work it out for a place and a direction once per corner instead of per pixel */
export const cornerLights = new WeakMap<object, (from: { position: Node<'vec3'>; normal: Node<'vec3'> }) => Node<'vec3'>>()
