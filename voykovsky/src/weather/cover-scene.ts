import { Mesh, MeshStandardNodeMaterial, type Object3D } from 'three/webgpu'
import { coverSurface } from '../materials/cover-surface'
import { coverWithWater } from '../materials/cover-with-water'
import { modelCopies } from '../materials/model-copies'
import { config } from '../config'
import type { Environment } from '../environment/environment'

/** Models that have their cover, which copies made later bring along */
const covered = new WeakSet<object>()

/** Prepares every solid material below some objects for snow and rain; call before they are compiled. Leaves out the ones named, see-through ones and what has been prepared already */
export function coverScene({ roots, except, environment }: { roots: Object3D[]; except: unknown[]; environment: Environment }) {
  if (!config.weather.hasSnow && !config.weather.hasWetness) return
  const done = new Set(except)
  for (const root of roots) {
    root.traverse((object) => {
      if (!(object instanceof Mesh)) return
      for (const material of [object.material].flat()) {
        if (done.has(material)) continue
        done.add(material)
        // copies of a model are covered through it, so that they go on sharing their nodes
        const model = modelCopies.modelOf(material)
        if (!model || material.userData.staysBare) {
          cover({ material, environment })
          continue
        }
        if (!covered.has(model)) cover({ material: model, environment })
        covered.add(model)
        modelCopies.follow(material)
      }
    })
  }
}

function cover({ material, environment }: { material: unknown; environment: Environment }) {
  if (!(material instanceof MeshStandardNodeMaterial) || material.transparent || material.vertexColors) return
  if (!material.userData.staysBare) coverSurface({ material, environment })
  // the materials of roads and kerbs know how high they lie above the road
  if (config.weather.hasWetness && material.userData.lift) coverWithWater({ material, lift: material.userData.lift, environment })
}
