import { MeshStandardNodeMaterial } from 'three/webgpu'
import { attribute, cameraPosition, cameraViewMatrix, float, Fn, fract, int, normalGeometry, positionGeometry, positionPrevious, positionWorld, rotate, smoothstep, texture, varying, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { fallenReach } from '../trees/fallen-loads'
import { dullSheen } from './dull-sheen'
import { findDumped } from './find-tree-snow'
import { snowLook, snowTileWidth } from './snow-look'

/** Lumps of snow under trees, each there once a bough above has dumped its load; lit like the snow they lie in */
export function createFallenLoadMaterial(environment: Environment) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.88 })
  const lump = attribute<'vec4'>('lump', 'vec4')
  const key = fract(lump.x.mul(7.13).add(lump.z.mul(3.77)))
  const angle = key.mul(40)
  material.positionNode = Fn(() => {
    const shown = findDumped({ environment, key }).mul(smoothstep(fallenReach, fallenReach * 0.7, lump.xyz.distance(cameraPosition)))
    const turned = rotate(positionGeometry.xz, angle)
    const place = vec3(turned.x, positionGeometry.y, turned.y).mul(lump.w).mul(shown).add(lump.xyz).toVar()
    positionPrevious.assign(place)
    return place
  })()
  const flat = rotate(normalGeometry.xz, angle)
  const normal = varying(vec3(flat.x, normalGeometry.y, flat.y))
  const height = varying(positionGeometry.y)
  const tile = texture(environment.cover.tile, positionWorld.xz.add(positionWorld.y.mul(0.7)).div(snowTileWidth)).depth(int(0))
  const { colour, relief } = snowLook({ environment, shade: smoothstep(-0.1, 0.4, height).mul(0.55).add(tile.r.mul(0.45)), slope: tile.gb.sub(0.5).mul(1.4), dirt: float(0) })
  material.colorNode = colour
  material.normalNode = cameraViewMatrix.transformDirection(relief.add(normal.sub(vec3(0, 1, 0))).normalize())
  dullSheen({ material, gloss: float(0.5) })
  return material
}
