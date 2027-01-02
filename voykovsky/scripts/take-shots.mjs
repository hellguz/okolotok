/** Render the fixed viewpoints of the built app into pictures/<number>-<label>; run: node scripts/take-shots.mjs <label> [views] [build folder] */
import { join } from 'node:path'
import { App } from './app.mjs'
import { createPictureFolder } from './create-picture-folder.mjs'

const [label, views = '1,2,3,4,5,6', build] = process.argv.slice(2)
if (!label) throw new Error('Pass a label for this set of pictures')

const app = new App({ build })
try {
  await app.open()
  const folder = await createPictureFolder(label)
  for (const view of views.split(',')) {
    console.log(view, await app.showView(view))
    await app.page.screenshot({ path: join(folder, `view-${view}.jpg`), quality: 88, type: 'jpeg' })
  }
} finally {
  if (app.problems.size) console.log([...app.problems].slice(0, 8).join('\n---\n'))
  await app.close()
}
