import { SELECTED_DB_CACHE_KEY_PREFIX, TEMPLATE_ORDER_KEY } from '../../shared/constants'
import { normalizeDatabaseIds } from '../../shared/ids'
import { parseNotionIcon } from '../../shared/notion-parsers'
import type { CachedSelectedDb, NotionIcon } from '../../shared/types'
import { getTokenCacheIdentity } from '../auth/storage'
import {
  getOrderedDataSourceIds,
  searchDataSources,
  setActiveDataSourceIds,
  setDataSourceOrder,
} from './data-sources'
import { notionFetch } from './notion-client'
import type { DatabaseInfo, Template } from './types'

const TEMPLATE_CACHE_TTL_MS = 2 * 60 * 1000
const META_CACHE_TTL_MS = 2 * 60 * 1000
const templatesCache = new Map<string, { ts: number; data: Template[]; withIcons: boolean }>()
const metaCache = new Map<
  string,
  { ts: number; data: { id: string; name: string; icon: NotionIcon; urlPropertyKeys: string[] } }
>()
const selectedDbCache = new Map<string, { scope: string; ts: number; data: CachedSelectedDb }>()
const cacheInvalidationVersions = new Map<string, number>()

function getCacheInvalidationVersion(id: string): number {
  return cacheInvalidationVersions.get(id) ?? 0
}

function getCachedTemplates(
  cacheKey: string,
  requireIcons: boolean,
  forceRefresh = false
): Template[] | null {
  if (forceRefresh) return null
  const cached = templatesCache.get(cacheKey)
  if (!cached) return null
  if (Date.now() - cached.ts > TEMPLATE_CACHE_TTL_MS) {
    templatesCache.delete(cacheKey)
    return null
  }
  if (requireIcons && !cached.withIcons) return null
  return cached.data
}

function setCachedTemplates(cacheKey: string, data: Template[], withIcons: boolean): void {
  templatesCache.set(cacheKey, { ts: Date.now(), data, withIcons })
}

function getCachedMeta(
  cacheKey: string
): { id: string; name: string; icon: NotionIcon; urlPropertyKeys: string[] } | null {
  const cached = metaCache.get(cacheKey)
  if (!cached) return null
  if (Date.now() - cached.ts > META_CACHE_TTL_MS) {
    metaCache.delete(cacheKey)
    return null
  }
  return cached.data
}

function setCachedMeta(
  cacheKey: string,
  data: { id: string; name: string; icon: NotionIcon; urlPropertyKeys: string[] }
): void {
  metaCache.set(cacheKey, { ts: Date.now(), data })
}

function getSelectedDbCacheKey(scope: string, databaseId: string): string {
  return `${scope}:${databaseId}`
}

function readSelectedDbFromStorage(databaseId: string): Promise<{
  scope: string
  ts: number
  data: CachedSelectedDb
} | null> {
  return new Promise((resolve) => {
    chrome.storage.local.get([`${SELECTED_DB_CACHE_KEY_PREFIX}${databaseId}`], (result) => {
      const entry = result[`${SELECTED_DB_CACHE_KEY_PREFIX}${databaseId}`] as
        | { scope?: string; ts?: number; data?: CachedSelectedDb }
        | undefined
      if (
        !entry?.scope ||
        typeof entry.ts !== 'number' ||
        !Number.isFinite(entry.ts) ||
        !entry.data ||
        typeof entry.data !== 'object' ||
        entry.data.id !== databaseId
      ) {
        resolve(null)
        return
      }
      const age = Date.now() - entry.ts
      if (age < 0 || age > META_CACHE_TTL_MS) {
        resolve(null)
        return
      }
      resolve({ scope: entry.scope, ts: entry.ts, data: entry.data })
    })
  })
}

function extractUrlPropertyKeys(
  properties: Record<string, { type: string }> | undefined
): string[] {
  const keys: string[] = []
  for (const [key, prop] of Object.entries(properties ?? {})) {
    if (prop?.type === 'url') keys.push(key)
  }
  return keys
}

