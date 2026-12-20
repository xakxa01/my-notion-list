import { useEffect, useRef, useState } from 'react'
import type { DataSourceInfo } from '@/features/popup/types'
import { sendPopupMessage } from '@/features/popup/runtime'
import { createRequestEpoch } from '@/features/popup/request-epoch'

type UsePopupTemplateLoaderOptions = {
  token: string | null
  currentDataSource: DataSourceInfo | null
  reloadKey: number
  setDataSources: (
    update: (dataSources: DataSourceInfo[]) => DataSourceInfo[]
  ) => void
}

export function usePopupTemplateLoader({
  token,
  currentDataSource,
  setDataSources,
  reloadKey,
}: UsePopupTemplateLoaderOptions) {
  const templateFetchInFlight = useRef<Set<string>>(new Set())
  const templateIconFetchInFlight = useRef<Set<string>>(new Set())
  const [templatesLoadingIds, setTemplatesLoadingIds] = useState<Set<string>>(new Set())
  const [templateIconsLoadedIds, setTemplateIconsLoadedIds] = useState<Set<string>>(new Set())
  const requestEpoch = useRef(createRequestEpoch())

  useEffect(() => {
    requestEpoch.current.advance()
    templateFetchInFlight.current.clear()
    templateIconFetchInFlight.current.clear()
    setTemplatesLoadingIds(new Set())
    setTemplateIconsLoadedIds(new Set())
  }, [reloadKey, token])

  useEffect(() => {
    if (!token) {
      templateFetchInFlight.current.clear()
      templateIconFetchInFlight.current.clear()
      setTemplatesLoadingIds(new Set())
      setTemplateIconsLoadedIds(new Set())
      return
    }
    if (!currentDataSource) return

    const source = currentDataSource
    const requestEpochAtStart = requestEpoch.current.current()
    const needsTemplates = source.templates.length === 0
    const needsMeta = !source.icon
    if (!needsTemplates && !needsMeta) return
    if (templateFetchInFlight.current.has(source.id)) return

    templateFetchInFlight.current.add(source.id)
    if (needsTemplates) {
      setTemplatesLoadingIds((previous) => new Set(previous).add(source.id))
    }

    sendPopupMessage(
      { type: 'GET_TEMPLATES_FOR_DATA_SOURCE', dataSourceId: source.id, includeIcons: true },
      (response: unknown) => {
        if (!requestEpoch.current.isCurrent(requestEpochAtStart)) return
        const result = response as {
          templates?: DataSourceInfo['templates']
          meta?: {
            name?: string
            icon?: DataSourceInfo['icon']
            urlPropertyKeys?: string[]
          } | null
        }
        const templates = result?.templates ?? []
        const meta = result?.meta ?? null
        const hasTemplateUpdate = templates.length > 0
        const hasMetaUpdate = Boolean(
          meta && (meta.name || meta.icon || meta.urlPropertyKeys?.length)
        )

        if (hasTemplateUpdate || hasMetaUpdate) {
          setDataSources((previous) =>
            previous.map((item) =>
              item.id !== source.id
                ? item
                : {
                    ...item,
                    templates: hasTemplateUpdate ? templates : item.templates,
                    name: meta?.name || item.name,
                    icon: meta?.icon ?? item.icon,
                    urlPropertyKeys: meta?.urlPropertyKeys ?? item.urlPropertyKeys,
                  }
            )
          )
          if (hasTemplateUpdate) {
            setTemplateIconsLoadedIds((previous) => new Set(previous).add(source.id))
          }
        }
        templateFetchInFlight.current.delete(source.id)
        if (needsTemplates) {
          setTemplatesLoadingIds((previous) => {
            const next = new Set(previous)
            next.delete(source.id)
            return next
          })
        }
      }
    )
  }, [currentDataSource, reloadKey, setDataSources, token])

  useEffect(() => {
    if (!token || !currentDataSource) return
    if (currentDataSource.templates.length === 0) return
    if (templateIconsLoadedIds.has(currentDataSource.id)) return
    if (!currentDataSource.templates.some((template) => !template.icon)) {
      setTemplateIconsLoadedIds((previous) => new Set(previous).add(currentDataSource.id))
      return
    }
    if (templateIconFetchInFlight.current.has(currentDataSource.id)) return

    const dataSourceId = currentDataSource.id
    const requestEpochAtStart = requestEpoch.current.current()
    if (templateFetchInFlight.current.has(dataSourceId)) return
    templateIconFetchInFlight.current.add(dataSourceId)
    setTemplatesLoadingIds((previous) => new Set(previous).add(dataSourceId))

    let settled = false
    const finishIconLoad = () => {
      if (settled || !requestEpoch.current.isCurrent(requestEpochAtStart)) return
      settled = true
      templateIconFetchInFlight.current.delete(dataSourceId)
      setTemplateIconsLoadedIds((previous) => new Set(previous).add(dataSourceId))
      setTemplatesLoadingIds((previous) => {
        const next = new Set(previous)
        next.delete(dataSourceId)
        return next
      })
    }
    const timeoutId = window.setTimeout(finishIconLoad, 20000)

    sendPopupMessage(
      { type: 'GET_TEMPLATES_FOR_DATA_SOURCE', dataSourceId, includeIcons: true },
      (response: unknown) => {
        if (!requestEpoch.current.isCurrent(requestEpochAtStart)) return
        const result = response as {
          templates?: DataSourceInfo['templates']
          meta?: {
            name?: string
            icon?: DataSourceInfo['icon']
            urlPropertyKeys?: string[]
          } | null
        }
        const templates = result?.templates ?? []
        const meta = result?.meta ?? null
        if (templates.length > 0 || meta?.icon || meta?.name) {
          const iconMap = new Map(templates.map((template) => [template.id, template.icon]))
          setDataSources((previous) =>
            previous.map((item) =>
              item.id !== dataSourceId
                ? item
                : {
                    ...item,
                    templates: item.templates.map((template) => ({
                      ...template,
                      icon: iconMap.get(template.id) ?? template.icon,
                    })),
                    name: meta?.name || item.name,
                    icon: meta?.icon ?? item.icon,
                    urlPropertyKeys: meta?.urlPropertyKeys ?? item.urlPropertyKeys,
                  }
            )
          )
        }
        window.clearTimeout(timeoutId)
        finishIconLoad()
      }
    )
  }, [currentDataSource, reloadKey, setDataSources, templateIconsLoadedIds, token])

  const templateIconsLoading = Boolean(
    currentDataSource?.templates.length && !templateIconsLoadedIds.has(currentDataSource.id)
  )

  return {
    templatesLoading: Boolean(
      (currentDataSource?.id && templatesLoadingIds.has(currentDataSource.id)) ||
        templateIconsLoading
    ),
  }
}
