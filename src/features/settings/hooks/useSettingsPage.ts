import { useCallback, useEffect, useState } from 'react'
import { LINK_SAVE_DEFAULT_URL_PROPERTY_KEY_PREFIX } from '@/features/settings/constants'
import { useThemeMode } from '@/shared/theme/hooks/useThemeMode'
import type { ThemeMode } from '@/shared/theme/types'
import type {
  DbOption,
  LinkSaveMode,
  SettingsViewActions,
  SettingsViewState,
  UrlPropertyInfo,
} from '@/features/settings/types'

type SettingsController = {
  state: SettingsViewState
  actions: SettingsViewActions
}

export function useSettingsPage(): SettingsController {
  const { themeMode, setThemeMode } = useThemeMode()
  const [databases, setDatabases] = useState<DbOption[]>([])
  const [urlPropertySources, setUrlPropertySources] = useState<UrlPropertyInfo[]>([])
  const [urlPropertyDefaults, setUrlPropertyDefaults] = useState<Record<string, string>>({})
  const [activeIds, setActiveIds] = useState<string[]>([])
  const [loadingDbs, setLoadingDbs] = useState(false)
  const [dbLoadMessage, setDbLoadMessage] = useState<string | null>(null)
  const [savingAccess, setSavingAccess] = useState(false)
  const [reconnectLoading, setReconnectLoading] = useState(false)
  const [reconnectMessage, setReconnectMessage] = useState<string | null>(null)
  const [linkSaveMode, setLinkSaveModeState] = useState<LinkSaveMode>('off')
  const [resettingStorage, setResettingStorage] = useState(false)
  const [storageMessage, setStorageMessage] = useState<string | null>(null)
  const [pendingThemeMode, setPendingThemeMode] = useState<ThemeMode | null>(null)

  const loadLinkSettings = useCallback(() => {
    chrome.runtime.sendMessage({ type: 'GET_LINK_SAVE_SETTINGS' }, (response) => {
      const rawMode = String((response as { mode?: string }).mode || 'off')
      setLinkSaveModeState(
        rawMode === 'auto' || rawMode === 'ask' || rawMode === 'off'
          ? (rawMode as LinkSaveMode)
          : 'off'
      )
    })

    chrome.runtime.sendMessage({ type: 'GET_DATA_SOURCES_WITH_URL_PROPERTIES' }, (response) => {
      const sources = ((response as { databases?: UrlPropertyInfo[] }).databases ?? []).map(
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
  }, [])

  const loadDataSources = useCallback(() => {
    setLoadingDbs(true)
    setDbLoadMessage('Loading Notion data sources...')

    chrome.runtime.sendMessage({ type: 'GET_DATABASES' }, (response) => {
      setLoadingDbs(false)

      const rawDatabases = (response as { databases?: DbOption[] })?.databases ?? []
      const nextDatabases = Array.from(new Map(rawDatabases.map((db) => [db.id, db])).values())
      const hasExplicitActiveIds = Array.isArray((response as { activeIds?: unknown }).activeIds)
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

      nextDatabases.forEach((db) => {
        if (db.icon) return

        chrome.runtime.sendMessage({ type: 'GET_DATA_SOURCE_META', dataSourceId: db.id }, (metaResponse) => {
          const meta = (metaResponse as { meta?: DbOption | null }).meta ?? null

          if (!meta?.icon && !meta?.name) return

          setDatabases((previous) =>
            previous.map((item) =>
              item.id === db.id
                ? {
                    ...item,
                    name: meta.name || item.name,
                    icon: meta.icon ?? item.icon,
                  }
                : item
            )
          )
        })
      })

      loadLinkSettings()
    })
  }, [loadLinkSettings])

  useEffect(() => {
    loadDataSources()

    const handleStorageChanged = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string
    ) => {
      if (areaName !== 'local') return
      if (!changes['notion_token']?.newValue) {
        window.close()
      }
    }

    chrome.storage.onChanged?.addListener(handleStorageChanged)
    return () => chrome.storage.onChanged?.removeListener(handleStorageChanged)
  }, [loadDataSources])

  const toggleDataSource = useCallback(
    (id: string, checked: boolean) => {
      const currentSet = new Set(activeIds)
      if (checked) currentSet.add(id)
      else currentSet.delete(id)

      const nextActiveIds = databases.map((db) => db.id).filter((dbId) => currentSet.has(dbId))
      setActiveIds(nextActiveIds)
      setSavingAccess(true)

      chrome.runtime.sendMessage({ type: 'SET_ACTIVE_DATA_SOURCE_IDS', ids: nextActiveIds }, () => {
        setSavingAccess(false)
      })
    },
    [activeIds, databases]
  )

  const reconnectNotionAccess = useCallback(() => {
    setReconnectLoading(true)
    setReconnectMessage(null)

    chrome.runtime.sendMessage({ type: 'START_OAUTH' }, (response) => {
      setReconnectLoading(false)

      if ((response as { ok?: boolean }).ok) {
        setReconnectMessage('Access updated.')
        loadDataSources()
        return
      }

      setReconnectMessage(
        (response as { error?: string }).error || 'Could not update access.'
      )
    })
  }, [loadDataSources])

  const resetStorage = useCallback(() => {
    if (
      !window.confirm(
        'This will clear all extension data and sign you out. Do you want to continue?'
      )
    ) {
      return
    }

    setResettingStorage(true)
    setStorageMessage(null)

    chrome.runtime.sendMessage({ type: 'RESET_STORAGE' }, (response) => {
      setResettingStorage(false)

      if ((response as { ok?: boolean }).ok) {
        setStorageMessage('Storage reset. Please sign in again.')
        return
      }

      setStorageMessage('Could not reset storage.')
    })
  }, [])

  const setLinkSaveMode = useCallback((mode: LinkSaveMode) => {
    setLinkSaveModeState(mode)
    chrome.runtime.sendMessage({ type: 'SET_LINK_SAVE_SETTINGS', mode }, () => {})
  }, [])

  const setDefaultUrlProperty = useCallback((databaseId: string, propertyKey: string) => {
    setUrlPropertyDefaults((previous) => ({ ...previous, [databaseId]: propertyKey }))
    chrome.runtime.sendMessage(
      { type: 'SET_DEFAULT_URL_PROPERTY', databaseId, propertyKey },
      () => {}
    )
  }, [])

  const handleThemeModeChange = useCallback((enabled: boolean) => {
    const nextMode = enabled ? 'dark' : 'light'
    setPendingThemeMode(nextMode)
  }, [])

  const cancelThemeChange = useCallback(() => {
    setPendingThemeMode(null)
  }, [])

  const confirmThemeChange = useCallback(() => {
    if (!pendingThemeMode) return

    const nextThemeMode = pendingThemeMode
    setPendingThemeMode(null)

    setThemeMode(nextThemeMode, () => {
      chrome.runtime.reload()
    })
  }, [pendingThemeMode, setThemeMode])

  return {
    state: {
      databases,
      urlPropertySources,
      urlPropertyDefaults,
      activeIds,
      loadingDbs,
      dbLoadMessage,
      savingAccess,
      reconnectLoading,
      reconnectMessage,
      linkSaveMode,
      resettingStorage,
      storageMessage,
      themeMode,
      pendingThemeMode,
      isThemeDialogOpen: pendingThemeMode !== null,
    },
    actions: {
      refreshDataSources: loadDataSources,
      reconnectNotionAccess,
      resetStorage,
      toggleDataSource,
      setLinkSaveMode,
      setDefaultUrlProperty,
      setThemeMode: handleThemeModeChange,
      cancelThemeChange,
      confirmThemeChange,
    },
  }
}