async function getDatabaseFull(
  token: string,
  databaseId: string
): Promise<{
  dataSourceId: string
  name: string
  icon: NotionIcon
  titlePropertyKey: string
  urlPropertyKeys: string[]
}> {
  const dataSourceRes = await notionFetch(token, `/v1/data_sources/${databaseId}`, {
    method: 'GET',
  })
  if (dataSourceRes.ok) {
    const dataSource = (await dataSourceRes.json()) as {
      title?: Array<{ plain_text?: string }>
      icon?: unknown
      properties?: Record<string, { type: string }>
      database_id?: string
      parent?: { database_id?: string; data_source_id?: string; type?: string }
      database_parent?: { database_id?: string }
    }

    let titlePropertyKey = ''
    const urlPropertyKeys: string[] = []
    const properties = dataSource.properties ?? {}
    for (const [key, prop] of Object.entries(properties)) {
      if (prop?.type === 'title') {
        titlePropertyKey = key
      }
      if (prop?.type === 'url') {
        urlPropertyKeys.push(key)
      }
    }

    if (!titlePropertyKey) {
      let fallbackId =
        dataSource.database_id ||
        dataSource.parent?.database_id ||
        dataSource.database_parent?.database_id ||
        ''

      const parentDataSourceId =
        dataSource.parent?.data_source_id ||
        (dataSource.parent?.type === 'data_source_id' ? dataSource.parent?.data_source_id : '')

      if (!fallbackId && parentDataSourceId) {
        const parentRes = await notionFetch(token, `/v1/data_sources/${parentDataSourceId}`, {
          method: 'GET',
        })
        if (parentRes.ok) {
          const parentDataSource = (await parentRes.json()) as {
            database_id?: string
            parent?: { database_id?: string }
            database_parent?: { database_id?: string }
          }
          fallbackId =
            parentDataSource.database_id ||
            parentDataSource.parent?.database_id ||
            parentDataSource.database_parent?.database_id ||
            ''
        }
      }

      if (!fallbackId) {
        fallbackId = databaseId
      }
      const fallbackRes = await notionFetch(token, `/v1/databases/${fallbackId}`, {
        method: 'GET',
      })
      if (fallbackRes.ok) {
        const database = (await fallbackRes.json()) as {
          title?: Array<{ plain_text?: string }>
          icon?: unknown
          properties: Record<string, { type: string }>
        }
        let fallbackTitleKey = ''
        const fallbackUrlKeys: string[] = []
        for (const [key, prop] of Object.entries(database.properties ?? {})) {
          if (prop?.type === 'title') fallbackTitleKey = key
          if (prop?.type === 'url') fallbackUrlKeys.push(key)
        }
        if (fallbackTitleKey) {
          const name = database.title
            ? database.title
                .map((t) => t.plain_text ?? '')
                .join('')
                .trim() || 'Untitled'
            : 'Untitled'
          return {
            dataSourceId: databaseId,
            name,
            icon: parseNotionIcon(database.icon),
            titlePropertyKey: fallbackTitleKey,
            urlPropertyKeys: fallbackUrlKeys,
          }
        }
      }

      console.warn('[Notion] data_source missing title property', {
        id: databaseId,
        fallbackId,
        fallbackStatus: fallbackRes.status,
        dataSourceProps: Object.keys(properties ?? {}).length,
      })

      const firstPropertyKey = Object.keys(properties)[0]
      if (!firstPropertyKey) {
        throw new Error(`No title property in data source ${databaseId}`)
      }
      titlePropertyKey = firstPropertyKey
    }

    const name = dataSource.title
      ? dataSource.title
          .map((t) => t.plain_text ?? '')
          .join('')
          .trim() || 'Untitled'
      : 'Untitled'

    return {
      dataSourceId: databaseId,
      name,
      icon: parseNotionIcon(dataSource.icon),
      titlePropertyKey,
      urlPropertyKeys,
    }
  }

  const databaseRes = await notionFetch(token, `/v1/databases/${databaseId}`, { method: 'GET' })
  if (!databaseRes.ok) throw new Error(`Database/Data source ${databaseId}: ${databaseRes.status}`)

  const database = (await databaseRes.json()) as {
    title?: Array<{ plain_text?: string }>
    icon?: unknown
    properties: Record<string, { type: string }>
    data_sources?: Array<{ id?: string }>
  }

  const resolvedDataSourceId = database.data_sources?.find((d) => d.id)?.id || databaseId
  let titlePropertyKey = ''
  const urlPropertyKeys: string[] = []
  for (const [key, prop] of Object.entries(database.properties ?? {})) {
    if (prop?.type === 'title') {
      titlePropertyKey = key
    }
    if (prop?.type === 'url') {
      urlPropertyKeys.push(key)
    }
  }
  if (!titlePropertyKey) throw new Error(`No title property in database ${databaseId}`)

  const name = database.title
    ? database.title
        .map((t) => t.plain_text ?? '')
        .join('')
        .trim() || 'Untitled'
    : 'Untitled'

  return {
    dataSourceId: resolvedDataSourceId,
    name,
    icon: parseNotionIcon(database.icon),
    titlePropertyKey,
    urlPropertyKeys,
  }
}

