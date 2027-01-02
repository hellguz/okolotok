/** The part of the simplifier that src/cooking uses; three.js brings it along without types */
declare module 'three/examples/jsm/libs/meshopt_simplifier.module.js' {
  export const MeshoptSimplifier: {
    ready: Promise<void>
    getScale(positions: Float32Array, stride: number): number
    simplify(index: Uint32Array, positions: Float32Array, stride: number, most: number, error: number, flags?: string[]): [Uint32Array, number]
  }
}
