import assert from 'node:assert/strict'
import { test } from 'node:test'
import axios from 'axios'
import { createServer } from 'vite'

test('selected database metadata cache survives a service-worker restart', async () => {
  const firstHarness = await createHarness()
  const sharedStorage = firstHarness.storage

  try {
    await firstHarness.setToken('account-a')
    const first = await firstHarness.getCachedSelectedDb('account-a', 'database-1')

    assert.equal(first?.name, 'Database account-a')
    assert.equal(firstHarness.requests.length, 2)
  } finally {
    await firstHarness.close()
  }

  const restartedHarness = await createHarness(sharedStorage)

  try {
    const cached = await restartedHarness.getCachedSelectedDb('account-a', 'database-1')

    assert.equal(cached?.name, 'Database account-a')
    assert.equal(restartedHarness.requests.length, 0)
  } finally {
    await restartedHarness.close()
  }
})

test('selected database cache is token-scoped and forceRefresh still fetches metadata', async () => {
  const harness = await createHarness()

  try {
    await harness.setToken('account-a')
    await harness.getCachedSelectedDb('account-a', 'database-1')
    assert.equal(harness.requests.length, 2)

    await harness.setToken('account-b')
    const accountB = await harness.getCachedSelectedDb('account-b', 'database-1')
    assert.equal(accountB?.name, 'Database account-b')
    assert.equal(harness.requests.length, 4)

    await harness.getCachedSelectedDb('account-b', 'database-1')
    assert.equal(harness.requests.length, 4)

    await harness.getCachedSelectedDb('account-b', 'database-1', true)
    assert.equal(harness.requests.length, 6)

    await harness.clearSelectedDbCaches(['database-1'])
    await harness.getCachedSelectedDb('account-b', 'database-1')
    assert.equal(harness.requests.length, 8)
  } finally {
    await harness.close()
  }
})

test('in-flight selected database fetch cannot repopulate explicit invalidation', async () => {
  const harness = await createHarness()
  const originalAdapter = axios.defaults.adapter
  const requests = []
  let release
  let resolveStarted
  const started = new Promise((resolve) => {
    resolveStarted = resolve
  })
  let deferred = false

  axios.defaults.adapter = async (config) => {
    const token = config.headers.get('Authorization').replace(/^Bearer\s+/, '')
    const path = new URL(config.url).pathname
    requests.push({ path, token })
    if (path === '/v1/data_sources/database-1' && !deferred) {
      deferred = true
      await new Promise((resolve) => {
        release = resolve
        resolveStarted()
      })
    }

    return {
      config,
      data: path.endsWith('/templates')
        ? { results: [], has_more: false }
        : {
            title: [{ plain_text: `Database ${token}` }],
            icon: null,
            properties: { Name: { type: 'title' }, URL: { type: 'url' } },
          },
      headers: {},
      status: 200,
      statusText: 'OK',
    }
  }

  try {
    await harness.setToken('account-a')
    const pending = harness.getCachedSelectedDb('account-a', 'database-1')
    await started
    await harness.clearSelectedDbCaches(['database-1'])
    release()
    await pending

    const before = requests.filter(
      (request) => request.path === '/v1/data_sources/database-1'
    ).length
    await harness.getCachedSelectedDb('account-a', 'database-1')
    const after = requests.filter(
      (request) => request.path === '/v1/data_sources/database-1'
    ).length

    assert.equal(after, before + 1)
  } finally {
    release?.()
    axios.defaults.adapter = originalAdapter
    await harness.close()
  }
})

test('future-dated persisted selected database metadata is refetched after restart', async () => {
  const firstHarness = await createHarness()
  let firstHarnessClosed = false
  let restartedHarness

  try {
    await firstHarness.setToken('account-a')
    await firstHarness.getCachedSelectedDb('account-a', 'database-1')
    const cacheKey = 'notion_selected_db_cache_database-1'
    const entry = firstHarness.storage.local.values.get(cacheKey)
    assert.ok(entry)
    firstHarness.storage.local.values.set(cacheKey, {
      ...entry,
      ts: Date.now() + 86_400_000,
    })
    const sharedStorage = firstHarness.storage

    await firstHarness.close()
    firstHarnessClosed = true
    restartedHarness = await createHarness(sharedStorage)
    await restartedHarness.getCachedSelectedDb('account-a', 'database-1')

    assert.ok(restartedHarness.requests.length > 0)
  } finally {
    if (!firstHarnessClosed) await firstHarness.close()
    await restartedHarness?.close()
  }
})

