import { config } from '../../config'
import type { Environment, EnvironmentSettings } from '../../environment/environment'

type Name = keyof EnvironmentSettings

/** Settings of the environment as the panel sees them: only what a control changes is sent, because the weather moves date and hour by itself */
export class PanelSettings {
  private readonly environment: Environment

  constructor({ environment }: { environment: Environment }) {
    this.environment = environment
  }

  read<Key extends Name>(name: Key): EnvironmentSettings[Key] {
    return this.environment.asked[name]
  }

  change(settings: Partial<EnvironmentSettings>) {
    this.environment.change(settings)
  }

  reset() {
    this.environment.change(config.environment)
  }

  write() {
    return JSON.stringify(this.environment.asked, null, 2)
  }
}
