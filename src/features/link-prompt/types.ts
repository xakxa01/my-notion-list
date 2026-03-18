import type { ThemeMode } from '@/shared/theme/types'

export type PendingLinkSaveRequest = {
  id: string
  selectionText?: string
  pageUrl?: string
  urlProperties?: string[]
  defaultUrlProperty?: string
  templateEmoji?: string
  templateName?: string
  templateColor?: string
}

export type PendingResponse = {
  request?: PendingLinkSaveRequest | null
}

export type ConfirmResponse = {
  ok?: boolean
}

export type LinkPromptMessage =
  | { type: 'SHOW_LINK_PROMPT' }
  | { type: 'CLOSE_LINK_PROMPT' }
  | { type: string }

export type PromptBadgeColors = {
  bg: string
  border: string
  text: string
}

export type LinkPromptViewState = {
  loading: boolean
  request: PendingLinkSaveRequest | null
  selectedProperty: string
  selectionText: string
  pageUrl: string
  saving: 'with' | 'without' | null
  error: string | null
  minimized: boolean
  urlProperties: string[]
  templateColors: PromptBadgeColors
  themeMode: ThemeMode
}

export type LinkPromptViewActions = {
  close: () => void
  minimize: () => void
  restore: () => void
  setSelectedProperty: (value: string) => void
  setSelectionText: (value: string) => void
  setPageUrl: (value: string) => void
  saveWithLink: () => void
  saveWithoutLink: () => void
}
