import {
  ACTIVE_DATA_SOURCE_IDS_KEY,
  ACTIVE_DATA_SOURCE_SELECTION_CONFIGURED_KEY,
  DATA_SOURCE_ORDER_CACHE_KEY,
  DATA_SOURCE_ORDER_KEY,
  DATA_SOURCES_LIST_CACHE_KEY,
} from '../../shared/constants'
import { normalizeDatabaseIds, sortIdsByOrder } from '../../shared/ids'
import { getIconFromResult, getTitleFromResult } from '../../shared/notion-parsers'
import { notionFetch } from './notion-client'
import type { DataSource } from './types'

let inFlightSearch: Promise<DataSource[]> | null = null
let inMemoryListCache: { ts: number; data: DataSource[] } | null = null
const LIST_CACHE_TTL_MS = 2 * 60 * 1000

function getCachedListFromMemory(): DataSource[] | null {
  if (!inMemoryListCache) return null
  if (Date.now() - inMemoryListCache.ts > LIST_CACHE_TTL_MS) {
    inMemoryListCache = null
    return null
  }
  return inMemoryListCache.data
}

function setCachedList(data: DataSource[]): void {
  inMemoryListCache = { ts: Date.now(), data }
  chrome.storage.local.set(
    {
      [DATA_SOURCES_LIST_CACHE_KEY]: {
        ts: Date.now(),
        data,
      },
    },
    () => {}
  )
}

function getCachedListFromStorage(): Promise<DataSource[] | null> {
  return new Promise((resolve) => {
    chrome.storage.local.get([DATA_SOURCES_LIST_CACHE_KEY], (r) => {
      const entry = r[DATA_SOURCES_LIST_CACHE_KEY] as
        | { ts?: number; data?: DataSource[] }
        | undefined
      if (!entry?.ts || !Array.isArray(entry.data)) {
        resolve(null)
        return
      }
      if (Date.now() - entry.ts > LIST_CACHE_TTL_MS) {
        resolve(null)
        return
      }
      resolve(entry.data)
    })
  })
}

function getDataSourceOrder(): Promise<string[]> {
  return new Promise((resolve) => {
    chrome.storage.local.get([DATA_SOURCE_ORDER_CACHE_KEY], (local) => {
      const cached = normalizeDatabaseIds(local[DATA_SOURCE_ORDER_CACHE_KEY])
      if (cached.length > 0) {
        resolve(cached)
        return
      }
      chrome.storage.sync.get([DATA_SOURCE_ORDER_KEY], (r) => {
        const syncOrder = normalizeDatabaseIds(r[DATA_SOURCE_ORDER_KEY])
        if (syncOrder.length > 0) {
          chrome.storage.local.set({ [DATA_SOURCE_ORDER_CACHE_KEY]: syncOrder }, () =>
            resolve(syncOrder)
          )
          return
        }
        resolve(syncOrder)
      })
    })
  })
}

export function setDataSourceOrder(order: string[]): Promise<void> {
  const normalized = normalizeDatabaseIds(order)
  return new Promise((resolve) => {
    chrome.storage.local.get([DATA_SOURCE_ORDER_CACHE_KEY], (local) => {
      const cached = normalizeDatabaseIds(local[DATA_SOURCE_ORDER_CACHE_KEY])
      if (JSON.stringify(cached) === JSON.stringify(normalized)) {
        resolve()
        return
      }
      chrome.storage.sync.set({ [DATA_SOURCE_ORDER_KEY]: normalized }, () => {
        chrome.storage.local.set({ [DATA_SOURCE_ORDER_CACHE_KEY]: normalized }, () => resolve())
      })
    })
  })
}

function getStoredActiveDataSourceIds(): Promise<string[] | null> {
  return new Promise((resolve) => {
    chrome.storage.sync.get([ACTIVE_DATA_SOURCE_IDS_KEY], (r) => {
      const raw = r[ACTIVE_DATA_SOURCE_IDS_KEY]
      if (typeof raw === 'undefined') return resolve(null)
      resolve(normalizeDatabaseIds(raw))
    })
  })
}

function getActiveDataSourceSelectionConfigured(): Promise<boolean> {
  return new Promise((resolve) => {
    chrome.storage.sync.get([ACTIVE_DATA_SOURCE_SELECTION_CONFIGURED_KEY], (r) => {
      resolve(Boolean(r[ACTIVE_DATA_SOURCE_SELECTION_CONFIGURED_KEY]))
    })
  })
}