export async function getDataSourceUrlPropertyKeys(
  token: string,
  databaseId: string
): Promise<string[]> {
  const fromDataSource = async (): Promise<string[]> => {
    const res = await notionFetch(token, `/v1/data_sources/${databaseId}`, { method: 'GET' })
    if (!res.ok) return []
    const data = (await res.json()) as { properties?: Record<string, { type: string }> }
    return extractUrlPropertyKeys(data.properties)
  }

  const fromDatabase = async (): Promise<string[]> => {
    const res = await notionFetch(token, `/v1/databases/${databaseId}`, { method: 'GET' })
    if (!res.ok) return []
    const data = (await res.json()) as { properties?: Record<string, { type: string }> }
    return extractUrlPropertyKeys(data.properties)
  }

  try {
    const dsKeys = await fromDataSource()
    if (dsKeys.length > 0) return dsKeys
    const dbKeys = await fromDatabase()
    return dbKeys
  } catch {
    return []
  }
}

export async function getDataSourceMeta(
  token: string,
  databaseId: string
): Promise<{ id: string; name: string; icon: NotionIcon; urlPropertyKeys: string[] } | null> {
  const cacheVersion = getCacheInvalidationVersion(databaseId)
  const identity = await getTokenCacheIdentity()
  const cacheKey =
    identity.token === token ? getSelectedDbCacheKey(identity.scope, databaseId) : null
  const cached = cacheKey ? getCachedMeta(cacheKey) : null
  if (cached) return cached
  try {
    const full = await getDatabaseFull(token, databaseId)
    const meta = {
      id: databaseId,
      name: full.name,
      icon: full.icon,
      urlPropertyKeys: full.urlPropertyKeys,
    }
    if (cacheKey && cacheVersion === getCacheInvalidationVersion(databaseId)) {
      const currentIdentity = await getTokenCacheIdentity()
      if (
        currentIdentity.token === token &&
        currentIdentity.scope === identity.scope &&
        cacheVersion === getCacheInvalidationVersion(databaseId)
      ) {
        setCachedMeta(cacheKey, meta)
      }
    }
    return meta
  } catch {
    return null
  }
}

