import type { Node } from 'three/webgpu'
import { attribute, cos, float, hash, mix, positionGeometry, select, sin, vec2, vec3 } from 'three/tsl'
import { slimmest } from './leaf-kinds'

interface LeafPose {
  /** 0 heart, 1 maple, 2 small */
  kind: Node<'float'>
  /** Half length in metres */
  size: Node<'float'>
  /** A number that only this leaf has; its curl follows from it */
  seed: Node<'uint'>
  /** Radians */
  yaw: Node<'float'>
  tilt: Node<'float'>
  /** 0 curled up and dry, 1 stuck to the ground */
  flat: Node<'float'>
}

/** Corner of a curled leaf of createLeafGeometry() around its middle, with its normal, its place on the leaf and its distance from the middle */
export function bendLeaf({ kind, size, seed, yaw, tilt, flat }: LeafPose) {
  const broad = attribute<'vec4'>('broad', 'vec4')
  const spot = select(kind.lessThan(0.5), broad.xy, select(kind.lessThan(1.5), broad.zw, positionGeometry.xy)).toVar()
  const ring = positionGeometry.z
  const curl = flat.mul(-0.88).add(1)
  // rolled along the middle vein, across it, and twisted
  const [along, across, twist] = [hash(seed.add(41)).mul(0.62).sub(0.2).mul(curl), hash(seed.add(43)).mul(0.95).sub(0.15).mul(curl), hash(seed.add(47)).sub(0.5).mul(0.7).mul(curl)]
  const { x } = spot
  const y = spot.y.mul(mix(float(slimmest), float(1), hash(seed.add(59))))
  const height = along.mul(x).mul(x).add(across.mul(y).mul(y)).add(twist.mul(x).mul(y)).add(select(ring.lessThan(-0.5), curl.mul(0.16), float(0)))
  const slope = vec2(along.mul(x).mul(2).add(twist.mul(y)), across.mul(y).mul(2).add(twist.mul(x)))
  const [c, s] = [cos(yaw), sin(yaw)]
  const lean = tilt
  const place = tip({ p: turn({ p: vec3(x, height, y), c, s }), lean, side: hash(seed.add(53)) })
  const normal = tip({ p: turn({ p: vec3(slope.x.negate(), 1, slope.y.negate()), c, s }), lean, side: hash(seed.add(53)) }).normalize()
  // the lowest edge touches the ground
  const lift = sin(lean.abs()).mul(0.62).add(mix(float(0.05), float(0.14), curl))
  return { place: place.mul(size), lift: lift.mul(size), normal, spot, ring }
}

function turn({ p, c, s }: { p: Node<'vec3'>; c: Node<'float'>; s: Node<'float'> }) {
  return vec3(p.x.mul(c).sub(p.z.mul(s)), p.y, p.x.mul(s).add(p.z.mul(c)))
}

/** Turns a vector by some radians around a level axis; side of 0-1 is the direction of that axis */
function tip({ p, lean, side }: { p: Node<'vec3'>; lean: Node<'float'>; side: Node<'float'> }) {
  const axis = vec3(cos(side.mul(6.283)), 0, sin(side.mul(6.283)))
  return p.mul(cos(lean)).add(axis.cross(p).mul(sin(lean))).add(axis.mul(axis.dot(p)).mul(cos(lean).oneMinus()))
}
