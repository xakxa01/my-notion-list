import { refreshContextMenu } from '../domains/context-menu/service'
import type { CachedSelectedDb } from '../shared/types'

type MenuRefreshDeps = {
  getToken: () => Promise<string | null>
  getOrderedDataSourceIds: (token: string, forceRefresh?: boolean) => Promise<string[]>
  getCachedSelectedDb: (token: string, databaseId: string) => Promise<CachedSelectedDb | null>
  getTemplateOrder: (databaseId: string) => Promise<string[]>
  sortTemplatesByOrder: (
    templates: CachedSelectedDb['templates'],
    order: string[]
  ) => CachedSelectedDb['templates']
}

export function createMenuRefreshQueue(deps: MenuRefreshDeps): () => Promise<void> {
  let refreshInFlight: Promise<void> | null = null
  let refreshQueued = false

  return function refreshMenus(): Promise<void> {
    if (refreshInFlight) {
      refreshQueued = true
      return refreshInFlight
    }

    refreshInFlight = refreshContextMenu(deps).finally(() => {
      refreshInFlight = null
      if (refreshQueued) {
        refreshQueued = false
        void refreshMenus()
      }
    })

    return refreshInFlight
  }
}
