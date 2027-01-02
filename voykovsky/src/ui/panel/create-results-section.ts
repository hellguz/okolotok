import type { WeatherResults } from '../../weather/read-results'
import { createPart } from './create-part'
import type { PanelModel, PanelSection } from './panel-section'
import { texts } from './texts'

const words = texts.results

/** What the weather has made of the ground, only to read */
export function createResultsSection({ weather }: PanelModel): PanelSection {
  const list = createPart({ tag: 'div', name: 'results' })
  let shown = ''
  return {
    page: 'advanced',
    title: words.title,
    isOpen: true,
    content: [list],
    refresh: () => {
      const parts = listResults(weather.readResults())
      const text = parts.join('|')
      if (text === shown) return
      shown = text
      list.replaceChildren(...parts.map((part) => createPart({ tag: 'span', text: part })))
    },
  }
}

function listResults({ snowCm, crust, slush, ice, iceCm, frost, wetness, puddles, floodCm, mud, leaves }: WeatherResults) {
  const parts = [
    snowCm > 0.2 && `${words.snow} ${words.centimetres(writeSize(snowCm))}`,
    snowCm > 0.2 && crust > 0.3 && words.crust,
    slush > 0.1 && `${words.slush} ${writeShare(slush)}`,
    ice > 0.05 && `${words.ice} ${iceCm > 0.2 ? words.centimetres(writeSize(iceCm)) : writeShare(ice)}`,
    frost > 0.15 && `${words.frost} ${writeShare(frost)}`,
    floodCm > 0.2 && `${words.flood} ${words.centimetres(writeSize(floodCm))}`,
    floodCm <= 0.2 && puddles > 0.05 && `${words.puddles} ${writeShare(puddles)}`,
    puddles <= 0.05 && wetness > 0.2 && ice < 0.5 && words.wet,
    mud > 0.1 && `${words.mud} ${writeShare(mud)}`,
    snowCm <= 2 && leaves > 0.05 && `${words.leaves} ${writeShare(leaves)}`,
  ].filter((part) => part !== false)
  return parts.length > 0 ? parts : [words.bare]
}

function writeSize(centimetres: number) {
  return centimetres < 9.5 ? centimetres.toFixed(1) : String(Math.round(centimetres))
}

/** In steps of 5, so that the words stay calm while the weather changes */
function writeShare(value: number) {
  return `${Math.round(value * 20) * 5} %`
}
