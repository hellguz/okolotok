import { Color, Vector3 } from 'three/webgpu'
import { advertDesigns, advertSheet, type AdvertShape } from '../../materials/advert-designs'
import { placeAdvert } from '../../materials/place-advert'
import { streetSignPlaces, type StreetSign } from '../../materials/street-sign-places'
import type { StreetMaterial, StreetParts } from './street-parts'

export type Point3 = [number, number, number]

/** Width of the sign texture in pixels */
const signSize = 1024
const plain = new Color('#ffffff')

/** Corners are given as metres to the right, up and out of the front */
interface Box { material: StreetMaterial; min: Point3; max: Point3; colour: Color }

/** Place of one object: draws in metres to its right, up from its foot and out of its front */
export class Spot {
  readonly origin: Vector3
  readonly right: Vector3
  readonly out: Vector3
  /** The sign data bring the pictures of this object */
  hasOwnPosters = false
  private parts: StreetParts

  constructor({ parts, origin, angle }: { parts: StreetParts; origin: Vector3; angle: number }) {
    this.parts = parts
    this.origin = origin
    this.right = new Vector3(Math.cos(angle), 0, -Math.sin(angle))
    this.out = new Vector3(Math.sin(angle), 0, Math.cos(angle))
  }

  point([u, y, w]: Point3) {
    return this.origin.clone().addScaledVector(this.right, u).addScaledVector(this.out, w).add(new Vector3(0, y, 0))
  }

  box({ material, min, max, colour }: Box) {
    this.builder(material).box({ origin: this.origin, right: this.right, out: this.out, min, max, colour })
  }

  /** Round bar through the given points, closed at the top when a radius of 0 ends it */
  tube({ material, path, radii, sides = 8, colour }: { material: StreetMaterial; path: Point3[]; radii: number[]; sides?: number; colour: Color }) {
    this.builder(material).tube({ path: path.map((point) => this.point(point)), radii, sides, colour })
  }

  /** Upright turned shape as pairs of height and radius */
  turned({ material, at: [u, w], profile, sides = 12, colour }: { material: StreetMaterial; at: [number, number]; profile: [number, number][]; sides?: number; colour: Color }) {
    // a ring of the same height would have no direction, so it is lifted a little
    const path = profile.map(([y], i): Point3 => [u, y + i * 0.0005, w])
    this.tube({ material, path, radii: profile.map(([, radius]) => radius), sides, colour })
  }

  /** Turned shape with smooth shading, for balls that are seen from near */
  round({ material, profile, sides, colour }: { material: StreetMaterial; profile: [number, number][]; sides: number; colour: Color }) {
    const points = profile.map(([y, radius]) => Array.from({ length: sides }, (_, k) => this.point([Math.sin((k / sides) * Math.PI * 2) * radius, y, Math.cos((k / sides) * Math.PI * 2) * radius])))
    this.builder(material).grid({ points, colour, isClosed: true })
  }

  /** Smooth skin through rows of points; rows go up and points counter-clockwise when seen from where the skin faces */
  skin({ material, points, colour }: { material: StreetMaterial; points: Point3[][]; colour: Color }) {
    this.builder(material).grid({ points: points.map((row) => row.map((point) => this.point(point))), colour })
  }

  /** Counter-clockwise quad; uv holds u0, v0, u1, v1 */
  quad({ material, corners: [a, b, c, d], uv, colour }: { material: StreetMaterial; corners: [Point3, Point3, Point3, Point3]; uv?: number[]; colour: Color }) {
    const [p, q, r, s] = [this.point(a), this.point(b), this.point(c), this.point(d)]
    this.builder(material).quad(p, q, r, s, uv ?? [0, 0, p.distanceTo(q), p.distanceTo(s)], colour)
  }

  /** Flat face with any number of corners, counter-clockwise; uv holds the place of each corner. Snow makes no cushion of its own on it */
  facet({ material, corners, uv, colour }: { material: StreetMaterial; corners: Point3[]; uv: [number, number][]; colour: Color }) {
    const points = corners.map((corner) => this.point(corner))
    for (let i = 2; i < points.length; i++) this.builder(material).triangle(points[0], points[i - 1], points[i], colour, [...uv[0], ...uv[i - 1], ...uv[i]])
  }

