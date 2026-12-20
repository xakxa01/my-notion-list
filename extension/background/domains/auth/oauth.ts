import axios from 'axios'
import { TRUSTED_OAUTH_PROXY_URLS } from '../../shared/constants'

type OAuthConfig = { clientId: string; proxyUrl: string }

type OAuthDeps = {
  getOAuthConfig: () => Promise<OAuthConfig>
  getOAuthRedirectUri: () => string
  setToken: (token: string | null) => Promise<void>
  setAuthMethod: (method: 'token' | 'oauth' | '') => Promise<void>
  refreshContextMenu: () => Promise<void>
}

const OAUTH_CONFIG_TIMEOUT_MS = 10_000
const OAUTH_WINDOW_TIMEOUT_MS = 180_000

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => reject(new Error(message)), timeoutMs)
    promise.then(
      (value) => {
        clearTimeout(timeoutId)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timeoutId)
        reject(error)
      }
    )
  })
}

function normalizeProxyUrl(rawUrl: string): string | null {
  try {
    const url = new URL(rawUrl)
    if (!/^https?:$/i.test(url.protocol)) return null
    if (url.protocol === 'http:' && url.hostname !== 'localhost') return null
    url.search = ''
    url.hash = ''
    if (url.pathname.endsWith('/')) url.pathname = url.pathname.slice(0, -1)
    return url.toString()
  } catch {
    return null
  }
}

function isTrustedOAuthProxyUrl(rawUrl: string): boolean {
  const normalized = normalizeProxyUrl(rawUrl)
  if (!normalized) return false

  const trusted = new Set(
    TRUSTED_OAUTH_PROXY_URLS.map((url) => normalizeProxyUrl(url)).filter((url): url is string =>
      Boolean(url)
    )
  )
  return trusted.has(normalized)
}

function generateSecureState(): string {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

async function exchangeOAuthCode(code: string, deps: OAuthDeps): Promise<void> {
  const { proxyUrl } = await deps.getOAuthConfig()
  const redirectUri = deps.getOAuthRedirectUri()
  if (!proxyUrl) throw new Error('OAuth proxy URL is missing in Settings.')
  if (!isTrustedOAuthProxyUrl(proxyUrl)) throw new Error('OAuth proxy is not allowed.')

  const normalizedProxyUrl = normalizeProxyUrl(proxyUrl)
  if (!normalizedProxyUrl) throw new Error('OAuth proxy URL is invalid.')

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 12_000)

  let res: { status: number; data?: { access_token?: string; error?: string } }
  try {
    const response = await axios.request({
      url: normalizedProxyUrl,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      timeout: 12000,
      validateStatus: () => true,
      data: {
        code,
        redirect_uri: redirectUri,
      },
    })
    res = { status: response.status, data: response.data }
  } finally {
    clearTimeout(timeout)
  }

  const data = (res.data || {}) as { access_token?: string; error?: string }

  if (res.status < 200 || res.status >= 300) {
    throw new Error(data.error || 'OAuth exchange failed.')
  }
  if (!data.access_token) throw new Error('OAuth proxy did not return access_token.')

  await deps.setToken(data.access_token)
  await deps.setAuthMethod('oauth')
  void deps.refreshContextMenu().catch(() => {})
}

export async function startOAuthSignInFlow(deps: OAuthDeps): Promise<void> {
  const { clientId } = await withTimeout(
    deps.getOAuthConfig(),
    OAUTH_CONFIG_TIMEOUT_MS,
    'Timed out reading OAuth settings.'
  )
  if (!clientId) throw new Error('Notion Client ID is missing in Settings.')

  const redirectUri = deps.getOAuthRedirectUri()
  const state = generateSecureState()
  const authUrl = new URL('https://api.notion.com/v1/oauth/authorize')

  authUrl.searchParams.set('owner', 'user')
  authUrl.searchParams.set('client_id', clientId)
  authUrl.searchParams.set('redirect_uri', redirectUri)
  authUrl.searchParams.set('response_type', 'code')
  authUrl.searchParams.set('state', state)

  const responseUrl = await new Promise<string>((resolve, reject) => {
    let settled = false
    const timeoutId = setTimeout(() => {
      finish(() => reject(new Error('Timed out waiting for the Notion authorization window.')))
    }, OAUTH_WINDOW_TIMEOUT_MS)

    const finish = (callback: () => void) => {
      if (settled) return
      settled = true
      clearTimeout(timeoutId)
      callback()
    }

    try {
      chrome.identity.launchWebAuthFlow({ url: authUrl.toString(), interactive: true }, (url) => {
        const runtimeError = chrome.runtime.lastError?.message
        if (runtimeError) {
          finish(() => reject(new Error(`Could not open Notion sign-in: ${runtimeError}`)))
          return
        }
        if (!url) {
          finish(() => reject(new Error('No OAuth callback URL was received.')))
          return
        }
        finish(() => resolve(url))
      })
    } catch (error) {
      finish(() =>
        reject(error instanceof Error ? error : new Error('Could not launch Notion sign-in.'))
      )
    }
  })

  const parsed = new URL(responseUrl)
  const returnedState = parsed.searchParams.get('state')

  if (!returnedState || returnedState !== state) throw new Error('Invalid OAuth state.')
  const oauthError = parsed.searchParams.get('error')

  if (oauthError) throw new Error(`Notion OAuth error: ${oauthError}`)
  const code = parsed.searchParams.get('code')

  if (!code) throw new Error('No authorization code was received.')

  await exchangeOAuthCode(code, deps)
}
