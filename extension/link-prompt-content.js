(function () {
  if (window.__notionLinkPromptInitialized) return
  window.__notionLinkPromptInitialized = true

  const ROOT_ID = 'notion-link-prompt-root'

  function truncate(value, max) {
    const limit = max || 220
    if (!value || value.length <= limit) return value || ''
    return `${value.slice(0, limit).trim()}...`
  }

  function ensureRoot() {
    let root = document.getElementById(ROOT_ID)
    if (root) return root
    root = document.createElement('div')
    root.id = ROOT_ID
    root.style.position = 'fixed'
    root.style.inset = '0'
    root.style.zIndex = '2147483647'
    document.body.appendChild(root)
    return root
  }

  function removeRoot() {
    const root = document.getElementById(ROOT_ID)
    if (root && root.parentNode) root.parentNode.removeChild(root)
  }

  function injectStyles() {
    if (document.getElementById('notion-link-prompt-style')) return
    const style = document.createElement('style')
    style.id = 'notion-link-prompt-style'
    style.textContent = `
      .notion-link-overlay {
        position: fixed;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        color: #0f0f0f;
        pointer-events: auto;
      }
      .notion-link-card {
        width: 360px;
        max-width: calc(100vw - 32px);
        background: #fff;
        border: 1px solid #e4e4e7;
        border-radius: 16px;
        padding: 20px;
        box-shadow: 0 20px 40px rgba(0,0,0,0.18);
        animation: notionPromptIn 0.16s ease-out;
      }
      @keyframes notionPromptIn {
        from { opacity: 0; transform: scale(0.98); }
        to { opacity: 1; transform: scale(1); }
      }
      .notion-link-title {
        margin: 0 0 12px;
        text-align: center;
        font-size: 1.05rem;
        font-weight: 600;
      }
      .notion-link-block {
        margin-bottom: 12px;
        text-align: center;
      }
      .notion-link-label {
        display: block;
        margin-bottom: 6px;
        font-size: 12px;
        font-weight: 600;
        color: #3f3f46;
      }
      .notion-link-value {
        border: 1px solid #e4e4e7;
        background: #f4f4f5;
        border-radius: 10px;
        padding: 8px 10px;
        font-size: 13px;
        color: #27272a;
        word-break: break-word;
      }
      .notion-link-input {
        width: 100%;
        max-width: 240px;
        border: 1px solid #e4e4e7;
        background: #f4f4f5;
        border-radius: 10px;
        padding: 8px 10px;
        font-size: 13px;
        color: #27272a;
        margin: 0 auto;
      }
      .notion-link-input:focus-visible {
        outline: none;
        box-shadow: 0 0 0 2px rgba(120,120,120,0.35);
      }
      .notion-link-select {
        width: 100%;
        border: 1px solid #d4d4d8;
        border-radius: 10px;
        padding: 8px 10px;
        font-size: 13px;
        background: #fff;
      }
      .notion-link-select:focus-visible {
        outline: none;
        box-shadow: 0 0 0 2px rgba(120,120,120,0.35);
      }
      .notion-link-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        border-radius: 8px;
        background: rgba(228, 228, 231, 0.8);
        padding: 6px 8px;
        font-size: 12px;
        color: #3f3f46;
      }
      .notion-link-pill img {
        width: 14px;
        height: 14px;
      }
      .notion-link-actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-top: 16px;
      }
      .notion-link-actions-left {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .notion-link-actions-right {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .notion-link-actions-right select {
        min-width: 180px;
      }
      .notion-link-primary {
        border: 1px solid #2b2b2f;
        background: #2b2b2f;
        color: #fff;
        border-radius: 12px;
        padding: 10px 16px;
        font-size: 14px;
        cursor: pointer;
        transition: background 0.2s ease;
      }
      .notion-link-primary:hover {
        background: #1f1f23;
      }
      .notion-link-primary:disabled {
        opacity: 0.7;
        cursor: not-allowed;
      }
      .notion-link-secondary {
        border: 1px solid #2b2b2f;
        background: #fff;
        color: #2b2b2f;
        border-radius: 12px;
        padding: 10px 16px;
        font-size: 14px;
        cursor: pointer;
        transition: background 0.2s ease;
      }
      .notion-link-secondary:hover {
        background: #f4f4f5;
      }
      .notion-link-select-inline {
        min-width: 160px;
      }
      .notion-link-url-inline {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        border: 1px solid #d4d4d8;
        border-radius: 10px;
        padding: 8px 10px;
        background: #fff;
        font-size: 13px;
        color: #3f3f46;
      }
      .notion-link-url-inline img {
        width: 16px;
        height: 16px;
      }
      .notion-link-url-label {
        font-weight: 600;
        color: #2b2b2f;
      }
    `
    document.head.appendChild(style)
  }

  function render(request) {
    injectStyles()
    const root = ensureRoot()
    root.innerHTML = ''

    const overlay = document.createElement('div')
    overlay.className = 'notion-link-overlay'
    overlay.addEventListener('click', () => close(true))

    const card = document.createElement('div')
    card.className = 'notion-link-card'
    card.addEventListener('click', (event) => event.stopPropagation())

    const title = document.createElement('h1')
    title.className = 'notion-link-title'
    title.textContent = 'Add the page link?'
    card.appendChild(title)

    const selectionBlock = document.createElement('div')
    selectionBlock.className = 'notion-link-block'
    const selectionLabel = document.createElement('span')
    selectionLabel.className = 'notion-link-label'
    selectionLabel.textContent = 'Selected text'
    const selectionInput = document.createElement('textarea')
    selectionInput.className = 'notion-link-input'
    selectionInput.rows = 1
    selectionInput.value = request.selectionText || ''
    selectionInput.addEventListener('input', () => {
      request.selectionText = selectionInput.value
    })
    selectionBlock.appendChild(selectionLabel)
    selectionBlock.appendChild(selectionInput)
    card.appendChild(selectionBlock)

    const urlBlock = document.createElement('div')
    urlBlock.className = 'notion-link-block'
    const urlLabel = document.createElement('span')
    urlLabel.className = 'notion-link-label'
    urlLabel.textContent = 'Page URL'
    const urlInput = document.createElement('input')
    urlInput.className = 'notion-link-input'
    urlInput.type = 'text'
    urlInput.value = request.pageUrl || ''
    urlInput.addEventListener('input', () => {
      request.pageUrl = urlInput.value
    })
    urlBlock.appendChild(urlLabel)
    urlBlock.appendChild(urlInput)
    card.appendChild(urlBlock)

    const urlProperties = Array.isArray(request.urlProperties) ? request.urlProperties : []
    const selectValue =
      request.defaultUrlProperty ||
      (urlProperties.length > 0 ? urlProperties[0] : '')

    let selectedProperty = selectValue
    let inlineSelect = null
    if (urlProperties.length > 1) {
      const select = document.createElement('select')
      select.className = 'notion-link-select notion-link-select-inline'
      urlProperties.forEach((prop) => {
        const opt = document.createElement('option')
        opt.value = prop
        opt.textContent = prop
        select.appendChild(opt)
      })
      select.value = selectValue
      select.addEventListener('change', (e) => {
        selectedProperty = e.target.value
      })
      inlineSelect = select
    }

    const actions = document.createElement('div')
    actions.className = 'notion-link-actions'
    const actions = document.createElement('div')
    actions.className = 'notion-link-actions'

    const leftGroup = document.createElement('div')
    leftGroup.className = 'notion-link-actions-left'

    const saveWithoutLink = document.createElement('button')
    saveWithoutLink.className = 'notion-link-secondary'
    saveWithoutLink.textContent = 'Save without link'
    saveWithoutLink.addEventListener('click', () => {
      saveWithoutLink.disabled = true
      saveWithoutLink.textContent = 'Saving...'
      chrome.runtime.sendMessage(
        { type: 'CONFIRM_LINK_SAVE_REQUEST', requestId: request.id, propertyKey: '' },
        (response) => {
          if (!response || !response.ok) {
            saveWithoutLink.disabled = false
            saveWithoutLink.textContent = 'Save without link'
            return
          }
          close(false)
        }
      )
    })

    const saveButton = document.createElement('button')
    saveButton.className = 'notion-link-primary'
    saveButton.textContent = 'Save with link'
    saveButton.addEventListener('click', () => {
      saveButton.disabled = true
      saveButton.textContent = 'Saving...'
      chrome.runtime.sendMessage(
        { type: 'CONFIRM_LINK_SAVE_REQUEST', requestId: request.id, propertyKey: selectedProperty },
        (response) => {
          if (!response || !response.ok) {
            saveButton.disabled = false
            saveButton.textContent = 'Save with link'
            return
          }
          close(false)
        }
      )
    })

    leftGroup.appendChild(saveWithoutLink)
    leftGroup.appendChild(saveButton)

    const rightGroup = document.createElement('div')
    rightGroup.className = 'notion-link-actions-right'
    if (inlineSelect) rightGroup.appendChild(inlineSelect)
    if (urlProperties.length === 1) {
      const inlineLabel = document.createElement('div')
      inlineLabel.className = 'notion-link-url-inline'
      inlineLabel.innerHTML = `
        <img src="${chrome.runtime.getURL('icons/icon-link.svg')}" alt="" />
        <span class="notion-link-url-label">${urlProperties[0]}</span>
      `
      rightGroup.appendChild(inlineLabel)
    }

    actions.appendChild(leftGroup)
    actions.appendChild(rightGroup)
    card.appendChild(actions)

    overlay.appendChild(card)
    root.appendChild(overlay)
  }

  function close(cancel) {
    if (cancel) {
      chrome.runtime.sendMessage({ type: 'CANCEL_LINK_SAVE_REQUEST' }, () => {})
    }
    removeRoot()
  }

  function handleShow() {
    chrome.runtime.sendMessage({ type: 'GET_PENDING_LINK_SAVE_REQUEST' }, (res) => {
      const request = res && res.request
      if (!request) {
        close(false)
        return
      }
      render(request)
    })
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === 'SHOW_LINK_PROMPT') {
      handleShow()
      sendResponse && sendResponse({ ok: true })
      return
    }
    if (msg && msg.type === 'CLOSE_LINK_PROMPT') {
      close(false)
      sendResponse && sendResponse({ ok: true })
      return
    }
    sendResponse && sendResponse({ ok: false })
  })
})()
