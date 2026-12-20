import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from 'vite'

test('shared Notion icon parsing and display helpers preserve supported formats', async () => {
  const server = await createServer({
    appType: 'custom',
    optimizeDeps: { include: [], noDiscovery: true },
    root: process.cwd(),
    server: { middlewareMode: true, hmr: false },
  })

  try {
    const { getNativeIconGlyph, getNativeIconUrl, getNotionIconFallback } =
      await server.ssrLoadModule('/shared/notion/icons.ts')
    const { parseNotionIcon } = await server.ssrLoadModule(
      '/extension/background/shared/notion-parsers.ts'
    )

    const nativeIcon = parseNotionIcon({
      type: 'icon',
      icon: { name: 'star-circle', color: 'purple' },
    })

    assert.deepEqual(nativeIcon, {
      type: 'icon',
      icon: { name: 'star-circle', color: 'purple' },
    })
    assert.equal(
      getNativeIconUrl(nativeIcon.icon),
      'https://www.notion.so/icons/star-circle_purple.svg'
    )
    assert.equal(getNativeIconGlyph(nativeIcon.icon.name), '🌟')
    assert.equal(getNotionIconFallback(nativeIcon), '🌟')
    assert.equal(getNotionIconFallback({ type: 'emoji', emoji: '🪴' }), '🪴')
    assert.equal(
      getNotionIconFallback({ type: 'file', file: { url: 'https://example.test/icon.png' } }),
      '📄'
    )
    assert.equal(getNativeIconUrl({ name: '../unsafe' }), null)
  } finally {
    await server.close()
  }
})
