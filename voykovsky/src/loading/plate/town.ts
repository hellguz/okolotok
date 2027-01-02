import { AdditiveBlending, BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, FrontSide, Group, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Mesh, MeshDepthMaterial, MeshStandardMaterial, Points, Quaternion, ShaderMaterial, SphereGeometry, Vector3, type Texture, type WebGLProgramParametersWithUniforms } from 'three'
import { createRandom } from '../../geometry/create-random'
import type { TownData } from '../town-data'
import { birthAt } from './birth-at'
import { createCrown } from './create-crown'
import { createGroundShape } from './create-ground-shape'
import { createHouseShape } from './create-house-shape'
import { createSkirtShape } from './create-skirt-shape'
import { joinShapes } from './join-shapes'

/** How far each part has grown, 0 to 1 */
export interface TownState { houses: number; ground: number; lamps: number; cars: number; trees: number; lawn: number; colour: number; glow: number }

interface Place { matrix: Matrix4; colour: Color; born: number }
type Grower = 'lamps' | 'cars' | 'trees'

const crownColours: Record<string, string> = { birch: '#7f9c4b', linden: '#5f8040', maple: '#6d9040', ash: '#74914c', poplar: '#6c8a55', shrub: '#7a9850', spruce: '#3f6146', 'old-spruce': '#3a5a42', larch: '#7f9a55', pine: '#54714a', 'forest-pine': '#4a6643', 'red-maple': '#6b2f33', chestnut: '#587a3a' }
const cones = new Set(['spruce', 'old-spruce', 'larch'])
const carColours = ['#dcdddb', '#17181a', '#a9adb0', '#6d7175', '#33363a', '#27437d', '#a01d20', '#8d8168', '#3b78b0', '#2d5a44', '#5d0f14', '#e0aa22']
const up = new Vector3(0, 1, 0)

/** Grown share of a thing by its turn, a little too far at first */
const growCode = `uniform float uGrow;
float spring(float t) { float s = clamp(t, 0.0, 1.0) - 1.0; return 1.0 + 2.3 * s * s * s + 1.3 * s * s; }
float grow(float born) { return spring((uGrow * 1.22 - born) / 0.22); }`

/** The district as one group in metres; every part grows with a number of its own */
export class Town extends Group {
  private data: TownData
  private state = { houses: { value: 0 }, ground: { value: 0 }, lamps: { value: 0 }, cars: { value: 0 }, trees: { value: 0 }, lawn: { value: 0 }, colour: { value: 0 }, glow: { value: 0 } }
  private glowSize = { value: 1 }
  private glows: Points
  private growing: { grow: Grower | 'houses'; mesh: Mesh }[] = []

  constructor({ data, ground, white }: { data: TownData; ground: Texture; white: Texture }) {
    super()
    this.data = data
    this.add(this.createGround({ ground, white }), this.createSkirt(), this.createHouses())
    const leafy = data.trees.filter(([kind]) => !cones.has(kind))
    this.addMany({ geometry: createCrown(), grow: 'trees', places: leafy.map((tree) => this.placeCrown(tree)), isCrown: true })
    this.addMany({ geometry: createSpire(), grow: 'trees', places: data.trees.filter(([kind]) => cones.has(kind)).map((tree) => this.placeCrown(tree)), isCrown: true })
    this.addMany({ geometry: new CylinderGeometry(0.6, 1, 1, 5, 1, true).translate(0, 0.5, 0), grow: 'trees', places: leafy.filter(([kind]) => kind !== 'shrub').map((tree) => this.placeTrunk(tree)) })
    this.addMany({ geometry: createCar(), grow: 'cars', places: data.cars.map((car) => this.placeCar(car)) })
    this.addMany({ geometry: createPole(), grow: 'lamps', places: data.lamps.map((lamp) => this.placeLamp(lamp)) })
    this.glows = this.createGlows()
    this.add(this.glows)
  }

