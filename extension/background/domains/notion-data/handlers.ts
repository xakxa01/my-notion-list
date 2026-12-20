import {
  getActiveDataSourceIds,
  getAllDatabaseInfos,
  getDataSourceMeta,
  getTemplatesForDataSource,
  getTemplateOrder,
  searchDataSources,
  setActiveDataSourceIds,
  setDataSourceOrder,
  setTemplateOrder,
} from './service'
import { clearSelectedDbCaches } from './database-cache'
import { normalizeDatabaseIds } from '../../shared/ids'
import type { BackgroundMessageHandler } from '../../app/router'

type NotionDataHandlerDeps = {
  getToken: () => Promise<string | null>
  refreshMenus: () => Promise<void>
}

export function createNotionDataMessageHandler({
  getToken,
  refreshMenus,
}: NotionDataHandlerDeps): BackgroundMessageHandler {
  let lastDataSourceOrderWrite: { ts: number; order: string[] } | null = null
  let dataSourceOrderWriteInFlight = false

  return (message, sendResponse) => {
    if (message.type === 'HARD_SYNC') {
      getToken()
        .then(async (token) => {
          if (!token) return sendResponse({ ok: false })
          await getAllDatabaseInfos(token, true)
          await refreshMenus()
          sendResponse({ ok: true })
        })
        .catch(() => sendResponse({ ok: false }))
      return true
    }

    if (message.type === 'GET_DATABASES') {
      getToken()
        .then((token) => {
          if (!token) return sendResponse({ databases: [] })
          return searchDataSources(token).then(async (databases) => {
            const allIds = normalizeDatabaseIds(databases.map((database) => database.id))
            const activeIds = await getActiveDataSourceIds(allIds)
            sendResponse({ databases, activeIds })
          })
        })
        .catch(() => sendResponse({ databases: [] }))
      return true
    }

    if (message.type === 'GET_DATA_SOURCE_META' && typeof message.dataSourceId === 'string') {
      const dataSourceId = String(message.dataSourceId)
      getToken()
        .then((token) => {
          if (!token) return sendResponse({ meta: null })
          return getDataSourceMeta(token, dataSourceId).then((meta) => sendResponse({ meta }))
        })
        .catch(() => sendResponse({ meta: null }))
      return true
    }

    if (message.type === 'GET_ACTIVE_DATA_SOURCE_IDS') {
      getToken()
        .then((token) => {
          if (!token) return sendResponse({ activeIds: [] })
          return searchDataSources(token).then(async (databases) => {
            const allIds = normalizeDatabaseIds(databases.map((database) => database.id))
            const activeIds = await getActiveDataSourceIds(allIds)
            sendResponse({ activeIds })
          })
        })
        .catch(() => sendResponse({ activeIds: [] }))
      return true
    }

    if (message.type === 'SET_ACTIVE_DATA_SOURCE_IDS' && Array.isArray(message.ids)) {
      const requestedIds = normalizeDatabaseIds(message.ids as string[])

      getToken()
        .then((token) => {
          if (!token) {
            return setActiveDataSourceIds(requestedIds, true).then(() => sendResponse({ ok: true }))
          }

          return searchDataSources(token).then(async (databases) => {
            const allIds = normalizeDatabaseIds(databases.map((database) => database.id))
            const allowedSet = new Set(allIds)
            const nextActive = requestedIds.filter((id) => allowedSet.has(id))
            const prevActive = await getActiveDataSourceIds(allIds)
            const nextActiveSet = new Set(nextActive)
            const disabledIds = prevActive.filter((id) => !nextActiveSet.has(id))

            await setActiveDataSourceIds(nextActive, true)
            await clearSelectedDbCaches(disabledIds)
            await refreshMenus()
            sendResponse({ ok: true, activeIds: nextActive })
          })
        })
        .catch(() => sendResponse({ ok: false }))
      return true
    }

    if (message.type === 'SET_DATA_SOURCE_ORDER' && Array.isArray(message.order)) {
      const order = normalizeDatabaseIds(message.order as string[])

      if (dataSourceOrderWriteInFlight) {
        sendResponse({ ok: true })
        return true
      }

      if (
        lastDataSourceOrderWrite &&
        JSON.stringify(lastDataSourceOrderWrite.order) === JSON.stringify(order) &&
        Date.now() - lastDataSourceOrderWrite.ts < 2000
      ) {
        sendResponse({ ok: true })
        return true
      }

      dataSourceOrderWriteInFlight = true
      setDataSourceOrder(order)
        .then(() => {
          lastDataSourceOrderWrite = { ts: Date.now(), order }
          return refreshMenus()
        })
        .then(() => sendResponse({ ok: true }))
        .finally(() => {
          dataSourceOrderWriteInFlight = false
        })
      return true
    }

    if (message.type === 'GET_ALL_DATABASE_INFOS') {
      getToken()
        .then((token) => {
          if (!token) return sendResponse({ databases: [] })
          const forceRefresh = Boolean(message.forceRefresh)
          return getAllDatabaseInfos(token, forceRefresh).then((databases) =>
            sendResponse({ databases })
          )
        })
        .catch(() => sendResponse({ databases: [] }))
      return true
    }

    if (
      message.type === 'GET_TEMPLATES_FOR_DATA_SOURCE' &&
      typeof message.dataSourceId === 'string'
    ) {
      const dataSourceId = String(message.dataSourceId)

      getToken()
        .then((token) => {
          if (!token) return sendResponse({ templates: [], meta: null })
          const includeIcons = message.includeIcons !== false
          return Promise.all([
            getTemplatesForDataSource(token, dataSourceId, includeIcons),
            getDataSourceMeta(token, dataSourceId),
          ]).then(([templates, meta]) => sendResponse({ templates, meta }))
        })
        .catch(() => sendResponse({ templates: [], meta: null }))
      return true
    }

    if (message.type === 'SET_TEMPLATE_ORDER' && typeof message.databaseId === 'string') {
      const databaseId = String(message.databaseId)
      const order = Array.isArray(message.order) ? (message.order as string[]) : []

      setTemplateOrder(databaseId, order)
        .then(() => refreshMenus())
        .then(() => sendResponse({ ok: true }))
      return true
    }

    if (message.type === 'GET_TEMPLATE_ORDER' && typeof message.databaseId === 'string') {
      getTemplateOrder(String(message.databaseId)).then((order) => sendResponse({ order }))
      return true
    }

    return false
  }
}
