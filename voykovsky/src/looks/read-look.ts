import { config } from '../config'
import { looks, realistic } from './looks'

/** The look asked for in the address (?look=halftone), otherwise the one of the settings */
export function readLook() {
  const name = new URLSearchParams(location.search).get('look') ?? config.look.name
  if (name !== realistic && !(name in looks)) throw new Error(`There is no look ${name}, only ${[realistic, ...Object.keys(looks)].join(', ')}`)
  return name
}
