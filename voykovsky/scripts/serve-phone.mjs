// Opens a build to devices on the same Wi-Fi: node scripts/serve-phone.mjs <this computer's Wi-Fi address> [folder of the build, dist by default]
import { spawnSync } from 'node:child_process'
import { appendFileSync, createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:https'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createGzip } from 'node:zlib'
import { Readable } from 'node:stream'

const [address, build = 'dist', chosenPort] = process.argv.slice(2)
if (!address) throw new Error('Give the Wi-Fi address of this computer')
const project = fileURLToPath(new URL('..', import.meta.url))
const root = join(project, build)
/** Several measurements on one computer each bring their own */
const port = Number(chosenPort ?? 5443)
/** Stops by itself after this long without a visitor */
const idleMs = 3 * 3600 * 1000
/** Tables of the speed test (src/measure) are also kept here, one file per run */
const tables = join(project, '.work/phone-reports')
/** Tells the page that this server takes reports, whatever address or port the phone reaches it by (src/takes-reports.ts) */
const marker = '<meta name="takes-reports" content="yes" />'
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' }

// phones only offer WebGPU over https, so the server signs its own certificate
const folder = join(project, '.work/certificate')
const [key, cert] = ['key.pem', 'cert.pem'].map((name) => join(folder, name))
mkdirSync(folder, { recursive: true })
const signed = spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '30', '-subj', '/CN=phone-preview', '-addext', `subjectAltName=IP:${address}`, '-addext', 'extendedKeyUsage=serverAuth', '-keyout', key, '-out', cert], { env: { ...process.env, MSYS_NO_PATHCONV: '1' } })
if (signed.status !== 0) throw new Error(`No certificate: ${signed.stderr}`)

let idle = setTimeout(stop, idleMs)
createServer({ key: readFileSync(key), cert: readFileSync(cert) }, answer).listen(port, address, () => process.stdout.write(`https://${address}:${port}/\n`))

function answer(request, response) {
  clearTimeout(idle)
  idle = setTimeout(stop, idleMs)
  if (request.method === 'POST') return report(request, response)
  const path = normalize(decodeURIComponent(new URL(request.url, 'https://x').pathname))
  const file = join(root, path === sep ? 'index.html' : path)
  if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) return response.writeHead(404).end()
  if (file.endsWith('index.html')) process.stdout.write(`opened by ${request.headers['user-agent']}\n`)
  const { size, mtimeMs } = statSync(file)
  // the device keeps every file but asks each time whether it is still the newest one
  const headers = { ETag: `"${size}-${mtimeMs}"`, 'Cache-Control': 'no-cache', Vary: 'Accept-Encoding' }
  if (request.headers['if-none-match'] === headers.ETag) return response.writeHead(304, headers).end()
  const isPacked = ['.html', '.js', '.json'].includes(extname(file)) && /\bgzip\b/.test(request.headers['accept-encoding'] ?? '')
  response.writeHead(200, { ...headers, 'Content-Type': types[extname(file)] ?? 'application/octet-stream', ...(isPacked && { 'Content-Encoding': 'gzip' }) })
  const content = file.endsWith('index.html') ? Readable.from([readFileSync(file, 'utf8').replace('<head>', `<head>\n    ${marker}`)]) : createReadStream(file)
  if (isPacked) content.pipe(createGzip()).pipe(response)
  else content.pipe(response)
}

/** Problems and frame rate that the phone sends */
function report(request, response) {
  const parts = []
  request.on('data', (part) => { if (parts.length < 64) parts.push(part) })
  request.on('end', () => {
    // joined before reading, or a letter of several bytes that is cut in two would be lost
    const text = Buffer.concat(parts).toString('utf8').slice(0, 2000)
    process.stdout.write(`phone: ${JSON.stringify(text)}\n`)
    keepTable(text)
    response.writeHead(204).end()
  })
  request.on('error', (error) => process.stdout.write(`report lost: ${error.message}\n`))
}

/** A part of a speed table begins with speed, the name of its run and its number */
function keepTable(text) {
  const [, run, part] = text.match(/^speed (\w+) (\d+\/\d+)\n/) ?? []
  if (!run) return
  mkdirSync(tables, { recursive: true })
  const file = join(tables, `speed-${run}.txt`)
  appendFileSync(file, text.slice(text.indexOf('\n') + 1))
  process.stdout.write(`speed table ${part} kept in ${file}\n`)
}

function stop() {
  process.exit()
}
