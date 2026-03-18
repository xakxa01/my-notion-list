export type BackgroundMessage = {
  type: string
  [key: string]: unknown
}

export type BackgroundMessageHandler = (
  message: BackgroundMessage,
  sendResponse: (response?: unknown) => void
) => boolean

export function registerBackgroundMessageRouter(
  handlers: BackgroundMessageHandler[]
): void {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    const typedMessage = message as BackgroundMessage

    for (const handler of handlers) {
      if (handler(typedMessage, sendResponse)) {
        return true
      }
    }

    sendResponse({ ok: false })
    return false
  })
}
