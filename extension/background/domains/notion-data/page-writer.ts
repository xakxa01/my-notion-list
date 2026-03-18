type CreatePageDeps = {
  notionFetch: (token: string, path: string, options?: RequestInit) => Promise<Response>
}

export async function createPageWithOptionalUrl(
  token: string,
  dataSourceId: string,
  titlePropertyKey: string,
  titleText: string,
  templateId: string,
  urlPropertyKey: string | null,
  urlValue: string | null,
  deps: CreatePageDeps
): Promise<void> {
  const body: Record<string, unknown> = {
    parent: { data_source_id: dataSourceId },
    properties: {
      [titlePropertyKey]: {
        title: [{ text: { content: titleText.slice(0, 2000) } }],
      },
    },
    template: { type: 'template_id', template_id: templateId },
  }

  if (urlPropertyKey && urlValue) {
    const properties = body.properties as Record<string, unknown>
    properties[urlPropertyKey] = { url: urlValue }
  }

  const res = await deps.notionFetch(token, '/v1/pages', {
    method: 'POST',
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Create page failed: ${res.status} ${err}`)
  }
}
