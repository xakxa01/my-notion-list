import { useCallback, useEffect, useState } from 'react'
import { applyThemeModeToDocument, getStoredThemeMode, setStoredThemeMode } from '@/shared/theme/storage'
import { DEFAULT_THEME_MODE } from '@/shared/theme/constants'
import type { ThemeMode } from '@/shared/theme/types'

type UseThemeModeOptions = {
  applyToDocument?: boolean
}

export function useThemeMode(options: UseThemeModeOptions = {}) {
  const { applyToDocument = true } = options
  const [themeMode, setThemeModeState] = useState<ThemeMode>(DEFAULT_THEME_MODE)

  useEffect(() => {
    getStoredThemeMode(setThemeModeState)
  }, [])

  useEffect(() => {
    if (!applyToDocument) return
    applyThemeModeToDocument(themeMode)
  }, [applyToDocument, themeMode])

  useEffect(() => {
    const listener = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string
    ) => {
      if (areaName !== 'sync' && areaName !== 'local') return
      if (!changes['ui_theme_mode']) return
      const nextValue = changes['ui_theme_mode'].newValue
      setThemeModeState(nextValue === 'dark' ? 'dark' : 'light')
    }

    chrome.storage.onChanged?.addListener(listener)
    return () => chrome.storage.onChanged?.removeListener(listener)
  }, [])

  const setThemeMode = useCallback((mode: ThemeMode, onPersisted?: () => void) => {
    setThemeModeState(mode)
    setStoredThemeMode(mode, onPersisted)
  }, [])

  const toggleTheme = useCallback(() => {
    setThemeMode(themeMode === 'dark' ? 'light' : 'dark')
  }, [setThemeMode, themeMode])

  return {
    themeMode,
    isDark: themeMode === 'dark',
    setThemeMode,
    toggleTheme,
  }
}
