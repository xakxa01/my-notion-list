import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from 'vite'

test('settings storage helpers only close the page when the local token is removed', async () => {
  const server = await createServer({
    appType: 'custom',
    optimizeDeps: { include: [], noDiscovery: true },
    root: process.cwd(),
    server: { middlewareMode: true, hmr: false },
  })

  try {
    const { normalizeLinkSaveMode, shouldCloseSettingsPage } = await server.ssrLoadModule(
      '/src/features/settings/storage.ts'
    )

    assert.equal(shouldCloseSettingsPage({}, 'local'), false)
    assert.equal(shouldCloseSettingsPage({ unrelated: { newValue: 'changed' } }, 'local'), false)
    assert.equal(
      shouldCloseSettingsPage({ notion_token: { newValue: 'token' } }, 'local'),
      false
    )
    assert.equal(
      shouldCloseSettingsPage({ notion_token: { newValue: undefined } }, 'local'),
      true
    )
    assert.equal(
      shouldCloseSettingsPage({ notion_token: { newValue: undefined } }, 'sync'),
      false
    )
    assert.equal(normalizeLinkSaveMode('auto'), 'auto')
    assert.equal(normalizeLinkSaveMode(undefined), 'off')
    assert.equal(normalizeLinkSaveMode('invalid'), 'off')
  } finally {
    await server.close()
  }
})
