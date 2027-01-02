import type { Color } from 'three/webgpu'
import type { Face } from '../../geometry/face'
import type { MeshBuilder } from '../../geometry/mesh-builder'
import type { Entrance, Layers } from '../facade-job'
import type { Traces } from '../traces'
import type { Landmark } from './landmark'

/** What every piece of one front needs */
export interface LandmarkJob {
  landmark: Landmark
  layers: Layers
  /** Its heights count from the level 0 of the landmark */
  face: Face
  finishes: Map<string, Paint>
  /** Places of the texts in the sign texture */
  signs: Map<string, number[]>
  /** Collects all lamps at doors */
  entrances: Entrance[]
  /** Collects what takes the light from the sky */
  traces: Traces
}

/** Layer and colour of a finish */
export interface Paint { builder: MeshBuilder; colour: Color }