test('degraded selected database metadata is not cached after a failed fetch', async () => {
  const firstHarness = await createHarness(createStorage(), { failMetadata: true })
  const sharedStorage = firstHarness.storage

  try {
    await firstHarness.setToken('account-a')
    const first = await firstHarness.getCachedSelectedDb('account-a', 'database-1')

    assert.equal(first?.name, 'Untitled')
    assert.equal(
      firstHarness.storage.local.values.has('notion_selected_db_cache_database-1'),
      false
    )
  } finally {
    await firstHarness.close()
  }

  const restartedHarness = await createHarness(sharedStorage, { failMetadata: true })

  try {
    await restartedHarness.setToken('account-a')
    await restartedHarness.getCachedSelectedDb('account-a', 'database-1')

    assert.ok(restartedHarness.requests.length > 0)
    assert.equal(
      restartedHarness.storage.local.values.has('notion_selected_db_cache_database-1'),
      false
    )
  } finally {
    await restartedHarness.close()
  }
})

async function createHarness(storage = createStorage(), options = {}) {
  const originalChrome = globalThis.chrome
  const originalAdapter = axios.defaults.adapter
  const requests = []

  globalThis.chrome = { storage }
  axios.defaults.adapter = async (config) => {
    const authorization = config.headers.get('Authorization')
    const token = authorization.replace(/^Bearer\s+/, '')
    const path = new URL(config.url).pathname
    requests.push({ path, token })
    if (options.failMetadata && path === '/v1/data_sources/database-1') {
      throw new Error('Metadata request failed')
    }

    const isTemplateRequest = path.endsWith('/templates')
    return {
      config,
      data: isTemplateRequest
        ? { results: [], has_more: false }
        : {
            title: [{ plain_text: `Database ${token}` }],
            icon: null,
            properties: {
              Name: { type: 'title' },
              'Source URL': { type: 'url' },
            },
          },
      headers: {},
      status: 200,
      statusText: 'OK',
    }
  }

  const server = await createServer({
    appType: 'custom',
    optimizeDeps: { include: [], noDiscovery: true },
    root: process.cwd(),
    server: { middlewareMode: true, hmr: false },
  })

  try {
    const { clearSelectedDbCaches, getCachedSelectedDb } = await server.ssrLoadModule(
      '/extension/background/domains/notion-data/database-cache.ts'
    )
    const { setToken } = await server.ssrLoadModule('/extension/background/domains/auth/storage.ts')

    return {
      close: async () => {
        await server.close()
        axios.defaults.adapter = originalAdapter
        if (typeof originalChrome === 'undefined') {
          delete globalThis.chrome
        } else {
          globalThis.chrome = originalChrome
        }
      },
      clearSelectedDbCaches,
      getCachedSelectedDb,
      requests,
      setToken,
      storage,
    }
  } catch (error) {
    await server.close()
    axios.defaults.adapter = originalAdapter
    if (typeof originalChrome === 'undefined') {
      delete globalThis.chrome
    } else {
      globalThis.chrome = originalChrome
    }
    throw error
  }
}

function createStorage() {
  return {
    local: createStorageArea(),
    sync: createStorageArea(),
  }
}

function createStorageArea() {
  const values = new Map()

  return {
    values,
    get(keys, callback) {
      const requestedKeys = Array.isArray(keys) ? keys : [keys]
      const result = Object.fromEntries(
        requestedKeys.filter((key) => values.has(key)).map((key) => [key, values.get(key)])
      )
      callback(result)
    },
    remove(keys, callback) {
      for (const key of Array.isArray(keys) ? keys : [keys]) values.delete(key)
      callback?.()
    },
    set(items, callback) {
      for (const [key, value] of Object.entries(items)) values.set(key, value)
      callback?.()
    },
  }
}
