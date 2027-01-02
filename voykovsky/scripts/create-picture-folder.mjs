import { mkdir, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

/** Make pictures/<next number>-<label>, so that sorting by name puts the oldest pictures first */
export async function createPictureFolder(label) {
  if (label.length > 16) throw new Error('Keep the label very short, one word is best')
  const pictures = fileURLToPath(new URL('../pictures/', import.meta.url))
  const numbers = (await readdir(pictures)).map((name) => Number(/^(\d{3})-/.exec(name)?.[1] ?? 0))
  const name = `${String(Math.max(0, ...numbers) + 1).padStart(3, '0')}-${label}`
  await mkdir(pictures + name)
  console.log(`pictures/${name}`)
  return pictures + name
}
