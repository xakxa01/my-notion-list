import {
  LINK_SAVE_DEFAULT_URL_PROPERTY_KEY_PREFIX,
  LINK_SAVE_MODE_KEY,
} from '../../shared/constants'
import { getCachedSelectedDb } from '../notion-data/database-cache'
import {
  getDataSourceUrlPropertyKeys,
  notionFetch,
  searchDataSources,
} from '../notion-data/service'
import { createPageWithOptionalUrl } from '../notion-data/page-writer'
import {
  clearPendingLinkRequest,
  getPendingLinkRequest,
} from './session'
import type { BackgroundMessageHandler } from '../../app/router'

type LinkSaveHandlerDeps = {
  getToken: () => Promise<string | null>
}

export function createLinkSaveMessageHandler({
  getToken,
}: LinkSaveHandlerDeps): BackgroundMessageHandler {
  return (message, sendResponse) => {
    if (message.type === 'GET_LINK_SAVE_SETTINGS') {
      chrome.storage.sync.get([LINK_SAVE_MODE_KEY], (result) => {
        const mode = String(result[LINK_SAVE_MODE_KEY] || 'off')
        sendResponse({
          mode: mode === 'auto' || mode === 'ask' || mode === 'off' ? mode : 'off',
        })
      })
      return true
    }

    if (message.type === 'SET_LINK_SAVE_SETTINGS' && typeof message.mode === 'string') {
      const mode = String(message.mode)
      const nextMode = mode === 'auto' || mode === 'ask' || mode === 'off' ? mode : 'off'
      chrome.storage.sync.set({ [LINK_SAVE_MODE_KEY]: nextMode }, () => sendResponse({ ok: true }))
      return true
    }

    if (message.type === 'GET_DATA_SOURCES_WITH_URL_PROPERTIES') {
      getToken()
        .then(async (token) => {
          if (!token) return sendResponse({ databases: [] })

          const databases = await searchDataSources(token)
          const uniqueDatabases = Array.from(
            new Map(databases.map((database) => [database.id, database])).values()
          )

          const results: Array<{ id: string; name: string; urlProperties: string[] }> = []
          const batchSize = 4

          for (let index = 0; index < uniqueDatabases.length; index += batchSize) {
            const batch = uniqueDatabases.slice(index, index + batchSize)
            const batchResults = await Promise.all(
              batch.map(async (database) => ({
                id: database.id,
                name: database.name,
                urlProperties: await getDataSourceUrlPropertyKeys(token, database.id),
              }))
            )
            results.push(...batchResults)
          }

          sendResponse({ databases: results })
        })
        .catch(() => sendResponse({ databases: [] }))
      return true
    }

    if (
      message.type === 'SET_DEFAULT_URL_PROPERTY' &&
      typeof message.databaseId === 'string'
    ) {
      const databaseId = String(message.databaseId)
      const propertyKey = typeof message.propertyKey === 'string' ? message.propertyKey.trim() : ''
      const storageKey = `${LINK_SAVE_DEFAULT_URL_PROPERTY_KEY_PREFIX}${databaseId}`
      chrome.storage.sync.set({ [storageKey]: propertyKey }, () => sendResponse({ ok: true }))
      return true
    }

    if (message.type === 'GET_PENDING_LINK_SAVE_REQUEST') {
      getPendingLinkRequest().then((request) => sendResponse({ request }))
      return true
    }

    if (message.type === 'CANCEL_LINK_SAVE_REQUEST') {
      clearPendingLinkRequest().then(() => sendResponse({ ok: true }))
      return true
    }

    if (message.type === 'CONFIRM_LINK_SAVE_REQUEST') {
      const requestId = typeof message.requestId === 'string' ? message.requestId : ''
      const propertyKey = typeof message.propertyKey === 'string' ? message.propertyKey.trim() : ''
      const shouldSaveLink = propertyKey.length > 0

      getPendingLinkRequest()
        .then(async (request) => {
          if (!request || request.id !== requestId) {
            await clearPendingLinkRequest()
            return sendResponse({ ok: false })
          }

          const token = await getToken()
          if (!token) {
            await clearPendingLinkRequest()
            return sendResponse({ ok: false })
          }

          const cachedDatabase = await getCachedSelectedDb(token, request.databaseId)
          if (!cachedDatabase) {
            await clearPendingLinkRequest()
            return sendResponse({ ok: false })
          }

          const selectedProperty = shouldSaveLink
            ? propertyKey && request.urlProperties.includes(propertyKey)
              ? propertyKey
              : request.defaultUrlProperty
            : null

          await createPageWithOptionalUrl(
            token,
            cachedDatabase.dataSourceId,
            cachedDatabase.titlePropertyKey,
            request.selectionText,
            request.templateId,
            selectedProperty && request.pageUrl ? selectedProperty : null,
            selectedProperty && request.pageUrl ? request.pageUrl : null,
            { notionFetch }
          )

          if (selectedProperty) {
            const storageKey = `${LINK_SAVE_DEFAULT_URL_PROPERTY_KEY_PREFIX}${request.databaseId}`
            chrome.storage.sync.set({ [storageKey]: selectedProperty }, () => {})
          }

          await clearPendingLinkRequest()
          sendResponse({ ok: true })
        })
        .catch(async () => {
          await clearPendingLinkRequest()
          sendResponse({ ok: false })
        })
      return true
    }

    return false
  }
}
