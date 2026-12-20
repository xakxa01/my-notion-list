export type NotionIcon =
  | { type: 'emoji'; emoji: string }
  | { type: 'file'; file: { url: string } }
  | { type: 'icon'; icon: { name: string; color?: string } }
  | null

export type CachedSelectedDb = {
  id: string
  dataSourceId: string
  name: string
  icon: NotionIcon
  titlePropertyKey: string
  urlPropertyKeys: string[]
  templates: Array<{ id: string; name: string; icon?: NotionIcon; color?: string | null }>
}
