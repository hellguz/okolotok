import type { Mesh, Object3D } from 'three/webgpu'

/** A stiff part of a mover as a box on the ground: from its rear to its front along x of what it follows, in metres. A car or a person is one, a tram three */
export interface MoverBody { follows: Object3D; from: number; to: number; width: number; height: number }

/** Lamps in the measures of what they follow, whose front looks along x. gap is half the distance between the two headlamps, 0 for a single one; tail is left out if nothing glows behind */
export interface MoverLampSet { follows: Object3D; front: { x: number; y: number; gap: number }; tail?: { /** Left out if it is the same; the rear of a long tram is another body */ follows?: Object3D; x: number; y: number }; tone: 'warm' | 'cool'; /** Next to a car with low beam */ power?: number }

export type MoverLayer = 'cars' | 'trams'

/** What a moving thing hands over once. Its visible meshes belong in the scene with castShadow false and receiveShadow true. casters give its outline to the sun: visible meshes, or simpler ones that are never shown, on the same bones or children of object */
export interface MoverParts { /** The layer of the scene with which its shadow, shade and light are hidden; cars if left out */ layer?: MoverLayer; object: Object3D; casters: Mesh[]; bodies: MoverBody[]; lamps?: MoverLampSet }

/** What may change while it moves; it has no shadow, shade or light while object is invisible */
export interface Mover {
  /** Share of its headlamps, 0 for off; without street lamps by day they are off anyway */
  headlamps: number
  isBraking: boolean
  /** Call when it leaves the area for good */
  remove(): void
}
