import { AnalyticLightNode, DoubleSide, type LightingModel, type LightingModelReflectedLight, type Node, type NodeBuilder } from 'three/webgpu'
import { cameraPosition, cameraViewMatrix, dFdx, dFdy, float, If, int, mix, normalView, positionWorld, smoothstep, storage, vec2, vec4 } from 'three/tsl'
import { config } from '../config'
import { findShortcuts } from './find-shortcuts'
import { lampGain } from './lamp-gain'
import { eachLamp } from './lamp-list'
import { lampRank } from './lamp-rank'
import { moverLight, moverRows } from './mover-light'
import { lift, readLampShadow, spreadNoise } from './read-lamp-shadow'
import { roadLamp, type StreetLamps } from './street-lamps'

interface LightingContext { lightingModel: LightingModel; reflectedLight: LightingModelReflectedLight }

/** Metres from a lamp within which its light no longer grows, since a housing is no point and would burn its own post white */
const nearest = 2

/** Lights a pixel with the lamps its cell lists, with shadows from those that have a map, and costs one comparison in daylight */
export class StreetLampsNode extends AnalyticLightNode<StreetLamps> {
  setup(builder: NodeBuilder) {
    const { light } = this
    if (!light?.environment) throw new Error('The street lamps are missing')
    if (findShortcuts(builder).skipsLamps) return undefined
    const { buffer, grid, environment, depths, moverCount, peopleCount } = light
    // the typings leave the context open
    const { lightingModel, reflectedLight } = builder.context as LightingContext
    const { lamps } = environment.uniforms
    // leaves, twigs and grass, whose normals say how they are lit, not how they lie
    const isThin = builder.material?.side === DoubleSide
    // see LeafLightingModel, which cannot be named here because it needs this file
    const isLeaf = 'shadeFromLamp' in lightingModel
    const lifted = isLeaf ? lift.leaf : isThin ? lift.thin : lift.solid
    const hasShadows = builder.renderer.shadowMap.enabled
    const numbers = storage(buffer, 'vec4').toReadOnly()
    If(lamps.greaterThan(0), () => {
      const place = positionWorld.xz.add(vec2(grid.halfX, grid.halfZ)).div(grid.cell).toVar()
      const corner = place.floor().clamp(vec2(0), vec2(grid.columns - 1, grid.rows - 1)).toVar()
      const cell = int(corner.x.add(corner.y.mul(grid.columns))).toVar()
      const near = numbers.element(cell.add(grid.start)).toVar()
      const least = blendCorners({ corners: vec4(numbers.element(cell.add(grid.least))), share: place.sub(corner).clamp() }).toVar()
      const plane = hasShadows && !isThin && !isLeaf ? findPlane().toVar() : undefined
      const noise = hasShadows ? spreadNoise() : undefined
      eachLamp({ numbers: near, run: (lamp) => {
        const spot = vec4(numbers.element(lamp.mul(2))).toVar()
        const colour = vec4(numbers.element(lamp.mul(2).add(1))).toVar()
        const ray = spot.xyz.sub(positionWorld).toVar()
        const rank = lampRank({ power: colour.g, height: colour.w, radius: spot.w, squared: ray.xz.dot(ray.xz) })
        // a lamp fades out where it is among the weakest, before the cell in which it finds no room
        const stay = rank.sub(least).div(least.mul(config.lamps.fadesOver).max(1e-9)).toVar()
        If(stay.greaterThan(0), () => {
          const distance = ray.length().toVar()
          const direction = ray.div(distance).toVar()
          const lightDirection = cameraViewMatrix.transformDirection(direction).toVar()
          const gain = lampGain({ down: direction.y, distance, radius: spot.w }).mul(smoothstep(0, 1, stay)).toVar()
          // the sides of solid things that are turned away get no light; leaves and grass let it through
          const isReached = isThin || isLeaf ? gain.greaterThan(0) : gain.greaterThan(0).and(normalView.dot(lightDirection).greaterThan(0))
          If(isReached, () => {
            const lightColor = colour.rgb.mul(lamps).mul(gain).mul(roadLamp).div(distance.mul(distance).max(nearest * nearest)).toVar()
            if (noise) {
              const map = vec4(numbers.element(lamp.add(grid.shadows))).toVar()
              If(map.x.greaterThanEqual(0), () => {
                lightColor.mulAssign(readLampShadow({ depths, map, spot, plane, lifted, noise }))
              })
            }
            lightingModel.direct({ lightDirection, lightColor, lightNode: this, reflectedLight }, builder)
          })
        })
      } })
      // most pictures have none, and then this is one comparison with a number that all pixels share
      If(moverCount.greaterThan(0), () => {
        moverLight({ numbers, start: grid.movers, count: moverCount, people: { start: grid.movers + config.movers.lights * moverRows, count: peopleCount }, isThin: isThin || isLeaf, shine: ({ lightDirection, lightColor }) => lightingModel.direct({ lightDirection, lightColor, lightNode: this, reflectedLight }, builder) })
      })
    })
    return undefined
  }
}

/** Between the four corners of a cell */
function blendCorners({ corners, share }: { corners: Node<'vec4'>; share: Node<'vec2'> }) {
  const [first, second] = [mix(corners.x, corners.y, share.x), mix(corners.z, corners.w, share.x)]
  return mix(first, second, share.y)
}

/** Direction of the triangle itself, turned to the viewer; measured in the picture, because twigs have no room for one more number per corner */
function findPlane() {
  const across = dFdx(positionWorld).cross(dFdy(positionWorld)).normalize().toVar()
  return across.mul(across.dot(positionWorld.sub(cameraPosition)).greaterThan(0).select(float(-1), float(1)))
}
