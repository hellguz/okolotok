/** The first 16 digits of the SHA-256 of a file or text, as vite.config.js writes them into files.json; only on pages with https */
export async function findHash(data: BufferSource) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  return Array.from(bytes.subarray(0, 8), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
