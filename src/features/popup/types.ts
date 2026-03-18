import type { NotionIcon } from '@/shared/notion/types'

export type TemplateInfo = { id: string; name: string; icon?: NotionIcon }

export type DataSourceInfo = {
  id: string
  name: string
  icon: NotionIcon
  urlPropertyKeys?: string[]
  templates: TemplateInfo[]
}
