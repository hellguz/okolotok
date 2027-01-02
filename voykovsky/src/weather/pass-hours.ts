import { advanceDate } from '../environment/advance-date'
import type { EnvironmentSettings } from '../environment/environment'
import { beginSpell } from './begin-spell'
import { findSpells } from './find-spells'
import { mostSpells } from './most-spells'

/** The weather goes on for some hours more: its spell gets longer, hour and date move along. A spell that is as long as it can be goes on as a new one */
export function passHours({ settings, hours }: { settings: EnvironmentSettings; hours: number }): Pick<EnvironmentSettings, 'spells' | 'days' | 'hour' | 'day' | 'month'> {
  if (!(hours > 0 && hours <= mostSpells.hours)) throw new Error(`Between 0 and ${mostSpells.hours} hours can pass at once, not ${hours}`)
  const spells = findSpells(settings)
  const lasted = spells[spells.length - 1].hours + hours
  const isFull = lasted > mostSpells.hours + 1e-6
  return {
    spells: isFull ? beginSpell(settings) : settings.spells,
    days: (isFull ? hours : lasted) / 24,
    ...advanceDate({ ...settings, hours }),
  }
}
