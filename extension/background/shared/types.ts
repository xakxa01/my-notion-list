import type { NotionIcon } from '@shared/notion/types'

export type { NotionIcon } from '@shared/notion/types'

export type CachedSelectedDb = {
  id: string
  dataSourceId: string
  name: string
  icon: NotionIcon
  titlePropertyKey: string
  urlPropertyKeys: string[]
  templates: Array<{ id: string; name: string; icon?: NotionIcon; color?: string | null }>
}
