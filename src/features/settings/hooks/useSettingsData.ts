import { useCallback, useRef, useState } from 'react'
import { LINK_SAVE_DEFAULT_URL_PROPERTY_KEY_PREFIX } from '@/features/settings/constants'
import type { DbOption, LinkSaveMode, UrlPropertyInfo } from '@/features/settings/types'
import { normalizeLinkSaveMode } from '@/features/settings/storage'

type UseSettingsDataOptions = {
  onLinkSaveMode: (mode: LinkSaveMode) => void
}

export function useSettingsData({ onLinkSaveMode }: UseSettingsDataOptions) {
  const [databases, setDatabases] = useState<DbOption[]>([])
  const [urlPropertySources, setUrlPropertySources] = useState<UrlPropertyInfo[]>([])
  const [urlPropertyDefaults, setUrlPropertyDefaults] = useState<Record<string, string>>({})
  const [activeIds, setActiveIds] = useState<string[]>([])
  const [loadingDbs, setLoadingDbs] = useState(false)
  const [dbLoadMessage, setDbLoadMessage] = useState<string | null>(null)
  const [savingAccess, setSavingAccess] = useState(false)
  const settingsLoadVersion = useRef(0)
  const pendingAccessSaves = useRef(0)

  const loadLinkSettings = useCallback(() => {
    const loadVersion = ++settingsLoadVersion.current

    chrome.runtime.sendMessage({ type: 'GET_LINK_SAVE_SETTINGS' }, (response) => {
      if (loadVersion !== settingsLoadVersion.current) return
      onLinkSaveMode(normalizeLinkSaveMode((response as { mode?: unknown } | undefined)?.mode))
    })

    chrome.runtime.sendMessage({ type: 'GET_DATA_SOURCES_WITH_URL_PROPERTIES' }, (response) => {
      if (loadVersion !== settingsLoadVersion.current) return

      const sources = ((response as { databases?: UrlPropertyInfo[] } | undefined)?.databases ?? []).map(
        (item) => ({
          id: item.id,
          name: item.name,
          urlProperties: Array.isArray(item.urlProperties) ? item.urlProperties : [],
        })
      )

      setUrlPropertySources(sources)

      const storageKeys = sources.map(
        (item) => `${LINK_SAVE_DEFAULT_URL_PROPERTY_KEY_PREFIX}${item.id}`
      )

      if (storageKeys.length === 0) {
        setUrlPropertyDefaults({})
        return
      }

      chrome.storage.sync.get(storageKeys, (result) => {
        if (loadVersion !== settingsLoadVersion.current) return

        const defaults: Record<string, string> = {}

        sources.forEach((item) => {
          const key = `${LINK_SAVE_DEFAULT_URL_PROPERTY_KEY_PREFIX}${item.id}`
          const savedValue = String(result[key] || '').trim()

          if (savedValue) {
            defaults[item.id] = savedValue
            return
          }

          if (item.urlProperties.length === 1) {
            defaults[item.id] = item.urlProperties[0]
            chrome.runtime.sendMessage(
              {
                type: 'SET_DEFAULT_URL_PROPERTY',
                databaseId: item.id,
                propertyKey: item.urlProperties[0],
              },
              () => {}
            )
          }
        })

        setUrlPropertyDefaults(defaults)
      })
    })
  }, [onLinkSaveMode])

  const loadDataSources = useCallback(() => {
    setLoadingDbs(true)
    setDbLoadMessage('Loading Notion data sources...')

    chrome.runtime.sendMessage({ type: 'GET_DATABASES' }, (response) => {
      setLoadingDbs(false)

      const rawDatabases = (response as { databases?: DbOption[] })?.databases ?? []
      const nextDatabases = Array.from(new Map(rawDatabases.map((db) => [db.id, db])).values())
      const hasExplicitActiveIds = Array.isArray(
        (response as { activeIds?: unknown } | undefined)?.activeIds
      )
      const rawActiveIds = hasExplicitActiveIds
        ? ((response as { activeIds?: string[] }).activeIds ?? [])
        : nextDatabases.map((db) => db.id)

      const activeSet = new Set(rawActiveIds)
      setDatabases(nextDatabases)
      setActiveIds(nextDatabases.map((db) => db.id).filter((id) => activeSet.has(id)))
      setDbLoadMessage(
        nextDatabases.length === 0
          ? 'No accessible data sources were found for this account/token.'
          : null
      )

      nextDatabases.forEach((database) => {
        if (database.icon) return

        chrome.runtime.sendMessage(
          { type: 'GET_DATA_SOURCE_META', dataSourceId: database.id },
          (metaResponse) => {
            const meta = (metaResponse as { meta?: DbOption | null } | undefined)?.meta ?? null
            if (!meta?.icon && !meta?.name) return

            setDatabases((previous) =>
              previous.map((item) =>
                item.id === database.id
                  ? {
                      ...item,
                      name: meta.name || item.name,
                      icon: meta.icon ?? item.icon,
                    }
                  : item
              )
            )
          }
        )
      })

      loadLinkSettings()
    })
  }, [loadLinkSettings])

  const toggleDataSource = useCallback(
    (id: string, checked: boolean) => {
      const currentSet = new Set(activeIds)
      if (checked) currentSet.add(id)
      else currentSet.delete(id)

      const nextActiveIds = databases
        .map((database) => database.id)
        .filter((databaseId) => currentSet.has(databaseId))
      setActiveIds(nextActiveIds)
      pendingAccessSaves.current += 1
      setSavingAccess(true)

      chrome.runtime.sendMessage(
        { type: 'SET_ACTIVE_DATA_SOURCE_IDS', ids: nextActiveIds },
        (response: unknown) => {
          const result = response as { activeIds?: unknown } | undefined
          if (Array.isArray(result?.activeIds)) {
            setActiveIds(result.activeIds.filter((value): value is string => typeof value === 'string'))
          }
          pendingAccessSaves.current -= 1
          if (pendingAccessSaves.current === 0) setSavingAccess(false)
        }
      )
    },
    [activeIds, databases]
  )

  const setDefaultUrlProperty = useCallback((databaseId: string, propertyKey: string) => {
    settingsLoadVersion.current += 1
    setUrlPropertyDefaults((previous) => ({ ...previous, [databaseId]: propertyKey }))
    chrome.runtime.sendMessage(
      { type: 'SET_DEFAULT_URL_PROPERTY', databaseId, propertyKey },
      () => {}
    )
  }, [])

  return {
    databases,
    urlPropertySources,
    urlPropertyDefaults,
    activeIds,
    loadingDbs,
    dbLoadMessage,
    savingAccess,
    loadDataSources,
    toggleDataSource,
    setDefaultUrlProperty,
  }
}
