import { Frustum, Matrix4, Vector3, type PerspectiveCamera } from 'three/webgpu'
import { config } from '../config'
import type { Occluder } from './find-occluders'
import { occluderMargin } from './occluder-margin'
import { OcclusionHorizon } from './occlusion-horizon'
import type { Box } from './sort-into-cells'
import type { Town } from './town'

/** Metres that the eye may move before the skyline is made anew, a little less than the margin allows */
const mostDrift = occluderMargin - 0.08
/** Metres around the view, for the small shifts of the picture that smooth its edges */
const spareRoom = 0.5

/** What the eye can see: neither outside the picture nor behind houses. Call update(camera) every frame before everything that asks */
export class Sight {
  /** Grows whenever other things may have become visible because the eye moved */
  version = 0
  /** Grows whenever the eye moved, turned or changed its lens, so whoever sorts by the view can skip the frames in between */
  look = 0
  private readonly town: Town
  private readonly isOpen: boolean
  private readonly horizon: OcclusionHorizon
  private readonly highest: number
  private readonly lookedFrom = new Vector3(Infinity, 0, 0)
  private readonly eye = new Vector3()
  private readonly frustum = new Frustum()
  private readonly projection = new Matrix4()
  private readonly seenFrom = new Matrix4().makeScale(0, 0, 0)
  private seenLens = 0
  private isBlind = true

  /** isOpen counts everything as visible and only tells distances, for pictures that are drawn from elsewhere */
  constructor({ town, occluders, isOpen = false }: { town: Town; occluders: Occluder[]; isOpen?: boolean }) {
    this.town = town
    this.isOpen = isOpen
    this.horizon = new OcclusionHorizon(occluders)
    this.highest = Math.max(...town.solids.map(({ top }) => top))
  }

  update(camera: PerspectiveCamera) {
    camera.updateMatrixWorld()
    const lens = camera.fov * 1000 + camera.aspect
    if (lens !== this.seenLens || !this.seenFrom.equals(camera.matrixWorld)) this.look++
    this.seenLens = lens
    this.seenFrom.copy(camera.matrixWorld)
    this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.projection, camera.coordinateSystem)
    this.eye.copy(camera.position)
    if (this.lookedFrom.distanceTo(camera.position) < mostDrift) return
    this.lookedFrom.copy(camera.position)
    this.version++
    const { x, y, z } = camera.position
    // from above all roofs nearly nothing is hidden, and inside a house its own walls must not hide the rest
    this.isBlind = this.isOpen || !config.culling.isOn || y > this.highest || this.town.isBuilt({ x, z, top: y })
    if (!this.isBlind) this.horizon.look(camera.position)
  }

  /** True when an upright cylinder is behind houses; it stays true while the version is the same */
  hidesCylinder(cylinder: { x: number; z: number; radius: number; top: number }) {
    return !this.isBlind && this.horizon.hidesCylinder(cylinder)
  }

  hidesCell(cell: Box) {
    return !this.isBlind && this.horizon.hidesBox(cell)
  }

  /** True when a cell is at least partly in the picture */
  framesCell({ west, east, bottom, top, north, south }: Box) {
    if (this.isOpen) return true
    for (const { normal, constant } of this.frustum.planes) {
      const farthest = normal.x * (normal.x > 0 ? east : west) + normal.y * (normal.y > 0 ? top : bottom) + normal.z * (normal.z > 0 ? south : north)
      if (farthest + constant < -spareRoom) return false
    }
    return true
  }

  distanceToCell({ west, east, bottom, top, north, south }: Box) {
    const { x, y, z } = this.eye
    return Math.hypot(Math.max(west - x, 0, x - east), Math.max(bottom - y, 0, y - top), Math.max(north - z, 0, z - south))
  }
}
