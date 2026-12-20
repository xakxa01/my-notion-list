/// <reference types="chrome" />
import {
  ACTIVE_DATA_SOURCE_IDS_KEY,
  DATA_SOURCE_ORDER_KEY,
} from './background/shared/constants'
import { createMenuRefreshQueue } from './background/app/menu-refresh'
import { registerBackgroundMessageRouter } from './background/app/router'
import { createAuthMessageHandler } from './background/domains/auth/handlers'
import {
  getToken,
  openOptionsInTab,
} from './background/domains/auth/storage'
import {
  handleContextMenuClick,
  handleContextMenuShown,
} from './background/domains/context-menu/service'
import { createLinkSaveMessageHandler } from './background/domains/link-save/handlers'
import { openLinkPrompt } from './background/domains/link-save/session'
import { createNotionDataMessageHandler } from './background/domains/notion-data/handlers'
import {
  getCachedSelectedDb,
  getOrderedDataSourceIds,
  getTemplateOrder,
  notionFetch,
  sortTemplatesByOrder,
} from './background/domains/notion-data/service'

const refreshMenus = createMenuRefreshQueue({
  getToken,
  getOrderedDataSourceIds,
  getCachedSelectedDb,
  getTemplateOrder,
  sortTemplatesByOrder,
})

chrome.runtime.onInstalled.addListener(() => {
  void refreshMenus()
})

chrome.runtime.onStartup.addListener(() => {
  void refreshMenus()
})

chrome.contextMenus.onClicked.addListener(async (info) => {
  try {
    await handleContextMenuClick(info, {
      getToken,
      getCachedSelectedDb,
      notionFetch,
      openOptionsInTab,
      openLinkPrompt,
    })
  } catch (error) {
    console.error('Error while saving to Notion:', error)
  }
})

chrome.contextMenus.onShown?.addListener((info) => {
  handleContextMenuShown(info)
})

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.notion_token) {
    void refreshMenus()
  }

  if (
    areaName === 'sync' &&
    (changes[DATA_SOURCE_ORDER_KEY] || changes[ACTIVE_DATA_SOURCE_IDS_KEY])
  ) {
    void refreshMenus()
  }
})

registerBackgroundMessageRouter([
  createAuthMessageHandler({ refreshMenus }),
  createLinkSaveMessageHandler({ getToken }),
  createNotionDataMessageHandler({ getToken, refreshMenus }),
])