async function listTemplates(
  token: string,
  dataSourceId: string,
  includeIcons: boolean
): Promise<Template[]> {
  type RawTemplate = { id: string; name: string; icon?: NotionIcon; pageId?: string }

  const getPageMeta = async (
    pageId: string
  ): Promise<{ icon: NotionIcon; color: string | null }> => {
    try {
      const res = await notionFetch(token, `/v1/pages/${pageId}`, { method: 'GET' })
      if (!res.ok) return { icon: null, color: null }
      const page = (await res.json()) as {
        icon?: unknown
        properties?: Record<string, { type?: string; [key: string]: unknown }>
      }
      let color: string | null = null
      const properties = page.properties ?? {}
      const typeKey = Object.keys(properties).find((key) => key.trim().toLowerCase() === 'type')
      if (typeKey) {
        const prop = properties[typeKey]
        if (prop && typeof prop === 'object') {
          const type = String(prop.type || '')
          if (type === 'select') {
            const select = (prop as { select?: { color?: string } }).select
            if (select?.color) color = select.color
          } else if (type === 'status') {
            const status = (prop as { status?: { color?: string } }).status
            if (status?.color) color = status.color
          } else if (type === 'multi_select') {
            const multi = (prop as { multi_select?: Array<{ color?: string }> }).multi_select
            if (Array.isArray(multi) && multi[0]?.color) color = multi[0].color || null
          }
        }
      }
      if (!color) {
        for (const prop of Object.values(properties)) {
          if (!prop || typeof prop !== 'object') continue
          const type = String(prop.type || '')
          if (type === 'select') {
            const select = (prop as { select?: { color?: string } }).select
            if (select?.color) {
              color = select.color
              break
            }
          }
          if (type === 'status') {
            const status = (prop as { status?: { color?: string } }).status
            if (status?.color) {
              color = status.color
              break
            }
          }
          if (type === 'multi_select') {
            const multi = (prop as { multi_select?: Array<{ color?: string }> }).multi_select
            if (Array.isArray(multi) && multi[0]?.color) {
              color = multi[0].color || null
              break
            }
          }
        }
      }
      return { icon: parseNotionIcon(page.icon), color }
    } catch {
      return { icon: null, color: null }
    }
  }

  const enrichWithOriginalIcons = async (templates: RawTemplate[]): Promise<Template[]> => {
    const batchSize = 2
    const enriched: Template[] = []

    for (let i = 0; i < templates.length; i += batchSize) {
      const batch = templates.slice(i, i + batchSize)
      const batchResolved = await Promise.all(
        batch.map(async (template) => {
          if (!includeIcons) {
            return {
              id: template.id,
              name: template.name,
              icon: template.icon || null,
              color: null,
            }
          }
          const pageId = template.pageId || template.id
          const { icon: pageIcon, color } = await getPageMeta(pageId)
          return {
            id: template.id,
            name: template.name,
            icon: pageIcon || template.icon || null,
            color: color ?? null,
          }
        })
      )
      enriched.push(...batchResolved)
    }

    return enriched
  }

  const fetchForDataSourceId = async (id: string): Promise<Template[] | null> => {
    const all: RawTemplate[] = []
    let cursor: string | null = null

    do {
      const query = cursor ? `?start_cursor=${encodeURIComponent(cursor)}` : ''
      const res = await notionFetch(token, `/v1/data_sources/${id}/templates${query}`, {
        method: 'GET',
      })
      if (!res.ok) return null

      const data = (await res.json()) as {
        results?: Array<Record<string, unknown>>
        templates?: Array<Record<string, unknown>>
        has_more?: boolean
        next_cursor?: string | null
      }

      const templatesRaw = data.results ?? data.templates ?? []
      for (const t of templatesRaw) {
        const templateId = String(t.id || t.template_id || '')
        if (!templateId) continue

        const pageId = String(
          t.page_id ||
            (typeof t.page === 'object' && t.page !== null
              ? (t.page as Record<string, unknown>).id || ''
              : '')
        )

        all.push({
          id: templateId,
          name: String(t.name || 'Untitled'),
          icon: parseNotionIcon(t.icon),
          pageId: pageId || undefined,
        })
      }

      cursor = data.has_more ? (data.next_cursor ?? null) : null
    } while (cursor)

    return enrichWithOriginalIcons(all)
  }

  try {
    const direct = await fetchForDataSourceId(dataSourceId)
    if (direct) return direct

    const databaseRes = await notionFetch(token, `/v1/databases/${dataSourceId}`, { method: 'GET' })
    if (!databaseRes.ok) return []

    const databaseData = (await databaseRes.json()) as { data_sources?: Array<{ id?: string }> }
    const fallbackDataSourceId = databaseData.data_sources?.find((d) => d.id)?.id
    if (!fallbackDataSourceId) return []

    const fallback = await fetchForDataSourceId(fallbackDataSourceId)
    return fallback ?? []
  } catch {
    return []
  }
}

export async function getTemplatesForDataSource(
  token: string,
  dataSourceId: string,
  includeIcons = true,
  forceRefresh = false
): Promise<Template[]> {
  const cacheVersion = getCacheInvalidationVersion(dataSourceId)
  const identity = await getTokenCacheIdentity()
  const cacheKey =
    identity.token === token ? getSelectedDbCacheKey(identity.scope, dataSourceId) : null
  const cached =
    cacheKey && cacheVersion === getCacheInvalidationVersion(dataSourceId)
      ? getCachedTemplates(cacheKey, includeIcons, forceRefresh)
      : null
  if (cached) return cached
  const templates = await listTemplates(token, dataSourceId, includeIcons)
  if (cacheKey && cacheVersion === getCacheInvalidationVersion(dataSourceId)) {
    const currentIdentity = await getTokenCacheIdentity()
    if (
      currentIdentity.token === token &&
      currentIdentity.scope === identity.scope &&
      cacheVersion === getCacheInvalidationVersion(dataSourceId)
    ) {
      setCachedTemplates(cacheKey, templates, includeIcons)
    }
  }
  return templates
}

