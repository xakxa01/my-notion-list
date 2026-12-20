export type PopupStorageChange = {
  newValue?: unknown
  oldValue?: unknown
}

type PopupStorageListener = (
  changes: Record<string, PopupStorageChange>,
  areaName: string
) => void

declare const chrome: {
  runtime: {
    lastError?: { message?: string }
    sendMessage: (message: unknown, callback: (response: unknown) => void) => void
  }
  storage: {
    onChanged?: {
      addListener: (listener: PopupStorageListener) => void
      removeListener: (listener: PopupStorageListener) => void
    }
  }
}

export function sendPopupMessage(
  message: unknown,
  callback: (response: unknown) => void = () => {}
): void {
  chrome.runtime.sendMessage(message, callback)
}

export function getPopupRuntimeError(): string | null {
  return chrome.runtime.lastError?.message || null
}

export function subscribeToPopupStorageChanges(listener: PopupStorageListener): () => void {
  chrome.storage.onChanged?.addListener(listener)
  return () => chrome.storage.onChanged?.removeListener(listener)
}
