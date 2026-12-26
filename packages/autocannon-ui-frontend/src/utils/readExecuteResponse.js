export default async function readExecuteResponse(response, onProgress) {
  if (!response.ok) {
    const error = await response.json()
    throw Error(error.message || error)
  }

  if (!response.body) {
    throw Error('Response stream is unavailable')
  }

  const reader = response.body
    .pipeThrough(new TextDecoderStream())
    .getReader()
  let buffer = ''

  while (true) {
    const { value, done } = await reader.read()
    buffer += value || ''

    let separator
    while ((separator = /\r?\n\r?\n/.exec(buffer))) {
      const event = buffer.slice(0, separator.index)
      buffer = buffer.slice(separator.index + separator[0].length)
      if (!event) continue

      const colon = event.indexOf(':')
      if (colon === -1) continue

      const type = event.slice(0, colon)
      const payload = event.slice(colon + 1)
      if (type === 'progress') {
        onProgress(Number(payload))
      } else if (type === 'result') {
        return JSON.parse(payload)
      }
    }

    if (done) break
  }

  throw Error('Response stream ended before a result was received')
}