async function fetchAndCacheSelectedDb(
  token: string,
  databaseId: string,
  forceRefresh = false
): Promise<{ data: CachedSelectedDb; cacheable: boolean } | null> {
  let loadedMetadata = false
  try {
    let dataSourceId = databaseId
    let name = 'Untitled'
    let icon: NotionIcon = null
    let titlePropertyKey = ''
    let urlPropertyKeys: string[] = []

    try {
      const full = await getDatabaseFull(token, databaseId)
      dataSourceId = full.dataSourceId
      name = full.name
      icon = full.icon
      titlePropertyKey = full.titlePropertyKey
      urlPropertyKeys = full.urlPropertyKeys
      loadedMetadata = true
    } catch {
      try {
        const sources = await searchDataSources(token, true)
        const match = sources.find((s) => s.id === databaseId)
        if (match?.name) {
          name = match.name
        }
      } catch {
        // ignore fallback errors
      }
    }

    let templates: Template[] = []
    try {
      templates = await getTemplatesForDataSource(token, dataSourceId, false, forceRefresh)
    } catch {
      templates = []
    }
    const uniqueTemplates = Array.from(new Map(templates.map((t) => [t.id, t])).values())

    const cached: CachedSelectedDb = {
      id: databaseId,
      dataSourceId,
      name,
      icon,
      titlePropertyKey,
      urlPropertyKeys,
      templates: uniqueTemplates,
    }
    return { data: cached, cacheable: loadedMetadata }
  } catch {
    let fallbackName = 'Untitled'
    try {
      const sources = await searchDataSources(token, true)
      fallbackName = sources.find((s) => s.id === databaseId)?.name || fallbackName
    } catch {
      // ignore fallback errors
    }

    const cached: CachedSelectedDb = {
      id: databaseId,
      dataSourceId: databaseId,
      name: fallbackName,
      icon: null,
      titlePropertyKey: '',
      urlPropertyKeys: [],
      templates: [],
    }
    console.warn('[Notion] Using fallback data source info', {
      id: databaseId,
      name: cached.name,
    })
    return { data: cached, cacheable: false }
  }
}

export async function clearSelectedDbCaches(ids: string[]): Promise<void> {
  const normalized = normalizeDatabaseIds(ids)
  if (normalized.length === 0) return

  const cacheIds = new Set(normalized)
  for (const id of normalized) {
    const cached = selectedDbCache.get(id)
    if (cached) cacheIds.add(cached.data.dataSourceId)
    selectedDbCache.delete(id)
  }
  for (const id of cacheIds) {
    cacheInvalidationVersions.set(id, getCacheInvalidationVersion(id) + 1)
  }
  for (const cacheKey of templatesCache.keys()) {
    if ([...cacheIds].some((id) => cacheKey.endsWith(`:${id}`))) {
      templatesCache.delete(cacheKey)
    }
  }
  for (const cacheKey of metaCache.keys()) {
    if ([...cacheIds].some((id) => cacheKey.endsWith(`:${id}`))) {
      metaCache.delete(cacheKey)
    }
  }
  const keysToRemove = normalized.map((id) => `${SELECTED_DB_CACHE_KEY_PREFIX}${id}`)
  await new Promise<void>((resolve) => {
    chrome.storage.local.remove(keysToRemove, () => resolve())
  })
}

