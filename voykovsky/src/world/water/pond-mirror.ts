import { CubeRenderTarget, HalfFloatType, LinearMipmapLinearFilter, type Node } from 'three/webgpu'
import { cubeTexture, uniform, vec2, vec3 } from 'three/tsl'
import type { Pond } from '../area'

/** Metres above the water from which its surroundings are photographed */
const eye = 1
/** Most height above or below the water at which a spot still belongs to it */
const reach = 0.4

/** Surroundings of one pond as a cube picture, taken from a spot above its middle by PondCamera. Readers correct for the distance to the walls of trees and houses around it, so a mirrored thing stands where it belongs */
export class PondMirror {
  readonly pond: Pond
  readonly cube: CubeRenderTarget
  /** 1 once there is a picture */
  readonly isReady = uniform(0)
  private readonly bounds: { west: number; east: number; north: number; south: number }

  constructor({ pond, side }: { pond: Pond; side: number }) {
    this.pond = pond
    this.cube = new CubeRenderTarget(side, { type: HalfFloatType, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: false })
    const [xs, zs] = [pond.ring.map(([x]) => x), pond.ring.map(([, z]) => z)]
    this.bounds = { west: Math.min(...xs), east: Math.max(...xs), north: Math.min(...zs), south: Math.max(...zs) }
  }

  /** Where the picture is taken from */
  get eye() {
    const { mirror: { at: [x, z] }, level } = this.pond
    return { x, y: level + eye, z }
  }

  /** 1 on the water, 0 elsewhere, and 0 as long as there is no picture */
  covers(place: Node<'vec3'>) {
    const { west, east, north, south } = this.bounds
    const isInside = place.x.greaterThan(west).and(place.x.lessThan(east)).and(place.z.greaterThan(north)).and(place.z.lessThan(south)).and(place.y.sub(this.pond.level).abs().lessThan(reach))
    return isInside.select(this.isReady, 0)
  }

  /** Light that comes to a place on the water from a direction above it; blur goes from 0 to 1 */
  read({ from, course, blur }: { from: Node<'vec3'>; course: Node<'vec3'>; blur: Node<'float'> }) {
    const [west, east, north, south] = this.pond.mirror.walls
    const { x, y, z } = this.eye
    const wall = vec2(course.x.greaterThan(0).select(east, west), course.z.greaterThan(0).select(south, north)).sub(from.xz)
    const steps = wall.div(course.xz.abs().max(0.0001).mul(vec2(course.x.greaterThan(0).select(1, -1), course.z.greaterThan(0).select(1, -1))))
    const hit = from.add(course.mul(steps.x.min(steps.y).max(0.5)))
    return cubeTexture(this.cube.texture).sample(hit.sub(vec3(x, y, z))).level(blur.mul(4)).rgb
  }
}
