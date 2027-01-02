/** Pictures, measurements, previews and addresses that name a viewpoint begin at the viewpoints of config.views and in the clear summer, so that they can be compared */
const comparedParams = ['view', 'capture', 'measure', 'preview']

/** Whether a visit begins at config.start.place */
export function hasStartPlace(params: URLSearchParams) {
  return !comparedParams.some((name) => params.has(name))
}
