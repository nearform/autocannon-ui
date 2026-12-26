import { test } from 'node:test'
import assert from 'node:assert/strict'

import readExecuteResponse from './readExecuteResponse.js'

function responseFromChunks(chunks) {
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
      controller.close()
    }
  })
  return new Response(stream)
}

test('parses events split across stream chunks and returns the final result', async () => {
  const progress = []
  const response = responseFromChunks([
    'pro',
    'gress:25\n',
    '\nres',
    'ult:{"title":"local"}\n\n'
  ])

  const result = await readExecuteResponse(response, value => progress.push(value))

  assert.deepEqual(progress, [25])
  assert.deepEqual(result, { title: 'local' })
})

test('parses coalesced progress and result events from one chunk', async () => {
  const progress = []
  const response = responseFromChunks([
    'progress:50\n\nprogress:75\n\nresult:{"requests":12}\n\n'
  ])

  const result = await readExecuteResponse(response, value => progress.push(value))

  assert.deepEqual(progress, [50, 75])
  assert.deepEqual(result, { requests: 12 })
})

test('decodes UTF-8 characters split between byte chunks', async () => {
  const encoder = new TextEncoder()
  const bytes = encoder.encode('result:{"title":"bench 🚀"}\n\n')
  const split = bytes.findIndex((byte, index) => index > 0 && byte >= 0x80)
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.slice(0, split + 1))
      controller.enqueue(bytes.slice(split + 1))
      controller.close()
    }
  })

  const result = await readExecuteResponse(new Response(stream), () => {})

  assert.deepEqual(result, { title: 'bench 🚀' })
})
