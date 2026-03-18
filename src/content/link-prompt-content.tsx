import type { Root } from 'react-dom/client'
import { createRoot } from 'react-dom/client'
import { LinkPromptPage } from '@/features/link-prompt/LinkPromptPage'
import { injectLinkPromptStyles } from '@/features/link-prompt/lib/injectLinkPromptStyles'
import type { LinkPromptMessage } from '@/features/link-prompt/types'

declare const chrome: {
  runtime: {
    sendMessage: (msg: unknown, cb?: (r: unknown) => void) => void
    onMessage: {
      addListener: (
        listener: (
          msg: unknown,
          sender: unknown,
          sendResponse: (r?: unknown) => void
        ) => void
      ) => void
      removeListener: (
        listener: (
          msg: unknown,
          sender: unknown,
          sendResponse: (r?: unknown) => void
        ) => void
      ) => void
    }
  }
}

declare global {
  interface Window {
    __notionLinkPromptController?: {
      dispose: () => void
    }
  }
}

const ROOT_ID = 'notion-link-prompt-root'

let rootElement: HTMLDivElement | null = null
let root: Root | null = null

function ensureRoot() {
  if (rootElement && document.body.contains(rootElement)) return rootElement

  const element = document.createElement('div')
  element.id = ROOT_ID
  element.style.position = 'fixed'
  element.style.right = '16px'
  element.style.bottom = '16px'
  element.style.zIndex = '2147483647'
  document.body.appendChild(element)
  rootElement = element
  return element
}

function removeRoot() {
  if (root) {
    root.unmount()
    root = null
  }

  if (rootElement?.parentNode) {
    rootElement.parentNode.removeChild(rootElement)
  }

  rootElement = null
}

function closePrompt(cancel: boolean) {
  if (cancel) {
    chrome.runtime.sendMessage({ type: 'CANCEL_LINK_SAVE_REQUEST' }, () => {})
  }

  removeRoot()
}

function openPrompt() {
  injectLinkPromptStyles()
  const host = ensureRoot()

  if (!root) {
    root = createRoot(host)
  }

  root.render(<LinkPromptPage onRequestClose={closePrompt} />)
}

const messageListener = (message: unknown, _sender: unknown, sendResponse: (r?: unknown) => void) => {
  const typedMessage = message as LinkPromptMessage | undefined

  if (typedMessage?.type === 'SHOW_LINK_PROMPT') {
    openPrompt()
    sendResponse?.({ ok: true })
    return
  }

  if (typedMessage?.type === 'CLOSE_LINK_PROMPT') {
    closePrompt(false)
    sendResponse?.({ ok: true })
    return
  }

  sendResponse?.({ ok: false })
}

function disposePromptController() {
  chrome.runtime.onMessage.removeListener(messageListener)
  removeRoot()
}

window.__notionLinkPromptController?.dispose()
chrome.runtime.onMessage.addListener(messageListener)
window.__notionLinkPromptController = {
  dispose: disposePromptController,
}
