import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DataSourceInfo } from '@/features/popup/types'

declare const chrome: {
  runtime: {
    lastError?: { message?: string }
    sendMessage: (msg: unknown, cb: (r: unknown) => void) => void
  }
  storage: {
    onChanged?: {
      addListener: (
        listener: (changes: Record<string, chrome.storage.StorageChange>, areaName: string) => void
      ) => void
      removeListener: (
        listener: (changes: Record<string, chrome.storage.StorageChange>, areaName: string) => void
      ) => void
    }
  }
}

export type PopupController = ReturnType<typeof usePopupController>

export function usePopupController() {
  const [token, setTokenState] = useState<string | null>(null)
  const [oauthLoading, setOauthLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const [dataSources, setDataSources] = useState<DataSourceInfo[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [loadingSources, setLoadingSources] = useState(false)
  const [syncingNow, setSyncingNow] = useState(false)

  const [templatesOrder, setTemplatesOrder] = useState<string[]>([])
  const [draggedTemplate, setDraggedTemplate] = useState<string | null>(null)
  const [pendingTemplateOrder, setPendingTemplateOrder] = useState<string[] | null>(null)
  const [draggedDataSource, setDraggedDataSource] = useState<string | null>(null)
  const [pendingDataSourceOrder, setPendingDataSourceOrder] = useState<string[] | null>(null)
  const [showDataSourceOrder, setShowDataSourceOrder] = useState(false)
  const templateFetchInFlight = useRef<Set<string>>(new Set())
  const templateIconFetchInFlight = useRef<Set<string>>(new Set())
  const [templatesLoadingIds, setTemplatesLoadingIds] = useState<Set<string>>(new Set())
  const [templateIconsLoadedIds, setTemplateIconsLoadedIds] = useState<Set<string>>(new Set())
  const templateOrderCommitTimer = useRef<number | null>(null)
  const templateDragActive = useRef(false)
  const dataSourceOrderCommitTimer = useRef<number | null>(null)
  const dataSourceDragActive = useRef(false)
  const suppressStorageRefreshUntil = useRef(0)
  const loadInFlight = useRef(false)
  const lastLoadTs = useRef(0)

  const currentDataSource = useMemo(
    () =>
      dataSources.length > 0 ? dataSources[Math.min(currentIndex, dataSources.length - 1)] : null,
    [currentIndex, dataSources]
  )

  const loadDataSources = useCallback(
    (forceRefresh = false, tokenOverride?: string | null) => {
      const effectiveToken = tokenOverride ?? token
      if (!effectiveToken) {
        setDataSources([])
        setTemplatesOrder([])
        setTemplateIconsLoadedIds(new Set())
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

      setLoadingSources(true)
      const timeoutId = window.setTimeout(() => {
        setLoadingSources(false)
        setSyncingNow(false)
        setMessage('Could not load data sources. Please refresh access in Settings.')
        loadInFlight.current = false
      }, 20000)
      chrome.runtime.sendMessage(
        { type: 'GET_ALL_DATABASE_INFOS', forceRefresh, token: effectiveToken },
        (r: unknown) => {
          loadInFlight.current = false
          window.clearTimeout(timeoutId)
          const raw = (r as { databases?: DataSourceInfo[] })?.databases ?? []
          if (raw.length === 0) {
            chrome.runtime.sendMessage({ type: 'GET_DATABASES' }, (dbRes: unknown) => {
              const fallbackRaw =
                (dbRes as { databases?: Array<{ id: string; name: string }> })?.databases ?? []
              const fallback = fallbackRaw.map((db) => ({
                id: db.id,
                name: db.name,
                icon: null,
                urlPropertyKeys: [],
                templates: [],
              }))
              setDataSources(fallback)
              setTemplateIconsLoadedIds(new Set())
              if (fallback.length > 0) {
                setMessage(null)
              }
              setCurrentIndex((prev) => Math.min(prev, Math.max(0, fallback.length - 1)))
              setLoadingSources(false)
              if (forceRefresh) {
                setSyncingNow(false)
              }
            })
            return
          }

          setDataSources(raw)
          setTemplateIconsLoadedIds(new Set())
          setMessage(null)
          setCurrentIndex((prev) => Math.min(prev, Math.max(0, raw.length - 1)))
          setLoadingSources(false)
          if (forceRefresh) {
            setSyncingNow(false)
          }
        }
      )
    },
    [token]
  )

  useEffect(() => {
    chrome.runtime.sendMessage({ type: 'GET_TOKEN' }, (r: unknown) => {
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

    chrome.runtime.sendMessage(
      { type: 'GET_TEMPLATE_ORDER', databaseId: currentDataSource.id },
      (r: unknown) => {
        const order = (r as { order?: string[] })?.order ?? []
        setTemplatesOrder(order)
      }
    )
  }, [currentDataSource?.id])

  useEffect(() => {
    if (!token) {
      templateFetchInFlight.current.clear()
      templateIconFetchInFlight.current.clear()
      setTemplatesLoadingIds(new Set())
      return
    }
    if (!currentDataSource) return

    const source = currentDataSource
    const needsTemplates = source.templates.length === 0
    const needsMeta = !source.icon
    if (!needsTemplates && !needsMeta) return
    if (templateFetchInFlight.current.has(source.id)) return

    templateFetchInFlight.current.add(source.id)
    if (needsTemplates) {
      setTemplatesLoadingIds((prev) => {
        const next = new Set(prev)
        next.add(source.id)
        return next
      })
    }
    chrome.runtime.sendMessage(
      { type: 'GET_TEMPLATES_FOR_DATA_SOURCE', dataSourceId: source.id, includeIcons: true },
      (r: unknown) => {
        const response = r as {
          templates?: DataSourceInfo['templates']
          meta?: {
            id?: string
            name?: string
            icon?: DataSourceInfo['icon']
            urlPropertyKeys?: string[]
          } | null
        }
        const templates = response?.templates ?? []
        const meta = response?.meta ?? null

        const hasTemplateUpdate = templates.length > 0
        const hasMetaUpdate = Boolean(
          meta && (meta.name || meta.icon || meta.urlPropertyKeys?.length)
        )

        if (hasTemplateUpdate || hasMetaUpdate) {
          setDataSources((prev) =>
            prev.map((item) => {
              if (item.id !== source.id) return item
              return {
                ...item,
                templates: hasTemplateUpdate ? templates : item.templates,
                name: meta?.name || item.name,
                icon: meta?.icon ?? item.icon,
                urlPropertyKeys: meta?.urlPropertyKeys ?? item.urlPropertyKeys,
              }
            })
          )
          if (hasTemplateUpdate) {
            setTemplateIconsLoadedIds((prev) => {
              const next = new Set(prev)
              next.add(source.id)
              return next
            })
          }
        }
        templateFetchInFlight.current.delete(source.id)
        if (needsTemplates) {
          setTemplatesLoadingIds((prev) => {
            const next = new Set(prev)
            next.delete(source.id)
            return next
          })
        }
      }
    )
  }, [currentDataSource, token])

  useEffect(() => {
    if (!token || !currentDataSource) return
    if (currentDataSource.templates.length === 0) return
    if (templateIconsLoadedIds.has(currentDataSource.id)) return
    const needsIcons = currentDataSource.templates.some((t) => !t.icon)
    if (!needsIcons) {
      setTemplateIconsLoadedIds((prev) => {
        if (prev.has(currentDataSource.id)) return prev
        const next = new Set(prev)
        next.add(currentDataSource.id)
        return next
      })
      return
    }
    if (templateIconFetchInFlight.current.has(currentDataSource.id)) return

    const dataSourceId = currentDataSource.id
    if (templateFetchInFlight.current.has(dataSourceId)) return
    templateIconFetchInFlight.current.add(dataSourceId)
    setTemplatesLoadingIds((prev) => {
      const next = new Set(prev)
      next.add(dataSourceId)
      return next
    })

    let settled = false
    const finishIconLoad = () => {
      if (settled) return
      settled = true
      templateIconFetchInFlight.current.delete(dataSourceId)
      setTemplateIconsLoadedIds((prev) => {
        const next = new Set(prev)
        next.add(dataSourceId)
        return next
      })
      setTemplatesLoadingIds((prev) => {
        const next = new Set(prev)
        next.delete(dataSourceId)
        return next
      })
    }
    const timeoutId = window.setTimeout(finishIconLoad, 20000)

    chrome.runtime.sendMessage(
      {
        type: 'GET_TEMPLATES_FOR_DATA_SOURCE',
        dataSourceId,
        includeIcons: true,
      },
      (r: unknown) => {
        const response = r as {
          templates?: DataSourceInfo['templates']
          meta?: {
            id?: string
            name?: string
            icon?: DataSourceInfo['icon']
            urlPropertyKeys?: string[]
          } | null
        }
        const templates = response?.templates ?? []
        const meta = response?.meta ?? null
        if (templates.length > 0 || meta?.icon || meta?.name) {
          const iconMap = new Map(templates.map((t) => [t.id, t.icon]))
          setDataSources((prev) =>
            prev.map((item) => {
              if (item.id !== dataSourceId) return item
              return {
                ...item,
                templates: item.templates.map((t) => ({
                  ...t,
                  icon: iconMap.get(t.id) ?? t.icon,
                })),
                name: meta?.name || item.name,
                icon: meta?.icon ?? item.icon,
                urlPropertyKeys: meta?.urlPropertyKeys ?? item.urlPropertyKeys,
              }
            })
          )
        }
        window.clearTimeout(timeoutId)
        finishIconLoad()
      }
    )
  }, [currentDataSource, templateIconsLoadedIds, token])

  const templateIconsLoading = Boolean(
    currentDataSource?.templates.length && !templateIconsLoadedIds.has(currentDataSource.id)
  )
  const templatesLoading = Boolean(
    (currentDataSource?.id && templatesLoadingIds.has(currentDataSource.id)) || templateIconsLoading
  )

  useEffect(() => {
    const listener = (changes: Record<string, chrome.storage.StorageChange>, areaName: string) => {
      if (areaName === 'local' && changes['notion_token']) {
        chrome.runtime.sendMessage({ type: 'GET_TOKEN' }, (r: unknown) => {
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

    chrome.storage.onChanged?.addListener(listener)
    return () => chrome.storage.onChanged?.removeListener(listener)
  }, [loadDataSources])

  const handleDisconnect = () => {
    setMessage(null)

    chrome.runtime.sendMessage({ type: 'SIGN_OUT' }, (r: unknown) => {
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
      chrome.runtime.sendMessage({ type: 'START_OAUTH' }, (r: unknown) => {
        if (!finish()) return
        const runtimeError = chrome.runtime.lastError?.message
        if (runtimeError) {
          setMessage(`Could not start Notion sign-in: ${runtimeError}`)
          return
        }

        const res = r as { ok?: boolean; error?: string }
        if (res?.ok) {
          chrome.runtime.sendMessage({ type: 'GET_TOKEN' }, (tokenRes: unknown) => {
            const tokenRuntimeError = chrome.runtime.lastError?.message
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
    chrome.runtime.sendMessage({ type: 'HARD_SYNC' }, (r: unknown) => {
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
    chrome.runtime.sendMessage(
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
    chrome.runtime.sendMessage(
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
      openSettings: () => chrome.runtime.sendMessage({ type: 'OPEN_OPTIONS' }, () => {}),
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
