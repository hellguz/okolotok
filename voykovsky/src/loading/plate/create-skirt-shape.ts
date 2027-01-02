import { BufferGeometry, Float32BufferAttribute } from 'three'

/** The cut side of the ground */
export function createSkirtShape({ radius, heightAt }: { radius: number; heightAt: (x: number, z: number) => number }) {
  const sides = 144
  const points: number[] = []
  const index: number[] = []
  for (let side = 0; side <= sides; side++) {
    const angle = (side / sides) * Math.PI * 2
    const [x, z] = [Math.cos(angle) * radius, Math.sin(angle) * radius]
    points.push(x, heightAt(x, z), z, x, -8, z)
    const at = side * 2
    if (side < sides) index.push(at, at + 2, at + 1, at + 2, at + 3, at + 1)
  }
  const geometry = new BufferGeometry().setIndex(index)
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3))
  geometry.computeVertexNormals()
  return geometry
}
