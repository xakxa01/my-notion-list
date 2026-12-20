import { useEffect, useMemo, useRef, useState } from 'react'
import type { DataSourceInfo } from '@/features/popup/types'
import { getPopupRuntimeError, sendPopupMessage, subscribeToPopupStorageChanges } from '@/features/popup/runtime'
import { usePopupDataSources } from './usePopupDataSources'
import { usePopupTemplateLoader } from './usePopupTemplateLoader'

export type PopupController = ReturnType<typeof usePopupController>

export function usePopupController() {
  const [token, setTokenState] = useState<string | null>(null)
  const [oauthLoading, setOauthLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const [currentIndex, setCurrentIndex] = useState(0)

  const [templatesOrder, setTemplatesOrder] = useState<string[]>([])
  const [draggedTemplate, setDraggedTemplate] = useState<string | null>(null)
  const [pendingTemplateOrder, setPendingTemplateOrder] = useState<string[] | null>(null)
  const [draggedDataSource, setDraggedDataSource] = useState<string | null>(null)
  const [pendingDataSourceOrder, setPendingDataSourceOrder] = useState<string[] | null>(null)
  const [showDataSourceOrder, setShowDataSourceOrder] = useState(false)
  const templateOrderCommitTimer = useRef<number | null>(null)
  const templateDragActive = useRef(false)
  const dataSourceOrderCommitTimer = useRef<number | null>(null)
  const dataSourceDragActive = useRef(false)
  const suppressStorageRefreshUntil = useRef(0)
  const {
    dataSources,
    setDataSources,
    loadingSources,
    setLoadingSources,
    syncingNow,
    setSyncingNow,
    loadVersion,
    loadDataSources,
  } = usePopupDataSources({ token, onMessage: setMessage })

  const currentDataSource = useMemo(
    () =>
      dataSources.length > 0 ? dataSources[Math.min(currentIndex, dataSources.length - 1)] : null,
    [currentIndex, dataSources]
  )

  const { templatesLoading } = usePopupTemplateLoader({
    token,
    currentDataSource,
    setDataSources,
    reloadKey: loadVersion,
  })

  useEffect(() => {
    sendPopupMessage({ type: 'GET_TOKEN' }, (r: unknown) => {
      const t = (r as { token?: string | null })?.token ?? null
      setTokenState(t)
    })
  }, [])

  useEffect(() => {
    loadDataSources()
  }, [loadDataSources])

  useEffect(() => {
    if (!message) return
    const timeoutId = window.setTimeout(() => setMessage(null), 2600)
    return () => window.clearTimeout(timeoutId)
  }, [message])

  useEffect(() => {
    if (!currentDataSource?.id) {
      setTemplatesOrder([])
      return
    }

    sendPopupMessage(
      { type: 'GET_TEMPLATE_ORDER', databaseId: currentDataSource.id },
      (r: unknown) => {
        const order = (r as { order?: string[] })?.order ?? []
        setTemplatesOrder(order)
      }
    )
  }, [currentDataSource?.id])

  useEffect(() => {
    setCurrentIndex((previous) => Math.min(previous, Math.max(0, dataSources.length - 1)))
  }, [dataSources.length])

  useEffect(() => {
    const listener = (changes: Record<string, { newValue?: unknown }>, areaName: string) => {
      if (areaName === 'local' && changes['notion_token']) {
        sendPopupMessage({ type: 'GET_TOKEN' }, (r: unknown) => {
          const t = (r as { token?: string | null })?.token ?? null
          setTokenState(t)
        })
      }

      if (areaName === 'sync' && changes['notion_data_source_order']) {
        if (Date.now() < suppressStorageRefreshUntil.current) return
        loadDataSources()
      }

      if (areaName === 'sync' && changes['notion_active_data_source_ids']) {
        if (Date.now() < suppressStorageRefreshUntil.current) return
        loadDataSources()
      }
    }

    return subscribeToPopupStorageChanges(listener)
  }, [loadDataSources])

  const handleDisconnect = () => {
    setMessage(null)

    sendPopupMessage({ type: 'SIGN_OUT' }, (r: unknown) => {
      if ((r as { ok?: boolean })?.ok) {
        setTokenState(null)
        setMessage('Signed out.')
      }
    })
  }

  const handleOAuthLogin = () => {
    setOauthLoading(true)
    setMessage(null)

    let settled = false
    const timeoutId = window.setTimeout(() => {
      if (settled) return
      settled = true
      setOauthLoading(false)
      setMessage('Sign-in timed out. Check the extension service worker and try again.')
    }, 240_000)

    const finish = () => {
      if (settled) return false
      settled = true
      window.clearTimeout(timeoutId)
      setOauthLoading(false)
      return true
    }

    try {
      sendPopupMessage({ type: 'START_OAUTH' }, (r: unknown) => {
        if (!finish()) return
        const runtimeError = getPopupRuntimeError()
        if (runtimeError) {
          setMessage(`Could not start Notion sign-in: ${runtimeError}`)
          return
        }

        const res = r as { ok?: boolean; error?: string }
        if (res?.ok) {
          sendPopupMessage({ type: 'GET_TOKEN' }, (tokenRes: unknown) => {
            const tokenRuntimeError = getPopupRuntimeError()
            if (tokenRuntimeError) {
              setMessage(
                `Sign-in succeeded, but the token could not be loaded: ${tokenRuntimeError}`
              )
              return
            }
            const t = (tokenRes as { token?: string | null })?.token ?? null
            setTokenState(t)
            setTimeout(() => loadDataSources(true, t), 200)
          })
        } else {
          setMessage(res?.error || 'Could not sign in with Notion.')
        }
      })
    } catch (error) {
      if (!finish()) return
      const message = error instanceof Error ? error.message : String(error)
      setMessage(`Could not start Notion sign-in: ${message}`)
    }
  }

  const handleHardSync = () => {
    setSyncingNow(true)
    setLoadingSources(true)
    sendPopupMessage({ type: 'HARD_SYNC' }, (r: unknown) => {
      const ok = Boolean((r as { ok?: boolean })?.ok)
      if (!ok) {
        setLoadingSources(false)
        setSyncingNow(false)
        setMessage('Could not sync now.')
        return
      }
      loadDataSources(true)
    })
  }

  const handleReorderDataSources = (newOrder: string[]) => {
    setDataSources((prev) => {
      const byId = new Map(prev.map((item) => [item.id, item]))
      return newOrder
        .map((id) => byId.get(id))
        .filter((item): item is DataSourceInfo => Boolean(item))
    })
    setPendingDataSourceOrder(newOrder)
  }

  const persistDataSourceOrder = () => {
    if (!pendingDataSourceOrder) return
    suppressStorageRefreshUntil.current = Date.now() + 2500
    sendPopupMessage(
      { type: 'SET_DATA_SOURCE_ORDER', order: pendingDataSourceOrder },
      () => {}
    )
    setPendingDataSourceOrder(null)
  }

  const schedulePersistDataSourceOrder = () => {
    if (dataSourceOrderCommitTimer.current) {
      window.clearTimeout(dataSourceOrderCommitTimer.current)
    }
    dataSourceOrderCommitTimer.current = window.setTimeout(() => {
      persistDataSourceOrder()
      dataSourceOrderCommitTimer.current = null
    }, 2000)
  }

  const persistTemplateOrder = () => {
    if (!pendingTemplateOrder || !currentDataSource) return
    sendPopupMessage(
      { type: 'SET_TEMPLATE_ORDER', databaseId: currentDataSource.id, order: pendingTemplateOrder },
      () => {}
    )
    setPendingTemplateOrder(null)
  }

  const schedulePersistTemplateOrder = () => {
    if (templateOrderCommitTimer.current) {
      window.clearTimeout(templateOrderCommitTimer.current)
    }
    templateOrderCommitTimer.current = window.setTimeout(() => {
      persistTemplateOrder()
      templateOrderCommitTimer.current = null
    }, 350)
  }

  const sortedTemplates = useMemo(() => {
    if (!currentDataSource) return []

    const orderIndex = new Map(templatesOrder.map((id, index) => [id, index]))
    return [...currentDataSource.templates].sort((a, b) => {
      const indexA = orderIndex.get(a.id)
      const indexB = orderIndex.get(b.id)
      const rankA = typeof indexA === 'number' ? indexA : Number.MAX_SAFE_INTEGER
      const rankB = typeof indexB === 'number' ? indexB : Number.MAX_SAFE_INTEGER
      return rankA - rankB
    })
  }, [currentDataSource, templatesOrder])

  const hasMultipleDataSources = Boolean(token) && dataSources.length > 1
  const hasSingleDataSource = Boolean(token) && dataSources.length === 1
  const showSyncInTopBar =
    Boolean(token) && !loadingSources && !templatesLoading && hasMultipleDataSources
  const showSourceControls =
    Boolean(token) && !loadingSources && !templatesLoading && hasMultipleDataSources

  return {
    message,
    loadingSources,
    templatesLoading,
    token,
    dataSources,
    hasMultipleDataSources,
    hasSingleDataSource,
    showDataSourceOrder,
    sortedTemplates,

    topBar: {
      token,
      hasMultipleDataSources,
      showSyncInTopBar,
      showSourceControls,
      syncingNow,
      showDataSourceOrder,
    },
    topBarActions: {
      openSettings: () => sendPopupMessage({ type: 'OPEN_OPTIONS' }, () => {}),
      disconnect: handleDisconnect,
      hardSync: handleHardSync,
      prevSource: () => setCurrentIndex((i) => (i - 1 + dataSources.length) % dataSources.length),
      nextSource: () => setCurrentIndex((i) => (i + 1) % dataSources.length),
      toggleDataSourceOrder: () => setShowDataSourceOrder((v) => !v),
    },

    auth: {
      oauthLoading,
    },
    authActions: {
      oauthLogin: handleOAuthLogin,
    },

    order: {
      dataSources,
      draggedId: draggedDataSource,
    },
    orderActions: {
      dragStart: (id: string) => {
        dataSourceDragActive.current = true
        setDraggedDataSource(id)
      },
      dragEnd: () => {
        if (!dataSourceDragActive.current) return
        dataSourceDragActive.current = false
        setDraggedDataSource(null)
        schedulePersistDataSourceOrder()
      },
      dragOver: (targetId: string, targetIndex: number) => {
        if (!dataSourceDragActive.current) return
        if (!draggedDataSource || draggedDataSource === targetId) return
        const draggedIndex = dataSources.findIndex((s) => s.id === draggedDataSource)
        if (draggedIndex === -1) return
        const newOrder = dataSources.map((s) => s.id)
        const [moved] = newOrder.splice(draggedIndex, 1)
        newOrder.splice(targetIndex, 0, moved)
        handleReorderDataSources(newOrder)
      },
    },

    templates: {
      currentDataSource,
      sortedTemplates,
      hasSingleDataSource,
      syncingNow,
      draggedTemplate,
    },
    templateActions: {
      hardSync: handleHardSync,
      dragStart: (id: string) => {
        templateDragActive.current = true
        setDraggedTemplate(id)
      },
      dragEnd: () => {
        if (!templateDragActive.current) return
        templateDragActive.current = false
        setDraggedTemplate(null)
        schedulePersistTemplateOrder()
      },
      dragOver: (targetId: string, targetIndex: number) => {
        if (!templateDragActive.current) return
        if (!draggedTemplate || draggedTemplate === targetId || !currentDataSource) return
        const draggedIndex = sortedTemplates.findIndex((t) => t.id === draggedTemplate)
        if (draggedIndex === -1) return
        const newSorted = [...sortedTemplates]
        const [moved] = newSorted.splice(draggedIndex, 1)
        newSorted.splice(targetIndex, 0, moved)
        const newOrder = newSorted.map((t) => t.id)
        setTemplatesOrder(newOrder)
        setPendingTemplateOrder(newOrder)
      },
    },
  }
}
