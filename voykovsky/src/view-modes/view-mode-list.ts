/** isLit: gets the light of the scene, without haze, glow and grade; isCounted: made from the wireframe and not from the surfaces; key: colours from one end of a scale to the other; swatch: how the mode looks, for its button */
export interface ViewModeLook { isLit?: boolean; isCounted?: boolean; background?: string; key?: string[]; swatch: string[] }

/** What the picture shows instead of the finished scene; the words are in ui/panel/texts.ts */
export const viewModes = {
  normal: { swatch: ['#8fb7dc', '#c9a98a', '#6f7f56'] },
  plain: { isLit: true, background: '#b4bfc8', swatch: ['#d2d2d2', '#9a9a9a', '#5e5e5e'] },
  textures: { background: '#c4ccd2', swatch: ['#e3c18f', '#b5553c', '#7d9a4e'] },
  light: { isLit: true, background: '#20262c', swatch: ['#fff3d6', '#c9d8ee', '#5b6c8c'] },
  shadows: { background: '#5b86ad', swatch: ['#ffffff', '#111111'] },
  occlusion: { isLit: true, background: '#ffffff', swatch: ['#ffffff', '#dddddd', '#8c8c8c'] },
  normals: { background: '#20262c', swatch: ['#e58080', '#80e580', '#8080e5'] },
  depth: { background: '#000000', key: ['#ffffff', '#808080', '#000000'], swatch: ['#ffffff', '#b0b0b0', '#707070', '#303030', '#000000'] },
  roughness: { background: '#20262c', key: ['#000000', '#808080', '#ffffff'], swatch: ['#000000', '#606060', '#c0c0c0', '#ffffff'] },
  triangles: { isCounted: true, key: ['#26418f', '#2a86b8', '#3fae6b', '#d9c43a', '#e07b28', '#c92a2a'], swatch: ['#26418f', '#3fae6b', '#d9c43a', '#c92a2a'] },
  chess: { background: '#c4ccd2', key: ['#3346b8', '#2f8fc4', '#3fae5a', '#d9c43a', '#e07b28', '#c92a2a'], swatch: ['#3fae5a', '#1a4926', '#3fae5a', '#1a4926', '#3fae5a', '#1a4926'] },
  fit: { background: '#20262c', key: ['#2c4fd0', '#2f9fb8', '#3fae5a', '#e0a52e', '#d0302a'], swatch: ['#2c4fd0', '#3fae5a', '#d0302a'] },
} satisfies Record<string, ViewModeLook>

export type ViewMode = keyof typeof viewModes

/** The number of a mode in the shader */
export function numberOf(mode: ViewMode) {
  return Object.keys(viewModes).indexOf(mode)
}
