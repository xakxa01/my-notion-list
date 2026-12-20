import { useCallback, useEffect, useState } from 'react'
import { useThemeMode } from '@/shared/theme/hooks/useThemeMode'
import type { ThemeMode } from '@/shared/theme/types'
import type {
  LinkSaveMode,
  SettingsViewActions,
  SettingsViewState,
} from '@/features/settings/types'
import { useSettingsData } from './useSettingsData'
import { shouldCloseSettingsPage } from '@/features/settings/storage'

type SettingsController = {
  state: SettingsViewState
  actions: SettingsViewActions
}

export function useSettingsPage(): SettingsController {
  const { themeMode, setThemeMode } = useThemeMode()
  const [reconnectLoading, setReconnectLoading] = useState(false)
  const [reconnectMessage, setReconnectMessage] = useState<string | null>(null)
  const [linkSaveMode, setLinkSaveModeState] = useState<LinkSaveMode>('off')
  const [resettingStorage, setResettingStorage] = useState(false)
  const [storageMessage, setStorageMessage] = useState<string | null>(null)
  const [pendingThemeMode, setPendingThemeMode] = useState<ThemeMode | null>(null)
  const {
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
  } = useSettingsData({ onLinkSaveMode: setLinkSaveModeState })

  useEffect(() => {
    loadDataSources()

    const handleStorageChanged = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string
    ) => {
      if (shouldCloseSettingsPage(changes, areaName)) window.close()
    }

    chrome.storage.onChanged?.addListener(handleStorageChanged)
    return () => chrome.storage.onChanged?.removeListener(handleStorageChanged)
  }, [loadDataSources])

  const reconnectNotionAccess = useCallback(() => {
    setReconnectLoading(true)
    setReconnectMessage(null)

    chrome.runtime.sendMessage({ type: 'START_OAUTH' }, (response) => {
      setReconnectLoading(false)

      if ((response as { ok?: boolean } | undefined)?.ok) {
        setReconnectMessage('Access updated.')
        loadDataSources()
        return
      }

      setReconnectMessage(
        (response as { error?: string } | undefined)?.error || 'Could not update access.'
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

      if ((response as { ok?: boolean } | undefined)?.ok) {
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
