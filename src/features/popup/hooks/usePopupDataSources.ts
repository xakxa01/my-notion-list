import { useCallback, useRef, useState } from 'react'
import type { DataSourceInfo } from '@/features/popup/types'
import { sendPopupMessage } from '@/features/popup/runtime'

type UsePopupDataSourcesOptions = {
  token: string | null
  onMessage: (message: string | null) => void
}

export function usePopupDataSources({ token, onMessage }: UsePopupDataSourcesOptions) {
  const [dataSources, setDataSources] = useState<DataSourceInfo[]>([])
  const [loadingSources, setLoadingSources] = useState(false)
  const [syncingNow, setSyncingNow] = useState(false)
  const [loadVersion, setLoadVersion] = useState(0)
  const loadInFlight = useRef(false)
  const lastLoadTs = useRef(0)

  const loadDataSources = useCallback(
    (forceRefresh = false, tokenOverride?: string | null) => {
      const effectiveToken = tokenOverride ?? token
      if (!effectiveToken) {
        setLoadVersion((previous) => previous + 1)
        setDataSources([])
        setSyncingNow(false)
        return
      }

      const now = Date.now()
      if (!forceRefresh) {
        if (loadInFlight.current) return
        if (now - lastLoadTs.current < 1000) return
      }
      loadInFlight.current = true
      lastLoadTs.current = now
      setLoadVersion((previous) => previous + 1)

      setLoadingSources(true)
      const timeoutId = window.setTimeout(() => {
        setLoadingSources(false)
        setSyncingNow(false)
        onMessage('Could not load data sources. Please refresh access in Settings.')
        loadInFlight.current = false
      }, 20000)

      sendPopupMessage(
        { type: 'GET_ALL_DATABASE_INFOS', forceRefresh, token: effectiveToken },
        (response: unknown) => {
          loadInFlight.current = false
          window.clearTimeout(timeoutId)
          const raw = (response as { databases?: DataSourceInfo[] })?.databases ?? []
          if (raw.length === 0) {
            sendPopupMessage({ type: 'GET_DATABASES' }, (fallbackResponse: unknown) => {
              const fallbackRaw =
                (fallbackResponse as { databases?: Array<{ id: string; name: string }> })
                  ?.databases ?? []
              const fallback = fallbackRaw.map((database) => ({
                id: database.id,
                name: database.name,
                icon: null,
                urlPropertyKeys: [],
                templates: [],
              }))
              setDataSources(fallback)
              if (fallback.length > 0) onMessage(null)
              setLoadingSources(false)
              if (forceRefresh) setSyncingNow(false)
            })
            return
          }

          setDataSources(raw)
          onMessage(null)
          setLoadingSources(false)
          if (forceRefresh) setSyncingNow(false)
        }
      )
    },
    [onMessage, token]
  )

  return {
    dataSources,
    setDataSources,
    loadingSources,
    setLoadingSources,
    syncingNow,
    setSyncingNow,
    loadVersion,
    loadDataSources,
  }
}
