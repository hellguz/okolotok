import type { Bone } from 'three/webgpu'
import type { Tram } from '../tram'
import { findOrigin } from './find-origin'
import { placeBodies, type BodyPlace } from './place-bodies'
import type { RailPlace, TrackPath } from './track-path'
import type { TramType } from './tram-type'

interface PosedBogie { bone: Bone; at: number; body: number; axles: { bone: Bone; at: number }[] }

/** Puts the bones of one tram where they belong on a way. Its group stays at the origin */
export class TramPoser {
  readonly bodies: BodyPlace[]
  private readonly bodyBones: Bone[]
  private readonly bogies: PosedBogie[]
  private readonly front: RailPlace = { x: 0, y: 0, z: 0, lean: 0, wire: 0, softY: 0, softLean: 0 }
  private readonly back: RailPlace = { ...this.front }

  constructor(private readonly tram: Tram, private readonly type: TramType) {
    this.bodies = type.bodies.map(() => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, lean: 0, rest: 0 }))
    this.bodyBones = type.bodies.map(({ bone }) => this.take(bone))
    this.bogies = type.bogies.map(({ bone, at, axles }) => ({
      bone: this.take(bone), at, body: type.bodies.findIndex(({ hangs }) => hangs?.rest === at),
      axles: axles.map((axle) => ({ bone: tram.find(axle.bone), at: axle.at })),
    }))
  }

  /** The middle of the tram comes to the given metres of the way */
  pose({ path, metres }: { path: TrackPath; metres: number }) {
    const { bodies, front, back, type: { bodies: shapes, bow, wheelRadius } } = this
    placeBodies({ type: this.type, path, metres, out: bodies })
    for (let i = 0; i < bodies.length; i++) {
      const { x, y, z, yaw, pitch, lean } = bodies[i]
      this.bodyBones[i].position.set(x, y, z)
      this.bodyBones[i].rotation.set(lean, yaw, pitch)
    }
    for (const { bone, at, body, axles } of this.bogies) {
      const middle = body < 0 ? metres + at : bodies[body].rest
      path.place(middle + axles[0].at, front)
      path.place(middle + axles[axles.length - 1].at, back)
      const [east, up, south] = [front.x - back.x, front.y - back.y, front.z - back.z]
      bone.position.set((front.x + back.x) / 2, (front.y + back.y) / 2, (front.z + back.z) / 2)
      bone.rotation.set((front.lean + back.lean) / 2, Math.atan2(-south, east), Math.atan2(up, Math.hypot(east, south)))
      for (const axle of axles) axle.bone.rotation.z = -((middle / wheelRadius) % (Math.PI * 2))
    }
    const { rest, y, pitch } = bodies[bow.body]
    const { hangs } = shapes[bow.body]
    path.place(hangs ? rest + bow.at - hangs.rest : metres + bow.at, front)
    this.tram.raisePantograph(front.wire - y - Math.sin(pitch) * (bow.at - findOrigin(shapes[bow.body])))
  }

  private take(name: string) {
    const bone = this.tram.find(name)
    // first the lean, then up or down, then the direction
    bone.rotation.order = 'YZX'
    return bone
  }
}
