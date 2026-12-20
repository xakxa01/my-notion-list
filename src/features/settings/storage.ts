import type { LinkSaveMode } from '@/features/settings/types'

type StorageChange = {
  newValue?: unknown
}

export function shouldCloseSettingsPage(
  changes: Record<string, StorageChange>,
  areaName: string
): boolean {
  if (areaName !== 'local') return false

  const tokenChange = changes['notion_token']
  return Boolean(tokenChange && !tokenChange.newValue)
}

export function normalizeLinkSaveMode(value: unknown): LinkSaveMode {
  return value === 'auto' || value === 'ask' || value === 'off' ? value : 'off'
}
