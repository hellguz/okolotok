import { BufferGeometry, Float32BufferAttribute } from 'three'

/** A round piece of ground, finer than the steps of the terrain; the pictures lie on it from corner to corner of the area */
export function createGroundShape({ radius, halfX, halfZ, heightAt }: { radius: number; halfX: number; halfZ: number; heightAt: (x: number, z: number) => number }) {
  const [rings, sides] = [48, 144]
  const points: number[] = []
  const uvs: number[] = []
  const index: number[] = []
  for (let ring = 0; ring <= rings; ring++) for (let side = 0; side <= sides; side++) {
    const angle = (side / sides) * Math.PI * 2
    const [x, z] = [Math.cos(angle) * (ring / rings) * radius, Math.sin(angle) * (ring / rings) * radius]
    points.push(x, heightAt(x, z), z)
    uvs.push((x + halfX) / halfX / 2, (z + halfZ) / halfZ / 2)
    if (ring === 0 || side === 0) continue
    const at = ring * (sides + 1) + side
    const below = at - sides - 1
    index.push(below - 1, below, at, below - 1, at, at - 1)
  }
  const geometry = new BufferGeometry().setIndex(index)
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.computeVertexNormals()
  return geometry
}
