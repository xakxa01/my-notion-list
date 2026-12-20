import axios from 'axios'
import { NOTION_API, NOTION_VERSION } from '../../shared/constants'

export async function notionFetch(
  token: string,
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  const url = path.startsWith('http') ? path : `${NOTION_API}${path}`
  const headers = {
    Authorization: `Bearer ${token}`,
    'Notion-Version': NOTION_VERSION,
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    Pragma: 'no-cache',
    ...(options.headers as Record<string, string>),
  }

  const res = await axios.request({
    url,
    method: options.method || 'GET',
    headers,
    data: options.body,
    signal: options.signal,
    timeout: 20000,
    validateStatus: () => true,
  })

  const data = res.data
  const body =
    data === null || typeof data === 'undefined'
      ? null
      : typeof data === 'string' || data instanceof ArrayBuffer || data instanceof Blob
        ? data
        : JSON.stringify(data)

  return new Response(body, {
    status: res.status,
    statusText: res.statusText,
    headers: res.headers as HeadersInit,
  })
}
