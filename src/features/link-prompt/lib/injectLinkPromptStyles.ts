export function injectLinkPromptStyles() {
  if (document.getElementById('notion-link-prompt-style')) return

  const style = document.createElement('style')
  style.id = 'notion-link-prompt-style'
  style.textContent = `
    .notion-link-root {
      position: relative;
      display: flex;
      align-items: flex-end;
      justify-content: flex-end;
      padding: 0;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: #0f0f0f;
      pointer-events: auto;
      background: transparent;
    }
    .notion-link-root[data-theme="dark"] {
      color: rgba(255, 255, 255, 0.92);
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
      pointer-events: auto;
      user-select: none;
    }
    .notion-link-root[data-theme="dark"] .notion-link-card {
      background: #191919;
      border-color: rgba(255, 255, 255, 0.1);
      box-shadow: 0 22px 42px rgba(0,0,0,0.42);
    }
    @keyframes notionPromptIn {
      from { opacity: 0; transform: scale(0.98); }
      to { opacity: 1; transform: scale(1); }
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
    .notion-link-root[data-theme="dark"] .notion-link-close,
    .notion-link-root[data-theme="dark"] .notion-link-minimize,
    .notion-link-root[data-theme="dark"] .notion-link-close-min,
    .notion-link-root[data-theme="dark"] .notion-link-restore {
      background: #27272a;
      color: rgba(255, 255, 255, 0.88);
    }
    .notion-link-root[data-theme="dark"] .notion-link-close:hover,
    .notion-link-root[data-theme="dark"] .notion-link-minimize:hover,
    .notion-link-root[data-theme="dark"] .notion-link-close-min:hover,
    .notion-link-root[data-theme="dark"] .notion-link-restore:hover {
      background: rgba(255,255,255,0.08);
    }
    .notion-link-close:hover {
      background: #e4e4e7;
    }
    .notion-link-minimize {
      position: absolute;
      top: 10px;
      right: 44px;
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
    .notion-link-minimize:hover {
      background: #e4e4e7;
    }
    .notion-link-title {
      margin: 0 0 12px;
      text-align: center;
      font-size: 1.05rem;
      font-weight: 600;
    }
    .notion-link-root[data-theme="dark"] .notion-link-title,
    .notion-link-root[data-theme="dark"] .notion-link-template-label,
    .notion-link-root[data-theme="dark"] .notion-link-chip-label,
    .notion-link-root[data-theme="dark"] .notion-link-native-select {
      color: rgba(255, 255, 255, 0.92);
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
    .notion-link-root[data-theme="dark"] .notion-link-label {
      color: rgba(255, 255, 255, 0.62);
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
      user-select: text;
    }
    .notion-link-root[data-theme="dark"] .notion-link-input {
      border-color: rgba(255, 255, 255, 0.1);
      background: #202020;
      color: rgba(255, 255, 255, 0.92);
    }
    .notion-link-input:focus-visible {
      outline: none;
      box-shadow: 0 0 0 2px rgba(120,120,120,0.35);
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
    .notion-link-primary {
      border: 1px solid #2f2f33;
      background: #2f2f33;
      color: #fff;
      border-radius: 12px;
      padding: 0 16px;
      font-size: 14px;
      font-weight: 500;
      min-width: 190px;
      height: 44px;
      white-space: nowrap;
      cursor: pointer;
      transition: background 0.2s ease;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
    }
    .notion-link-root[data-theme="dark"] .notion-link-primary {
      border-color: rgba(255, 255, 255, 0.14);
      background: #f1f1ef;
      color: #191919;
    }
    .notion-link-root[data-theme="dark"] .notion-link-primary:hover {
      background: #ffffff;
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
      padding: 0 16px;
      font-size: 14px;
      font-weight: 500;
      min-width: 190px;
      height: 44px;
      white-space: nowrap;
      cursor: pointer;
      transition: background 0.2s ease;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
    }
    .notion-link-root[data-theme="dark"] .notion-link-secondary {
      border-color: rgba(255, 255, 255, 0.12);
      background: #202020;
      color: rgba(255, 255, 255, 0.92);
    }
    .notion-link-root[data-theme="dark"] .notion-link-secondary:hover {
      background: rgba(255, 255, 255, 0.06);
    }
    .notion-link-secondary:hover {
      background: #f4f4f5;
    }
    .notion-link-chip {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: #f4f4f5;
      border: 1px solid #e4e4e7;
      border-radius: 999px;
      color: #2b2b2f;
      font-size: 12.5px;
      font-weight: 600;
      line-height: 1;
      min-height: 40px;
      padding: 0 14px;
      box-sizing: border-box;
    }
    .notion-link-root[data-theme="dark"] .notion-link-chip,
    .notion-link-root[data-theme="dark"] .notion-link-select-shell {
      background: #2a2a2a;
      border-color: rgba(255, 255, 255, 0.1);
      color: rgba(255, 255, 255, 0.92);
    }
    .notion-link-chip-icon {
      display: inline-flex;
      align-items: center;
      color: #2b2b2f;
    }
    .notion-link-root[data-theme="dark"] .notion-link-chip-icon,
    .notion-link-root[data-theme="dark"] .notion-link-select-caret {
      color: rgba(255, 255, 255, 0.9);
    }
    .notion-link-chip-label {
      white-space: nowrap;
    }
    .notion-link-select-shell {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      border: 1px solid #e4e4e7;
      border-radius: 999px;
      min-height: 40px;
      padding: 0 14px;
      background: #f4f4f5;
      white-space: nowrap;
      cursor: pointer;
      box-sizing: border-box;
    }
    .notion-link-native-select {
      appearance: none;
      -webkit-appearance: none;
      border: none;
      background: transparent;
      font-size: 12.5px;
      color: #2b2b2f;
      font-weight: 600;
      line-height: 1;
      white-space: nowrap;
      outline: none;
      cursor: pointer;
      height: 100%;
      margin: 0;
      padding: 0 4px 0 0;
    }
    .notion-link-native-select:focus {
      outline: none;
    }
    .notion-link-select-caret {
      display: inline-flex;
      align-items: center;
      color: #2b2b2f;
    }
    .notion-link-template-inline {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border: 1px solid #e4e4e7;
      border-radius: 999px;
      min-height: 40px;
      padding: 0 14px;
      background: #f4f4f5;
      font-size: 12.5px;
      font-weight: 600;
      line-height: 1;
      color: #3f3f46;
      box-sizing: border-box;
    }
    .notion-link-root[data-theme="dark"] .notion-link-template-inline {
      box-shadow: inset 0 0 0 1px rgba(255,255,255,0.04);
    }
    .notion-link-template-emoji {
      font-size: 14px;
      line-height: 1;
    }
    .notion-link-template-label {
      font-weight: 600;
      color: #2b2b2f;
    }
    .notion-link-error {
      margin: 10px auto 0;
      width: 95%;
      font-size: 12px;
      color: #b91c1c;
    }
    .notion-link-minimized {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 12px;
      padding: 12px 18px;
      border-radius: 999px;
      border: 1px solid #e6e6ea;
      background: #fff;
      box-shadow: 0 12px 24px rgba(0,0,0,0.16);
      pointer-events: auto;
      cursor: pointer;
    }
    .notion-link-root[data-theme="dark"] .notion-link-minimized {
      background: #191919;
      border-color: rgba(255, 255, 255, 0.1);
      color: rgba(255, 255, 255, 0.92);
      box-shadow: 0 12px 28px rgba(0,0,0,0.36);
    }
    .notion-link-close-min {
      position: static;
      width: 30px;
      height: 30px;
      border: none;
      background: #f4f4f5;
      color: #3f3f46;
      border-radius: 999px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .notion-link-close-min:hover {
      background: #e4e4e7;
    }
    .notion-link-minimized-title {
      font-size: 14px;
      font-weight: 600;
      color: #2b2b2f;
    }
    .notion-link-restore {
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
    .notion-link-restore:hover {
      background: #e4e4e7;
    }
  `

  document.head.appendChild(style)
}
