import type { BufferGeometry } from 'three/webgpu'
import { createVehicleGeometry, type VehicleDetail } from './create-vehicle-geometry'
import { createVehicleShape, type VehicleShape } from './create-vehicle-shape'
import { raiseVehicleRoof } from './raise-vehicle-roof'
import type { VehicleBody, VehicleBuild } from './vehicle-body'

/** The models that were asked for before, by body and build; several bodies share one list of builds */
const known = new Map<VehicleBody, Map<VehicleBuild, VehicleModel>>()

/** A body in one build: its surface and its meshes, each made when it is first asked for. Parked and driving cars take theirs from here, so that every mesh is built and sent to the graphics chip once. Nobody may change or dispose of a mesh */
export class VehicleModel {
  readonly shape: VehicleShape
  private readonly build: VehicleBuild
  private readonly made = new Map<VehicleDetail, BufferGeometry>()

  private constructor({ body, build }: { body: VehicleBody; build: VehicleBuild }) {
    this.shape = createVehicleShape(raiseVehicleRoof(body, build.raise))
    this.build = build
  }

  static of({ body, build }: { body: VehicleBody; build: VehicleBuild }) {
    const builds = known.get(body) ?? new Map<VehicleBuild, VehicleModel>()
    known.set(body, builds)
    const model = builds.get(build) ?? new VehicleModel({ body, build })
    builds.set(build, model)
    return model
  }

  take(detail: VehicleDetail) {
    const { shape, build, made } = this
    const geometry = made.get(detail) ?? createVehicleGeometry({ shape, build, detail })
    made.set(detail, geometry)
    return geometry
  }
}
