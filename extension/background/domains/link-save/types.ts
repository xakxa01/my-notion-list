export type PendingLinkSaveRequest = {
  id: string
  databaseId: string
  templateId: string
  templateName: string
  templateEmoji: string
  templateColor: string | null
  selectionText: string
  pageUrl: string
  urlProperties: string[]
  defaultUrlProperty: string | null
  createdAt: number
}
