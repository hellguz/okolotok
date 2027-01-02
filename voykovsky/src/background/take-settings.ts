import { config } from '../config'

export type Settings = typeof config

/** A worker has a config of its own, which knows nothing of what the page has changed for a phone or for a choice of the visitor: takes over the values of the page, for tasks that read them */
export function takeSettings(settings: Settings) {
  for (const [name, values] of Object.entries(settings)) {
    if (typeof values === 'object' && values !== null) Object.assign(Reflect.get(config, name), values)
    else Reflect.set(config, name, values)
  }
}
