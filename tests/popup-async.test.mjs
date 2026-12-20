import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from 'vite'

test('request epochs invalidate callbacks from previous popup loads', async () => {
  const server = await createServer({
    appType: 'custom',
    optimizeDeps: { include: [], noDiscovery: true },
    root: process.cwd(),
    server: { middlewareMode: true, hmr: false },
  })

  try {
    const { createRequestEpoch } = await server.ssrLoadModule(
      '/src/features/popup/request-epoch.ts'
    )
    const epoch = createRequestEpoch()
    const first = epoch.current()

    epoch.advance()

    assert.equal(epoch.isCurrent(first), false)
    assert.equal(epoch.isCurrent(epoch.current()), true)
  } finally {
    await server.close()
  }
})
