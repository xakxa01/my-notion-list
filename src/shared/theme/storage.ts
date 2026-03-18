import { DEFAULT_THEME_MODE, THEME_MODE_KEY } from '@/shared/theme/constants'
import type { ThemeMode } from '@/shared/theme/types'

export function normalizeThemeMode(value: unknown): ThemeMode {
  if (value === 'dark') return 'dark'
  if (value === 'light') return 'light'
  return DEFAULT_THEME_MODE
}

export function getStoredThemeMode(callback: (mode: ThemeMode) => void) {
  chrome.storage.local.get([THEME_MODE_KEY], (localResult) => {
    const localMode = normalizeThemeMode(localResult[THEME_MODE_KEY])
    if (localResult[THEME_MODE_KEY] === 'dark' || localResult[THEME_MODE_KEY] === 'light') {
      callback(localMode)
      return
    }

    chrome.storage.sync.get([THEME_MODE_KEY], (syncResult) => {
      const syncMode = normalizeThemeMode(syncResult[THEME_MODE_KEY])
      if (syncResult[THEME_MODE_KEY] === 'dark' || syncResult[THEME_MODE_KEY] === 'light') {
        chrome.storage.local.set({ [THEME_MODE_KEY]: syncMode }, () => callback(syncMode))
        return
      }

      callback(syncMode)
    })
  })
}

export function setStoredThemeMode(mode: ThemeMode, callback?: () => void) {
  chrome.storage.local.set({ [THEME_MODE_KEY]: mode }, () => {
    chrome.storage.sync.set({ [THEME_MODE_KEY]: mode }, () => callback?.())
  })
}

export function applyThemeModeToDocument(mode: ThemeMode, doc: Document = document) {
  doc.documentElement.classList.toggle('dark', mode === 'dark')
  doc.documentElement.style.colorScheme = mode
}
