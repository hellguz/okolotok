import type { MeshPhysicalNodeMaterial, Node } from 'three/webgpu'
import { cameraViewMatrix, float, Fn, If, int, mix, normalGeometry, normalView, positionGeometry, smoothstep, texture, vec2, vec4 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { facingUp } from '../materials/facing-up'
import { snowLook, snowTileWidth } from '../materials/snow-look'

interface Surface { colour: Node<'vec3'>; rough: Node<'float'>; metal: Node<'float'>; coat: Node<'float'> }

/** How far a part has to face up before snow stays on it */
const hold = { from: 0.5, to: 0.74 }
/** Most of a front or rear that clings snow, and up to which height it is thrown */
const clinging = { most: 0.75, low: 0.4, high: 1.9 }
const slant = 0.7

/** Snow of the app on roof, ledges and ends of a tram. Its pattern is fixed to the tram, so that it does not swim when the tram moves; open is 0 where a part is sheltered */
export function addTramSnow({ material, environment, surface, open }: { material: MeshPhysicalNodeMaterial; environment: Environment; surface: Surface; open: Node<'float'> }) {
  const cover = createCover({ environment, open }).toVar()
  const settled = cover.x
  const look = snowLook({ environment, shade: cover.y, slope: cover.zw, dirt: float(0) })
  material.colorNode = mix(surface.colour, look.colour, settled)
  material.roughnessNode = mix(surface.rough, float(0.85), settled)
  material.metalnessNode = surface.metal.mul(settled.oneMinus())
  material.clearcoatNode = surface.coat.mul(settled.oneMinus())
  material.normalNode = mix(normalView, cameraViewMatrix.transformDirection(look.relief.normalize()), settled.mul(smoothstep(0.2, 0.6, facingUp()))).normalize()
}

/** Share of snow, its shade, its slope */
function createCover({ environment, open }: { environment: Environment; open: Node<'float'> }) {
  const { snowCover, carSnow } = environment.uniforms
  return Fn(() => {
    const result = vec4(0).toVar()
    If(snowCover.mul(open).greaterThan(0), () => {
      const p = positionGeometry
      const tile = texture(environment.cover.tile, p.xz.add(vec2(p.y.mul(slant))).div(snowTileWidth)).depth(int(0)).toVar()
      const deep = smoothstep(0, 0.35, snowCover.mul(1.2).sub(tile.r.mul(0.75)))
      const top = smoothstep(hold.from, hold.to, facingUp().add(tile.a.sub(0.5).mul(0.22)))
      // wind of the ride presses some against the ends
      const grain = texture(environment.cover.tile, vec2(p.z, p.y.mul(1.3)).div(1.6)).depth(int(0)).toVar()
      const reach = smoothstep(clinging.high, clinging.low, p.y.add(grain.a.sub(0.5).mul(0.8)))
      const ends = smoothstep(0.55, 0.9, normalGeometry.x.abs()).mul(smoothstep(0.42, 0.88, grain.r.mul(0.5).add(grain.a.mul(0.5)).add(reach.mul(0.2)))).mul(reach).mul(carSnow.w.clamp()).mul(clinging.most)
      const shade = tile.r.mul(0.65).add(tile.a.mul(0.35)).clamp()
      result.assign(vec4(top.max(ends).mul(deep).mul(open), shade, tile.gb.sub(0.5).mul(0.7)))
    })
    return result
  })()
}