export async function setActiveDataSourceIds(ids: string[], configured = false): Promise<void> {
  const normalized = normalizeDatabaseIds(ids)
  return new Promise<void>((resolve) => {
    chrome.storage.sync.get(
      [ACTIVE_DATA_SOURCE_IDS_KEY, ACTIVE_DATA_SOURCE_SELECTION_CONFIGURED_KEY],
      (r) => {
        const currentIds = normalizeDatabaseIds(r[ACTIVE_DATA_SOURCE_IDS_KEY])
        const currentConfigured = Boolean(r[ACTIVE_DATA_SOURCE_SELECTION_CONFIGURED_KEY])
        if (
          JSON.stringify(currentIds) === JSON.stringify(normalized) &&
          currentConfigured === configured
        ) {
          resolve()
          return
        }
        chrome.storage.sync.set(
          {
            [ACTIVE_DATA_SOURCE_IDS_KEY]: normalized,
            [ACTIVE_DATA_SOURCE_SELECTION_CONFIGURED_KEY]: configured,
          },
          () => resolve()
        )
      }
    )
  })
}

export async function getActiveDataSourceIds(availableIds: string[]): Promise<string[]> {
  const normalizedAvailable = normalizeDatabaseIds(availableIds)
  const stored = await getStoredActiveDataSourceIds()
  const configured = await getActiveDataSourceSelectionConfigured()

  if (!configured) {
    if (
      stored === null ||
      JSON.stringify(stored) !== JSON.stringify(normalizedAvailable)
    ) {
      await setActiveDataSourceIds(normalizedAvailable, false)
    }
    return normalizedAvailable
  }

  if (stored === null) {
    await setActiveDataSourceIds(normalizedAvailable, true)
    return normalizedAvailable
  }

  const availableSet = new Set(normalizedAvailable)
  let active = stored.filter((id) => availableSet.has(id))
  if (active.length === 0 && normalizedAvailable.length > 0) {
    active = normalizedAvailable
  }
  if (JSON.stringify(active) !== JSON.stringify(stored)) {
    await setActiveDataSourceIds(active, true)
  }
  return active
}

export async function searchDataSources(
  token: string,
  forceRefresh = false
): Promise<DataSource[]> {
  if (!forceRefresh) {
    const memoryCached = getCachedListFromMemory()
    if (memoryCached) return memoryCached
    const stored = await getCachedListFromStorage()
    if (stored) {
      inMemoryListCache = { ts: Date.now(), data: stored }
      return stored
    }
  }

  if (!forceRefresh && inFlightSearch) {
    return inFlightSearch
  }

  const runSearch = async (): Promise<DataSource[]> => {
  const byId = new Map<string, DataSource>()

  const fetchSearch = async (payload: Record<string, unknown>): Promise<void> => {
    let startCursor: string | null = null
    let hasMore = true

    while (hasMore) {
      const body = startCursor ? { ...payload, start_cursor: startCursor } : payload
      const res = await notionFetch(token, '/v1/search', {
        method: 'POST',
        body: JSON.stringify(body),
      })
      if (!res.ok) break

      const data = (await res.json()) as {
        results?: Array<{ object: string; id: string; title?: Array<{ plain_text: string }> }>
        has_more?: boolean
        next_cursor?: string | null
      }

      const results = data.results ?? []
      for (const r of results) {
        if (r.object !== 'data_source') continue
        if (!byId.has(r.id)) {
          byId.set(r.id, {
            id: r.id,
            name: getTitleFromResult(r) || 'Untitled',
            icon: getIconFromResult(r),
          })
        }
      }

      hasMore = Boolean(data.has_more)
      startCursor = data.next_cursor ?? null
    }
  }

  await fetchSearch({ filter: { property: 'object', value: 'data_source' }, page_size: 100 })

  const result = Array.from(byId.values())
  if (result.length === 0) {
    console.warn('[Notion] searchDataSources returned 0 data_sources', {
      forceRefresh,
    })
  }
  if (result.length > 0) {
    setCachedList(result)
  }
  return result
}

  const promise = runSearch().finally(() => {
    inFlightSearch = null
  })

  if (!forceRefresh) {
    inFlightSearch = promise
  }

  return promise
}

export async function getOrderedDataSourceIds(
  token: string,
  forceRefresh = false
): Promise<string[]> {
  const savedOrder = await getDataSourceOrder()
  if (!forceRefresh && savedOrder.length > 0) {
    const activeIds = await getActiveDataSourceIds(savedOrder)
    const activeSet = new Set(activeIds)
    return savedOrder.filter((id) => activeSet.has(id))
  }

  const sources = await searchDataSources(token, forceRefresh)
  let sourceIds = normalizeDatabaseIds(sources.map((s) => s.id))
  if (sourceIds.length === 0 && savedOrder.length > 0) {
    sourceIds = savedOrder
  }
  const sorted = sortIdsByOrder(sourceIds, savedOrder)

  const activeIds = await getActiveDataSourceIds(sorted)
  if (activeIds.length === 0) {
    console.warn('[Notion] getOrderedDataSourceIds returned 0 active ids', {
      sourceIdsCount: sourceIds.length,
      savedOrderCount: savedOrder.length,
    })
  }
  const activeSet = new Set(activeIds)
  return sorted.filter((id) => activeSet.has(id))
}
