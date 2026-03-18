import type { PendingLinkSaveRequest } from './types'

const PENDING_LINK_SAVE_KEY = 'notion_pending_link_save_request'

export async function openLinkPrompt(request: PendingLinkSaveRequest): Promise<void> {
  await new Promise<void>((resolve) => {
    chrome.storage.session.set({ [PENDING_LINK_SAVE_KEY]: request }, () => resolve())
  })

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id) return

  await new Promise<void>((resolve) => {
    chrome.tabs.sendMessage(tab.id, { type: 'SHOW_LINK_PROMPT' }, () => {
      if (!chrome.runtime.lastError) {
        resolve()
        return
      }

      chrome.scripting
        .executeScript({ target: { tabId: tab.id }, files: ['link-prompt-content.js'] })
        .then(() => {
          chrome.tabs.sendMessage(tab.id, { type: 'SHOW_LINK_PROMPT' }, () => resolve())
        })
        .catch(() => resolve())
    })
  })
}

export async function getPendingLinkRequest(): Promise<PendingLinkSaveRequest | null> {
  return new Promise((resolve) => {
    chrome.storage.session.get([PENDING_LINK_SAVE_KEY], (result) => {
      resolve(
        (result as Record<string, PendingLinkSaveRequest | undefined>)[PENDING_LINK_SAVE_KEY] || null
      )
    })
  })
}

export async function clearPendingLinkRequest(): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.session.remove([PENDING_LINK_SAVE_KEY], () => resolve())
  })
}
