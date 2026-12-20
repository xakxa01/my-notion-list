/* global chrome */

(function () {
  if (window.__notionLinkPromptInitialized) return
  window.__notionLinkPromptInitialized = true

  const ROOT_ID = 'notion-link-prompt-root'

  function truncate(value, max) {
    const limit = max || 220
    if (!value || value.length <= limit) return value || ''
    return `${value.slice(0, limit).trim()}...`
  }

  function resolveBadgeColors(color) {
    const colors = {
      default: { bg: '#f4f4f5', border: '#e4e4e7', text: '#3f3f46' },
      gray: { bg: '#f1f5f9', border: '#e2e8f0', text: '#334155' },
      brown: { bg: '#fef3c7', border: '#fde68a', text: '#92400e' },
      orange: { bg: '#ffedd5', border: '#fed7aa', text: '#9a3412' },
      yellow: { bg: '#fef9c3', border: '#fde047', text: '#854d0e' },
      green: { bg: '#dcfce7', border: '#bbf7d0', text: '#166534' },
      blue: { bg: '#dbeafe', border: '#bfdbfe', text: '#1e40af' },
      purple: { bg: '#ede9fe', border: '#ddd6fe', text: '#5b21b6' },
      pink: { bg: '#fce7f3', border: '#fbcfe8', text: '#9d174d' },
      red: { bg: '#fee2e2', border: '#fecaca', text: '#991b1b' },
    }
    return colors[color || ''] || colors.default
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
      .notion-link-root {
        position: fixed;
        bottom: 16px;
        right: 16px;
        left: auto;
        top: auto;
        display: flex;
        align-items: flex-end;
        justify-content: flex-end;
        padding: 0;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        color: #0f0f0f;
        pointer-events: auto;
        background: transparent;
      }
      .notion-link-card {
        position: relative;
        width: 620px;
        max-width: calc(100vw - 32px);
        background: #fff;
        border: 1px solid #e6e6ea;
        border-radius: 10px;
        padding: 12px 10px;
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
        margin-bottom: 14px;
        display: flex;
        flex-direction: column;
        align-items: center;
      }
      .notion-link-label {
        display: block;
        margin-bottom: 6px;
        font-size: 12px;
        font-weight: 600;
        color: #3f3f46;
        width: 95%;
        text-align: left;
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
        width: 95%;
        max-width: none;
        border: 1px solid #d9d9df;
        background: #fafafa;
        border-radius: 10px;
        padding: 8px 10px;
        font-size: 14px;
        color: #1f1f23;
        margin: 0 auto;
        display: block;
      }
      .notion-link-input:focus-visible {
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
        gap: 12px;
        margin: 18px auto 0;
        width: 95%;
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
        margin-left: auto;
      }
      .notion-link-close {
        position: absolute;
        top: 10px;
        right: 10px;
        border: none;
        background: #f4f4f5;
        color: #3f3f46;
        border-radius: 999px;
        width: 28px;
        height: 28px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }
      .notion-link-close:hover {
        background: #e4e4e7;
      }
      .notion-link-close svg {
        width: 16px;
        height: 16px;
      }
      .notion-link-primary {
        border: 1px solid #2f2f33;
        background: #2f2f33;
        color: #fff;
        border-radius: 12px;
        padding: 8px 10px;
        font-size: 14px;
        min-width: 0;
        height: 40px;
        white-space: nowrap;
        cursor: pointer;
        transition: background 0.2s ease;
      }
      .notion-link-primary:hover {
        background: #242427;
      }
      .notion-link-primary:disabled {
        opacity: 0.7;
        cursor: not-allowed;
      }
      .notion-link-secondary {
        border: 1px solid #2f2f33;
        background: #fff;
        color: #2f2f33;
        border-radius: 12px;
        padding: 8px 10px;
        font-size: 14px;
        min-width: 0;
        height: 40px;
        white-space: nowrap;
        cursor: pointer;
        transition: background 0.2s ease;
      }
      .notion-link-secondary:hover {
        background: #f4f4f5;
      }
      .notion-link-url-inline {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        border: 1px solid #e4e4e7;
        border-radius: 999px;
        padding: 6px 12px;
        background: #f4f4f5;
        font-size: 12.5px;
        color: #3f3f46;
      }
      .notion-link-url-inline svg {
        width: 16px;
        height: 16px;
        stroke: #2f2f33;
      }
      .notion-link-url-label {
        font-weight: 600;
        color: #2b2b2f;
      }
      .notion-link-chip-select {
        border: none;
        background: transparent;
        font-size: 12.5px;
        color: #2b2b2f;
        font-weight: 600;
        outline: none;
        appearance: none;
        cursor: pointer;
      }
      .notion-link-template-inline {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        border: 1px solid #e4e4e7;
        border-radius: 999px;
        padding: 6px 12px;
        background: #f4f4f5;
        font-size: 12.5px;
        color: #3f3f46;
      }
      .notion-link-template-emoji {
        font-size: 14px;
        line-height: 1;
      }
      .notion-link-template-label {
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
    root.className = 'notion-link-root'

    const card = document.createElement('div')
    card.className = 'notion-link-card'
    card.addEventListener('click', (event) => event.stopPropagation())

    const closeButton = document.createElement('button')
    closeButton.className = 'notion-link-close'
    closeButton.type = 'button'
    closeButton.setAttribute('aria-label', 'Close')
    closeButton.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M18 6L6 18"></path>
          <path d="M6 6l12 12"></path>
        </svg>
      `
    closeButton.addEventListener('click', () => close(true))
    card.appendChild(closeButton)

    const title = document.createElement('h1')
    title.className = 'notion-link-title'
    title.textContent = 'Add the page link?'
    card.appendChild(title)

    const selectionBlock = document.createElement('div')
    selectionBlock.className = 'notion-link-block'
    const selectionLabel = document.createElement('span')
    selectionLabel.className = 'notion-link-label'
    selectionLabel.textContent = 'Selected text'
    const selectionInput = document.createElement('input')
    selectionInput.className = 'notion-link-input'
    selectionInput.type = 'text'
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

    const linkBadge = document.createElement('div')
    linkBadge.className = 'notion-link-url-inline'
    linkBadge.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
          <path d="M9 15l6 -6"></path>
          <path d="M11 6l.463 -.536a5 5 0 0 1 7.071 7.072l-.534 .464"></path>
          <path d="M13 18l-.397 .534a5.068 5.068 0 0 1 -7.127 0a4.972 4.972 0 0 1 0 -7.071l.524 -.463"></path>
        </svg>
      `
    if (urlProperties.length > 1) {
      const select = document.createElement('select')
      select.className = 'notion-link-chip-select'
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
      linkBadge.appendChild(select)
    } else {
      const label = document.createElement('span')
      label.className = 'notion-link-url-label'
      label.textContent = urlProperties[0] || 'No URL property'
      linkBadge.appendChild(label)
    }

    const templateBadge = document.createElement('div')
    templateBadge.className = 'notion-link-template-inline'
    const templateEmoji = request.templateEmoji || '📄'
    const templateName = request.templateName || 'Template'
    templateBadge.innerHTML = `
        <span class="notion-link-template-emoji">${templateEmoji}</span>
        <span class="notion-link-template-label">${truncate(templateName, 26)}</span>
      `
    const templateColors = resolveBadgeColors(request.templateColor)
    if (templateColors) {
      templateBadge.style.background = templateColors.bg
      templateBadge.style.borderColor = templateColors.border
      templateBadge.style.color = templateColors.text
      const label = templateBadge.querySelector('.notion-link-template-label')
      if (label) label.style.color = templateColors.text
    }

    const actions = document.createElement('div')
    actions.className = 'notion-link-actions'

    const leftGroup = document.createElement('div')
    leftGroup.className = 'notion-link-actions-left'
    if (urlProperties.length >= 1) leftGroup.appendChild(linkBadge)
    leftGroup.appendChild(templateBadge)

    const rightGroup = document.createElement('div')
    rightGroup.className = 'notion-link-actions-right'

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

    rightGroup.appendChild(saveWithoutLink)
    rightGroup.appendChild(saveButton)

    actions.appendChild(leftGroup)
    actions.appendChild(rightGroup)
    card.appendChild(actions)

    root.appendChild(card)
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