  /** What has not begun to grow is not drawn, so its shaders are only made when they are needed */
  set(state: TownState) {
    this.state.houses.value = state.houses
    this.state.ground.value = state.ground
    this.state.lamps.value = state.lamps
    this.state.cars.value = state.cars
    this.state.trees.value = state.trees
    this.state.lawn.value = state.lawn
    this.state.colour.value = state.colour
    this.state.glow.value = state.glow
    for (const { grow, mesh } of this.growing) mesh.visible = state[grow] > 0
    this.glows.visible = state.glow > 0.01
  }

  /** Pixels that a metre has at a distance of one metre, for the size of the glows */
  setGlowSize(size: number) {
    this.glowSize.value = size
  }

  /** Metres above the lowest point */
  private heightAt(x: number, z: number) {
    const { halfX, halfZ, terrain: { step, columns, rows, heights } } = this.data
    const [u, v] = [MathUtils.clamp((x + halfX) / step, 0, columns - 1.001), MathUtils.clamp((z + halfZ) / step, 0, rows - 1.001)]
    const [i, k] = [Math.floor(u), Math.floor(v)]
    const at = k * columns + i
    const [near, far] = [MathUtils.lerp(heights[at], heights[at + 1], u - i), MathUtils.lerp(heights[at + columns], heights[at + columns + 1], u - i)]
    return MathUtils.lerp(near, far, v - k) / 10
  }

