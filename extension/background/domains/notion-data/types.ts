import type { NotionIcon } from '../../shared/types'

export type DataSource = { id: string; name: string; icon?: NotionIcon }
export type Template = { id: string; name: string; icon?: NotionIcon; color?: string | null }
export type DatabaseInfo = {
  id: string
  name: string
  icon: NotionIcon
  urlPropertyKeys: string[]
  templates: Template[]
}
