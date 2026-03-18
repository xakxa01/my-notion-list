import type { NotionIcon } from '@/shared/notion/types'

export type DbOption = {
  id: string
  name: string
  icon?: NotionIcon
}

export type LinkSaveMode = 'auto' | 'ask' | 'off'

export type UrlPropertyInfo = {
  id: string
  name: string
  urlProperties: string[]
}

export type SettingsViewState = {
  databases: DbOption[]
  urlPropertySources: UrlPropertyInfo[]
  urlPropertyDefaults: Record<string, string>
  activeIds: string[]
  loadingDbs: boolean
  dbLoadMessage: string | null
  savingAccess: boolean
  reconnectLoading: boolean
  reconnectMessage: string | null
  linkSaveMode: LinkSaveMode
  resettingStorage: boolean
  storageMessage: string | null
}

export type SettingsViewActions = {
  refreshDataSources: () => void
  reconnectNotionAccess: () => void
  resetStorage: () => void
  toggleDataSource: (id: string, checked: boolean) => void
  setLinkSaveMode: (mode: LinkSaveMode) => void
  setDefaultUrlProperty: (databaseId: string, propertyKey: string) => void
}
