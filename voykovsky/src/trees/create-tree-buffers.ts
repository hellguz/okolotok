export interface TreeBuffers { positions: number[]; normals: number[]; uvs: number[]; colours: number[]; indices: number[] }

export function createTreeBuffers(): TreeBuffers {
  return { positions: [], normals: [], uvs: [], colours: [], indices: [] }
}
