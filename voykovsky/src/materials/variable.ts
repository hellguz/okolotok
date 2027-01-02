import type { Node } from 'three/webgpu'

/** A value inside a shader that layers change one after the other */
export type Variable<T extends string> = Node<T> & { assign: (value: Node<T>) => unknown }