  /** Flat shape across the front, given as points to the right and up, pulled from one depth to another */
  slab({ material, outline, from, to, colour }: { material: StreetMaterial; outline: [number, number][]; from: number; to: number; colour: Color }) {
    outline.forEach(([u, y], i) => {
      const [v, h] = outline[(i + 1) % outline.length]
      this.quad({ material, corners: [[u, y, to], [u, y, from], [v, h, from], [v, h, to]], colour })
    })
    const [first, ...rest] = outline
    rest.slice(1).forEach((c, i) => {
      const b = rest[i]
      this.quad({ material, corners: [[...first, to], [...b, to], [...c, to], [...c, to]], colour })
      this.quad({ material, corners: [[...first, from], [...c, from], [...b, from], [...b, from]], colour })
    })
  }

  /** Upright picture from the shared sign texture, facing out of the front or back */
  sign({ name, from: [u0, y0], to: [u1, y1], depth, isBack = false }: { name: StreetSign; from: [number, number]; to: [number, number]; depth: number; isBack?: boolean }) {
    const [a, b] = isBack ? [u1, u0] : [u0, u1]
    this.quad({ material: 'sign', corners: [[a, y0, depth], [b, y0, depth], [b, y1, depth], [a, y1, depth]], uv: uvOf(name), colour: plain })
  }

  /** Upright poster; a design past the last one starts again at the first */
  advert({ shape, design, from: [u0, y0], to: [u1, y1], depth, isBack = false }: { shape: AdvertShape; design: number; from: [number, number]; to: [number, number]; depth: number; isBack?: boolean }) {
    if (this.hasOwnPosters) return
    const [a, b] = isBack ? [u1, u0] : [u0, u1]
    this.quad({ material: 'advert', corners: [[a, y0, depth], [b, y0, depth], [b, y1, depth], [a, y1, depth]], uv: uvOfAdvert({ shape, design }), colour: plain })
  }

  /** Tall poster bent around an upright column */
  wrappedAdvert({ design, radius, y: [y0, y1], from, angle, pieces }: { design: number; radius: number; y: [number, number]; from: number; angle: number; pieces: number }) {
    if (this.hasOwnPosters) return
    const [left, low, right, high] = uvOfAdvert({ shape: 'tall', design })
    for (let i = 0; i < pieces; i++) {
      const [a, b] = [i, i + 1].map((k) => from + (angle * k) / pieces)
      const [u0, u1] = [i, i + 1].map((k) => left + ((right - left) * k) / pieces)
      const [p, q] = [a, b].map((turn): [number, number] => [Math.sin(turn) * radius, Math.cos(turn) * radius])
      this.quad({ material: 'advert', corners: [[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], uv: [u0, low, u1, high], colour: plain })
    }
  }

  /** The same poster on both outer sides of a case that stands along the depth */
  poster({ design, u: [left, right], y: [y0, y1], w: [w0, w1] }: { design: number; u: [number, number]; y: [number, number]; w: [number, number] }) {
    if (this.hasOwnPosters) return
    const uv = uvOfAdvert({ shape: 'tall', design })
    this.quad({ material: 'advert', corners: [[right, y0, w1], [right, y0, w0], [right, y1, w0], [right, y1, w1]], uv, colour: plain })
    this.quad({ material: 'advert', corners: [[left, y0, w0], [left, y0, w1], [left, y1, w1], [left, y1, w0]], uv, colour: plain })
  }

  private builder(material: StreetMaterial) {
    return this.parts.at({ material, x: this.origin.x, z: this.origin.z })
  }
}

function uvOfAdvert({ shape, design }: { shape: AdvertShape; design: number }) {
  const [left, top, width, height] = placeAdvert({ shape, index: design % advertDesigns[shape].length })
  return [left / advertSheet.width, 1 - (top + height) / advertSheet.height, (left + width) / advertSheet.width, 1 - top / advertSheet.height]
}

/** u0, v0, u1, v1 of a picture in the sign texture */
function uvOf(name: StreetSign) {
  const [left, top, width, height] = streetSignPlaces[name]
  return [left / signSize, 1 - (top + height) / signSize, (left + width) / signSize, 1 - top / signSize]
}