export async function getCachedSelectedDb(
  token: string,
  databaseId: string,
  forceRefresh = false
): Promise<CachedSelectedDb | null> {
  const cacheVersion = getCacheInvalidationVersion(databaseId)
  const identity = await getTokenCacheIdentity()
  const isCurrentToken = identity.token === token

  if (!forceRefresh && isCurrentToken) {
    const memoryCached = selectedDbCache.get(databaseId)
    if (
      memoryCached?.scope === identity.scope &&
      Date.now() - memoryCached.ts <= META_CACHE_TTL_MS
    ) {
      return memoryCached.data
    }

    const stored = await readSelectedDbFromStorage(databaseId)
    if (
      cacheVersion === getCacheInvalidationVersion(databaseId) &&
      stored?.scope === identity.scope
    ) {
      selectedDbCache.set(databaseId, stored)
      return stored.data
    }
  }

  const result = await fetchAndCacheSelectedDb(token, databaseId, forceRefresh)
  if (!result) return null

  const { data, cacheable } = result
  if (!cacheable || !isCurrentToken || cacheVersion !== getCacheInvalidationVersion(databaseId)) {
    return data
  }

  const currentIdentity = await getTokenCacheIdentity()
  if (
    currentIdentity.token !== token ||
    currentIdentity.scope !== identity.scope ||
    cacheVersion !== getCacheInvalidationVersion(databaseId)
  ) {
    return data
  }

  const entry = { scope: identity.scope, ts: Date.now(), data }
  selectedDbCache.set(databaseId, entry)
  await new Promise<void>((resolve) => {
    chrome.storage.local.set({ [`${SELECTED_DB_CACHE_KEY_PREFIX}${databaseId}`]: entry }, () =>
      resolve()
    )
  })
  return data
}

async function getDatabaseInfo(
  token: string,
  databaseId: string,
  forceRefresh = false
): Promise<DatabaseInfo | null> {
  const cached = forceRefresh
    ? await getCachedSelectedDb(token, databaseId, true)
    : await getCachedSelectedDb(token, databaseId)

  if (!cached) return null
  return {
    id: cached.id,
    name: cached.name,
    icon: cached.icon,
    urlPropertyKeys: cached.urlPropertyKeys || [],
    templates: cached.templates,
  }
}

export async function getAllDatabaseInfos(
  token: string,
  forceRefresh = false
): Promise<DatabaseInfo[]> {
  let orderedIds = await getOrderedDataSourceIds(token, forceRefresh)
  let sources = []

  if (orderedIds.length === 0) {
    sources = await searchDataSources(token, true)
    const fallbackIds = normalizeDatabaseIds(sources.map((source) => source.id))
    if (fallbackIds.length > 0) {
      await setDataSourceOrder(fallbackIds)
      await setActiveDataSourceIds(fallbackIds, false)
      orderedIds = fallbackIds
    }
  }

  const infos = await Promise.all(orderedIds.map((id) => getDatabaseInfo(token, id, forceRefresh)))
  const resolved = infos.filter((info): info is DatabaseInfo => Boolean(info))
  if (resolved.length > 0) return resolved

  if (orderedIds.length === 0) return []

  if (sources.length === 0) {
    sources = await searchDataSources(token, forceRefresh)
  }
  const nameMap = new Map(sources.map((source) => [source.id, source.name]))

  const templatesById = await Promise.all(
    orderedIds.map(async (id) => {
      try {
        return await getTemplatesForDataSource(token, id, false)
      } catch {
        return []
      }
    })
  )

  return orderedIds.map((id, index) => ({
    id,
    name: nameMap.get(id) || 'Untitled',
    icon: null,
    urlPropertyKeys: [],
    templates: templatesById[index] || [],
  }))
}

export function getTemplateOrder(databaseId: string): Promise<string[]> {
  return new Promise((resolve) => {
    chrome.storage.sync.get([`${TEMPLATE_ORDER_KEY}_${databaseId}`], (r) => {
      resolve((r[`${TEMPLATE_ORDER_KEY}_${databaseId}`] as string[]) || [])
    })
  })
}

export function setTemplateOrder(databaseId: string, order: string[]): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.sync.set({ [`${TEMPLATE_ORDER_KEY}_${databaseId}`]: order }, () => resolve())
  })
}

export function sortTemplatesByOrder(
  templates: Array<{ id: string; name: string; icon?: NotionIcon }>,
  order: string[]
): Array<{ id: string; name: string; icon?: NotionIcon }> {
  if (order.length === 0) {
    return templates
  }

  const orderIndex = new Map(order.map((id, index) => [id, index]))
  return [...templates].sort((a, b) => {
    const indexA = orderIndex.get(a.id)
    const indexB = orderIndex.get(b.id)
    const rankA = typeof indexA === 'number' ? indexA : Number.MAX_SAFE_INTEGER
    const rankB = typeof indexB === 'number' ? indexB : Number.MAX_SAFE_INTEGER
    return rankA - rankB
  })
}
