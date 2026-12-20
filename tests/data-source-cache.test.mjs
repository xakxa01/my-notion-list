import assert from 'node:assert/strict'
import { test } from 'node:test'
import axios from 'axios'
import { createServer } from 'vite'

test('changing the Notion token does not reuse the previous account data-source list', async () => {
  const harness = await createHarness()

  try {
    await harness.setToken('account-a')
    const accountA = await harness.searchDataSources('account-a', true)
    assert.deepEqual(
      accountA.map((source) => source.id),
      ['source-account-a']
    )

    await harness.setToken('account-b')
    const accountB = await harness.searchDataSources('account-b')

    assert.deepEqual(
      accountB.map((source) => source.id),
      ['source-account-b']
    )
  } finally {
    await harness.close()
  }
})

test('a late search from an old token cannot satisfy or overwrite the new token search', async () => {
  const harness = await createHarness()
  const pausedSearch = harness.pauseToken('account-c')

  try {
    await harness.setToken('account-c')
    const accountCRequest = harness.searchDataSources('account-c')
    await pausedSearch.started

    await harness.setToken('account-d')
    const accountDRequest = harness.searchDataSources('account-d')
    pausedSearch.release()

    const [accountC, accountD] = await Promise.all([accountCRequest, accountDRequest])
    assert.deepEqual(
      accountC.map((source) => source.id),
      ['source-account-c']
    )
    assert.deepEqual(
      accountD.map((source) => source.id),
      ['source-account-d']
    )

    const accountDAfterLateResponse = await harness.searchDataSources('account-d')
    assert.deepEqual(
      accountDAfterLateResponse.map((source) => source.id),
      ['source-account-d']
    )
  } finally {
    pausedSearch.release()
    await harness.close()
  }
})

test('forceRefresh still bypasses the valid data-source cache', async () => {
  const harness = await createHarness()

  try {
    await harness.setToken('account-e')
    await harness.searchDataSources('account-e', true)
    await harness.searchDataSources('account-e')

    assert.deepEqual(harness.requestTokens, ['account-e'])

    await harness.searchDataSources('account-e', true)

    assert.deepEqual(harness.requestTokens, ['account-e', 'account-e'])
  } finally {
    await harness.close()
  }
})

test('a persisted source list with another token scope is ignored and replaced', async () => {
  const harness = await createHarness()

  try {
    await harness.setToken('account-f')
    await harness.writeListCache({
      ts: Date.now(),
      scope: 'stale-scope',
      data: [{ id: 'source-account-a', name: 'Source account-a', icon: null }],
    })

    const result = await harness.searchDataSources('account-f')

    assert.deepEqual(
      result.map((source) => source.id),
      ['source-account-f']
    )
    assert.deepEqual(harness.requestTokens, ['account-f'])

    const persisted = await harness.readListCache()
    assert.notEqual(persisted.scope, 'stale-scope')
    assert.deepEqual(
      persisted.data.map((source) => source.id),
      ['source-account-f']
    )
  } finally {
    await harness.close()
  }
})

async function createHarness() {
  const originalChrome = globalThis.chrome
  const originalAdapter = axios.defaults.adapter
  const storage = {
    local: createStorageArea(),
    sync: createStorageArea(),
  }
  const requestTokens = []
  let pausedToken = null
  let resolvePausedStarted
  let resolvePausedResponse
  let pausedStarted = Promise.resolve()
  let pausedResponse = Promise.resolve()

  globalThis.chrome = { storage }
  axios.defaults.adapter = async (config) => {
    const authorization = config.headers.get('Authorization')
    const token = authorization.replace(/^Bearer\s+/, '')
    requestTokens.push(token)

    if (token === pausedToken) {
      resolvePausedStarted()
      await pausedResponse
    }

    return {
      config,
      data: {
        results: [
          {
            object: 'data_source',
            id: `source-${token}`,
            title: [{ plain_text: `Source ${token}` }],
          },
        ],
        has_more: false,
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
    const { searchDataSources } = await server.ssrLoadModule(
      '/extension/background/domains/notion-data/data-sources.ts'
    )
    const { setToken } = await server.ssrLoadModule('/extension/background/domains/auth/storage.ts')
    const { DATA_SOURCES_LIST_CACHE_KEY } = await server.ssrLoadModule(
      '/extension/background/shared/constants.ts'
    )
    const readListCache = () =>
      new Promise((resolve) => {
        storage.local.get([DATA_SOURCES_LIST_CACHE_KEY], (result) => {
          resolve(result[DATA_SOURCES_LIST_CACHE_KEY])
        })
      })
    const writeListCache = (entry) =>
      new Promise((resolve) => {
        storage.local.set({ [DATA_SOURCES_LIST_CACHE_KEY]: entry }, resolve)
      })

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
      pauseToken: (token) => {
        pausedToken = token
        pausedStarted = new Promise((resolve) => {
          resolvePausedStarted = resolve
        })
        pausedResponse = new Promise((resolve) => {
          resolvePausedResponse = resolve
        })
        return {
          started: pausedStarted,
          release: () => resolvePausedResponse(),
        }
      },
      readListCache,
      requestTokens,
      searchDataSources,
      setToken,
      writeListCache,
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

function createStorageArea() {
  const values = new Map()

  return {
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