  private createGround({ ground, white }: { ground: Texture; white: Texture }) {
    const { radius, halfX, halfZ } = this.data
    const material = new MeshStandardMaterial({ roughness: 0.95 })
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uGround: this.state.ground, uColour: this.state.lawn, uWhite: { value: white }, uReal: { value: ground }, uRadius: { value: radius } })
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt; varying vec2 vMap;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position.xz; vMap = uv;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec2 vAt; varying vec2 vMap;
          uniform sampler2D uWhite, uReal; uniform float uGround, uColour, uRadius;
          float wave(vec2 p) { return sin(p.x * 0.031 + sin(p.y * 0.023) * 2.0) * 0.5 + sin(p.y * 0.041 + p.x * 0.017) * 0.5; }`)
        .replace('#include <color_fragment>', `
          float shown = smoothstep(0.0, 0.06, uGround * 1.25 - length(vAt) / uRadius - 0.07 - wave(vAt) * 0.05);
          // stone rather than white, which would glare on the black page
          vec3 stone = vec3(0.47, 0.455, 0.43);
          diffuseColor.rgb = mix(stone, mix(texture2D(uWhite, vMap).rgb * stone * 1.2, texture2D(uReal, vMap).rgb, uColour), shown);`)
    }
    const mesh = new Mesh(createGroundShape({ radius, halfX, halfZ, heightAt: (x, z) => this.heightAt(x, z) }), material)
    mesh.receiveShadow = true
    return mesh
  }

  private createSkirt() {
    return new Mesh(createSkirtShape({ radius: this.data.radius, heightAt: (x, z) => this.heightAt(x, z) }), new MeshStandardMaterial({ color: '#d3cfc7', roughness: 0.9 }))
  }

  private createHouses() {
    const { houses, radius } = this.data
    const material = new MeshStandardMaterial({ roughness: 0.8, side: DoubleSide })
    const depth = new MeshDepthMaterial({ side: DoubleSide })
    for (const one of [material, depth]) one.onBeforeCompile = (shader) => this.addHouseCode(shader)
    const mesh = new Mesh(createHouseShape({ houses, radius }), material)
    Object.assign(mesh, { customDepthMaterial: depth, castShadow: true, receiveShadow: true, frustumCulled: false })
    this.growing.push({ grow: 'houses', mesh })
    return mesh
  }

  private addHouseCode(shader: WebGLProgramParametersWithUniforms) {
    Object.assign(shader.uniforms, { uGrow: this.state.houses, uColour: this.state.colour, uGlow: this.state.glow })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${growCode}\nattribute vec4 aWall; attribute vec4 aBorn; attribute vec3 aTint; varying vec4 vWall; varying vec3 vTint;`)
      .replace('#include <begin_vertex>', `vec3 transformed = position;
        float grown = grow(aBorn.x);
        transformed.y = grown < 0.001 ? aBorn.y - 3.0 : aBorn.y + (position.y - aBorn.y) * grown;
        vWall = aWall; vTint = aTint;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vWall; varying vec3 vTint; uniform float uColour, uGlow;
        float dice(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float inside(vec2 p, vec2 low, vec2 high) {
          vec2 w = fwidth(vWall.xy) * 0.8 + 0.001;
          vec2 s = smoothstep(low - w, low + w, p) * (1.0 - smoothstep(high - w, high + w, p));
          return s.x * s.y;
        }`)
      .replace('#include <color_fragment>', `
        float isWall = step(0.5, vWall.z);
        float window = isWall * step(0.0, vWall.y) * inside(fract(vWall.xy), vec2(0.28, 0.27), vec2(0.72, 0.8));
        diffuseColor.rgb = mix(vec3(0.8, 0.785, 0.755), vTint, uColour);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.64, 0.635, 0.625), vec3(0.1, 0.13, 0.16), uColour), window);
        diffuseColor.rgb *= isWall > 0.5 ? mix(0.72, 1.0, smoothstep(-0.3, 2.2, vWall.y)) : 1.0;`)
      .replace('#include <emissivemap_fragment>', `
        float lit = window * step(0.72, dice(floor(vWall.xy) + vWall.w * 7.0));
        totalEmissiveRadiance += vec3(1.0, 0.56, 0.2) * lit * uGlow * 1.5;`)
  }

  private addMany({ geometry, places, grow, isCrown = false }: { geometry: BufferGeometry; places: Place[]; grow: Grower; isCrown?: boolean }) {
    if (places.length === 0) return
    geometry.setAttribute('aBorn', new InstancedBufferAttribute(new Float32Array(places.map(({ born }) => born)), 1))
    const material = new MeshStandardMaterial({ roughness: 0.85, side: isCrown ? FrontSide : DoubleSide })
    const depth = new MeshDepthMaterial()
    for (const one of [material, depth]) {
      one.onBeforeCompile = (shader) => this.addManyCode({ shader, grow, isCrown })
      one.customProgramCacheKey = () => `many ${isCrown}`
    }
    const mesh = new InstancedMesh(geometry, material, places.length)
    for (const [i, { matrix, colour }] of places.entries()) {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, colour)
    }
    Object.assign(mesh, { customDepthMaterial: depth, castShadow: true, receiveShadow: true, frustumCulled: false })
    this.growing.push({ grow, mesh })
    this.add(mesh)
  }

  private addManyCode({ shader, grow, isCrown }: { shader: WebGLProgramParametersWithUniforms; grow: Grower; isCrown: boolean }) {
    Object.assign(shader.uniforms, { uGrow: this.state[grow], uColour: this.state.colour })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${growCode}\nattribute float aBorn; varying float vTall; varying vec3 vFrom;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = position * grow(aBorn); vTall = position.y; vFrom = position * 3.0 + instanceMatrix[3].xzx;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTall; varying vec3 vFrom; uniform float uColour;')
      .replace('#include <color_fragment>', `
        diffuseColor.rgb = mix(vec3(${isCrown ? '0.7, 0.685, 0.655' : '0.75, 0.735, 0.705'}), vColor.rgb, uColour);
        ${isCrown ? 'diffuseColor.rgb *= mix(0.62, 1.06, smoothstep(-0.9, 0.8, vTall)) * (0.94 + 0.09 * sin(vFrom.x * 2.3 + sin(vFrom.z * 3.1)) * sin(vFrom.y * 2.7));' : ''}`)
  }

  private placeCrown([kind, x, z, height, crown]: TownData['trees'][number]): Place {
    const [px, pz, tall, reach] = [x / 10, z / 10, height / 10, Math.max(crown / 10, 0.8)]
    const foot = kind === 'shrub' ? 0 : tall * (cones.has(kind) ? 0.06 : 0.24)
    const half = (tall - foot) / 2
    const random = createRandom(Math.abs(x * 7 + z * 13) + 1)
    const turn = new Quaternion().setFromAxisAngle(up, random() * Math.PI * 2)
    const colour = new Color(crownColours[kind] ?? '#6f8f48').offsetHSL((random() - 0.5) * 0.03, 0, (random() - 0.5) * 0.07)
    return { matrix: new Matrix4().compose(new Vector3(px, this.heightAt(px, pz) + foot + half, pz), turn, new Vector3(reach, half, reach)), colour, born: this.findBirth({ x: px, z: pz, chance: random() }) }
  }

  private placeTrunk([kind, x, z, height]: TownData['trees'][number]): Place {
    const [px, pz, tall] = [x / 10, z / 10, height / 10]
    const thick = 0.1 + tall * 0.011
    const matrix = new Matrix4().makeScale(thick, tall * 0.45, thick).setPosition(px, this.heightAt(px, pz), pz)
    return { matrix, colour: new Color(kind === 'birch' ? '#d6d3ca' : '#57504a'), born: this.findBirth({ x: px, z: pz, chance: 0 }) }
  }

  private placeCar([x, z, angle, paint]: TownData['cars'][number]): Place {
    const [px, pz] = [x / 10, z / 10]
    const matrix = new Matrix4().makeRotationY(angle).setPosition(px, this.heightAt(px, pz) + 0.05, pz)
    return { matrix, colour: new Color(carColours[paint] ?? carColours[0]), born: this.findBirth({ x: px, z: pz, chance: (Math.abs(x * 7 + z) % 10) / 10 }) }
  }

  private placeLamp([x, z]: TownData['lamps'][number]): Place {
    const [px, pz] = [x / 10, z / 10]
    return { matrix: new Matrix4().makeTranslation(px, this.heightAt(px, pz), pz), colour: new Color('#83807b'), born: this.findBirth({ x: px, z: pz, chance: 0.3 }) }
  }

  private findBirth(place: { x: number; z: number; chance: number }) {
    return birthAt({ ...place, radius: this.data.radius })
  }

  private createGlows() {
    const places = this.data.lamps.flatMap(([x, z]) => [x / 10, this.heightAt(x / 10, z / 10) + 7.6, z / 10])
    const material = new ShaderMaterial({
      uniforms: { uGlow: this.state.glow, uSize: this.glowSize },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: 'uniform float uSize; void main() { vec4 at = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * at; gl_PointSize = 15.0 * uSize / -at.z; }',
      fragmentShader: 'uniform float uGlow; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(1.0 - d, 0.0), 2.6); gl_FragColor = vec4(vec3(1.0, 0.72, 0.36) * a * uGlow * 1.3, a); }',
    })
    const points = new Points(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(places, 3)), material)
    points.frustumCulled = false
    return points
  }
}

/** Two cones on top of each other */
function createSpire() {
  return joinShapes([new ConeGeometry(1, 1.3, 9, 1, true).translate(0, -0.35, 0), new ConeGeometry(0.66, 1.3, 9, 1, true).translate(0, 0.35, 0)])
}

function createPole() {
  return joinShapes([new CylinderGeometry(0.09, 0.14, 7.4, 5, 1, true).translate(0, 3.7, 0), new SphereGeometry(0.42, 7, 5).translate(0, 7.5, 0)])
}

/** A body and a cabin, seen from far away; the long side lies along x */
function createCar() {
  return joinShapes([new BoxGeometry(4.4, 0.7, 1.8).translate(0, 0.6, 0), new BoxGeometry(2.4, 0.55, 1.55).translate(-0.2, 1.2, 0)])
}
