import { loadingScreen } from './loading/loading-screen'
import { siteFiles } from './storage/site-files'

/** What the area cannot begin without */
const firstFiles = ['area.json', 'surfaces.png', 'surface-kinds.png', 'parked-cars.json', 'signs.json', 'glyphs.json', 'drains.json', 'soil.png'].map((name) => `data/${name}`)

// the loading screen needs little code, so it is there while the code of the area is still on its way
loadingScreen.start()
// without WebGPU the area never opens
if ('gpu' in navigator) siteFiles.askAhead(firstFiles)
import('./main').catch((error: unknown) => {
  loadingScreen.fail()
  throw error
})
