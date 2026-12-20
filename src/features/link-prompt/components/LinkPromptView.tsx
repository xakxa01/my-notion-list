import { IconBrowserMaximize, IconChevronDown, IconLink, IconMinus, IconX } from '@tabler/icons-react'
import { truncate } from '@/features/link-prompt/lib/truncate'
import type {
  LinkPromptViewActions,
  LinkPromptViewState,
} from '@/features/link-prompt/types'

type LinkPromptViewProps = {
  state: LinkPromptViewState
  actions: LinkPromptViewActions
}

export function LinkPromptView({ state, actions }: LinkPromptViewProps) {
  if (state.loading || !state.request) return null

  return (
    <div className="notion-link-root" data-theme={state.themeMode}>
      {state.minimized ? (
        <div
          className="notion-link-minimized"
          onClick={(event) => {
            event.stopPropagation()
            actions.restore()
          }}
        >
          <span className="notion-link-minimized-title">Add the page link?</span>
          <button
            type="button"
            className="notion-link-restore"
            onClick={(event) => {
              event.stopPropagation()
              actions.restore()
            }}
            aria-label="Restore"
          >
            <IconBrowserMaximize size={16} stroke={2} />
          </button>
          <button
            type="button"
            className="notion-link-close-min"
            onClick={(event) => {
              event.stopPropagation()
              actions.close()
            }}
            aria-label="Close"
          >
            <IconX size={16} stroke={2} />
          </button>
        </div>
      ) : (
        <div className="notion-link-card" onClick={(event) => event.stopPropagation()}>
          <button type="button" className="notion-link-close" onClick={actions.close} aria-label="Close">
            <IconX size={16} stroke={2} />
          </button>

          <button
            type="button"
            className="notion-link-minimize"
            onClick={actions.minimize}
            aria-label="Minimize"
          >
            <IconMinus size={16} stroke={2} />
          </button>

          <h1 className="notion-link-title">Add the page link?</h1>

          <div className="notion-link-block">
            <span className="notion-link-label">Selected text</span>
            <input
              className="notion-link-input"
              type="text"
              value={state.selectionText}
              onChange={(event) => actions.setSelectionText(event.target.value)}
            />
          </div>

          <div className="notion-link-block">
            <span className="notion-link-label">Page URL</span>
            <input
              className="notion-link-input"
              type="text"
              value={state.pageUrl}
              onChange={(event) => actions.setPageUrl(event.target.value)}
            />
          </div>

          <div className="notion-link-actions">
            <div className="notion-link-actions-left">
              {state.urlProperties.length > 0 &&
                (state.urlProperties.length > 1 ? (
                  <label className="notion-link-select-shell">
                    <span className="notion-link-chip-icon">
                      <IconLink size={18} stroke={2} />
                    </span>
                    <select
                      className="notion-link-native-select"
                      value={state.selectedProperty}
                      onChange={(event) => actions.setSelectedProperty(event.target.value)}
                      aria-label="URL property"
                    >
                      {state.urlProperties.map((propertyName) => (
                        <option key={propertyName} value={propertyName}>
                          {propertyName}
                        </option>
                      ))}
                    </select>
                    <span className="notion-link-select-caret" aria-hidden="true">
                      <IconChevronDown size={16} stroke={2} />
                    </span>
                  </label>
                ) : (
                  <div className="notion-link-chip">
                    <span className="notion-link-chip-icon">
                      <IconLink size={18} stroke={2} />
                    </span>
                    <span className="notion-link-chip-label">
                      {state.urlProperties[0] || 'No URL property'}
                    </span>
                  </div>
                ))}

              <div
                className="notion-link-template-inline"
                style={{
                  background: state.templateColors.bg,
                  borderColor: state.templateColors.border,
                  color: state.templateColors.text,
                }}
              >
                <span className="notion-link-template-emoji">
                  {state.request.templateEmoji || '📄'}
                </span>
                <span
                  className="notion-link-template-label"
                  style={{ color: state.templateColors.text }}
                >
                  {truncate(state.request.templateName || 'Template', 26)}
                </span>
              </div>
            </div>

            <div className="notion-link-actions-right">
              <button
                type="button"
                className="notion-link-secondary"
                onClick={actions.saveWithoutLink}
                disabled={state.saving !== null}
              >
                {state.saving === 'without' ? 'Saving...' : 'Save without link'}
              </button>

              <button
                type="button"
                className="notion-link-primary"
                onClick={actions.saveWithLink}
                disabled={state.saving !== null}
              >
                {state.saving === 'with' ? 'Saving...' : 'Save with link'}
              </button>
            </div>
          </div>

          {state.error && <p className="notion-link-error">{state.error}</p>}
        </div>
      )}
    </div>
  )
}
