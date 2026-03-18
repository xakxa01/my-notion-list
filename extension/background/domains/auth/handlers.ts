import { startOAuthSignInFlow } from './oauth'
import {
  getAuthMethod,
  getOAuthConfig,
  getOAuthRedirectUri,
  getToken,
  openOptionsInTab,
  setAuthMethod,
  setToken,
} from './storage'
import type { BackgroundMessageHandler } from '../../app/router'

type AuthHandlerDeps = {
  refreshMenus: () => Promise<void>
}

export function createAuthMessageHandler({
  refreshMenus,
}: AuthHandlerDeps): BackgroundMessageHandler {
  return (message, sendResponse) => {
    if (message.type === 'SET_TOKEN') {
      const rawToken = typeof message.token === 'string' ? message.token : null
      const nextToken = rawToken ? rawToken.trim() || null : null

      Promise.all([setToken(nextToken), setAuthMethod(nextToken ? 'token' : '')])
        .then(() => refreshMenus())
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ ok: false }))
      return true
    }

    if (message.type === 'GET_TOKEN') {
      getToken().then((token) => sendResponse({ token }))
      return true
    }

    if (message.type === 'SIGN_OUT') {
      Promise.all([setToken(null), setAuthMethod('')])
        .then(() => refreshMenus())
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ ok: false }))
      return true
    }

    if (message.type === 'GET_AUTH_METHOD') {
      getAuthMethod().then((method) => sendResponse({ method }))
      return true
    }

    if (message.type === 'GET_OAUTH_REDIRECT_URI') {
      sendResponse({ redirectUri: getOAuthRedirectUri() })
      return true
    }

    if (message.type === 'START_OAUTH') {
      startOAuthSignInFlow({
        getOAuthConfig,
        getOAuthRedirectUri,
        setToken,
        setAuthMethod,
        refreshContextMenu: refreshMenus,
      })
        .then(() => sendResponse({ ok: true }))
        .catch((error) => {
          const raw = error instanceof Error ? error.message : String(error)
          const errorMessage = /cancelado|canceled|blocked|bloqueado/i.test(raw)
            ? 'Sign-in canceled.'
            : 'Could not sign in to Notion. Check OAuth configuration.'
          sendResponse({ ok: false, error: errorMessage })
        })
      return true
    }

    if (message.type === 'RESET_STORAGE') {
      Promise.all([
        new Promise<void>((resolve) => chrome.storage.local.clear(() => resolve())),
        new Promise<void>((resolve) => chrome.storage.sync.clear(() => resolve())),
        chrome.storage.session
          ? new Promise<void>((resolve) => chrome.storage.session.clear(() => resolve()))
          : Promise.resolve(),
      ])
        .then(() => refreshMenus())
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ ok: false }))
      return true
    }

    if (message.type === 'OPEN_OPTIONS') {
      openOptionsInTab()
      sendResponse({ ok: true })
      return true
    }

    return false
  }
}
