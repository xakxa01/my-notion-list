import { useCallback, useEffect, useMemo, useState } from 'react'
import { resolvePromptBadgeColors } from '@/features/link-prompt/lib/promptColors'
import { useThemeMode } from '@/shared/theme/hooks/useThemeMode'
import type {
  ConfirmResponse,
  LinkPromptViewActions,
  LinkPromptViewState,
  PendingResponse,
} from '@/features/link-prompt/types'

type LinkPromptController = {
  state: LinkPromptViewState
  actions: LinkPromptViewActions
}

export function useLinkPrompt(
  onRequestClose: (cancel: boolean) => void
): LinkPromptController {
  const { themeMode } = useThemeMode({ applyToDocument: false })
  const [loading, setLoading] = useState(true)
  const [request, setRequest] = useState<LinkPromptViewState['request']>(null)
  const [selectedProperty, setSelectedProperty] = useState('')
  const [selectionText, setSelectionText] = useState('')
  const [pageUrl, setPageUrl] = useState('')
  const [saving, setSaving] = useState<LinkPromptViewState['saving']>(null)
  const [error, setError] = useState<string | null>(null)
  const [minimized, setMinimized] = useState(false)

  useEffect(() => {
    chrome.runtime.sendMessage({ type: 'GET_PENDING_LINK_SAVE_REQUEST' }, (response) => {
      const nextRequest = (response as PendingResponse | undefined)?.request ?? null
      if (!nextRequest) {
        onRequestClose(false)
        return
      }

      setRequest(nextRequest)
      setSelectedProperty(nextRequest.defaultUrlProperty || nextRequest.urlProperties?.[0] || '')
      setSelectionText(nextRequest.selectionText || '')
      setPageUrl(nextRequest.pageUrl || '')
      setLoading(false)
    })
  }, [onRequestClose])

  const urlProperties = useMemo(
    () => (Array.isArray(request?.urlProperties) ? request.urlProperties : []),
    [request?.urlProperties]
  )

  const templateColors = useMemo(
    () => resolvePromptBadgeColors(request?.templateColor),
    [request?.templateColor]
  )

  const close = useCallback(() => onRequestClose(true), [onRequestClose])
  const minimize = useCallback(() => setMinimized(true), [])
  const restore = useCallback(() => setMinimized(false), [])

  const persist = useCallback(
    (withLink: boolean) => {
      if (!request) return

      setSaving(withLink ? 'with' : 'without')
      setError(null)

      chrome.runtime.sendMessage(
        {
          type: 'CONFIRM_LINK_SAVE_REQUEST',
          requestId: request.id,
          propertyKey: withLink ? selectedProperty : '',
        },
        (response) => {
          if (!(response as ConfirmResponse | undefined)?.ok) {
            setSaving(null)
            setError('Could not save the link. Try again.')
            return
          }

          onRequestClose(false)
        }
      )
    },
    [onRequestClose, request, selectedProperty]
  )

  return {
    state: {
      loading,
      request,
      selectedProperty,
      selectionText,
      pageUrl,
      saving,
      error,
      minimized,
      urlProperties,
      templateColors,
      themeMode,
    },
    actions: {
      close,
      minimize,
      restore,
      setSelectedProperty,
      setSelectionText,
      setPageUrl,
      saveWithLink: () => persist(true),
      saveWithoutLink: () => persist(false),
    },
  }
}
