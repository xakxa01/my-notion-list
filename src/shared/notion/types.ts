export type NotionIcon =
  | { type: 'emoji'; emoji: string }
  | { type: 'file'; file: { url: string } }
  | null
