import { viewModes, type ViewMode } from './view-mode-list'

export function isViewMode(name: string): name is ViewMode {
  return Object.hasOwn(viewModes, name)
}
