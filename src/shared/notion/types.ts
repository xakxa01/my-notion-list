export type NotionIcon =
  | { type: 'emoji'; emoji: string }
  | { type: 'file'; file: { url: string } }
  | { type: 'icon'; icon: { name: string; color?: string } }
  | null
