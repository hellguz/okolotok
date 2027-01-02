/** Port of scripts/serve-phone.mjs; a page opened from it can always report */
const port = '5443'

/** Whether the computer that serves this page takes reports. scripts/serve-phone.mjs says so in the page itself, so it also holds behind a tunnel or another port; any other server would answer 404 */
export function takesReports() {
  return location.port === port || document.querySelector('meta[name="takes-reports"]') !== null
}
