import type { Node } from 'three/webgpu'
import { cos, cross, dot, normalize, sin, vec3, vec4 } from 'three/tsl'

/** Turns as quaternions for the graphics chip */
export const turnNodes = { join, turn, fromTo, aroundX, aroundY, aroundZ }

/** First b, then a */
function join(a: Node<'vec4'>, b: Node<'vec4'>) {
  return vec4(a.xyz.mul(b.w).add(b.xyz.mul(a.w)).add(cross(a.xyz, b.xyz)), a.w.mul(b.w).sub(dot(a.xyz, b.xyz)))
}

function turn(by: Node<'vec4'>, vector: Node<'vec3'>) {
  return vector.add(cross(by.xyz, cross(by.xyz, vector).add(vector.mul(by.w))).mul(2))
}

/** The shortest turn between two directions that are not opposite */
function fromTo(from: Node<'vec3'>, to: Node<'vec3'>) {
  return normalize(vec4(cross(from, to), dot(from, to).add(1)))
}

function aroundX(angle: Node<'float'>) {
  return vec4(sin(angle.mul(0.5)), 0, 0, cos(angle.mul(0.5)))
}

function aroundY(angle: Node<'float'>) {
  return vec4(0, sin(angle.mul(0.5)), 0, cos(angle.mul(0.5)))
}

function aroundZ(angle: Node<'float'>) {
  return vec4(vec3(0, 0, sin(angle.mul(0.5))), cos(angle.mul(0.5)))
}
