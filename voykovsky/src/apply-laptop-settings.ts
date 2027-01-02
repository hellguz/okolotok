import { config } from './config'

/** Fewer pixels for graphics chips that share the processor's memory, until a visitor chooses a sharpness; the lighter parts are in detail-parts.ts */
export function applyLaptopSettings() {
  config.picture.scale = 0.72
}
