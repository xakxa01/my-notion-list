import { useCallback, useEffect, useState } from 'react'

declare const chrome: {
  runtime: { sendMessage: (msg: unknown, cb: (r: unknown) => void) => void }
  storage: {
    onChanged?: {
      addListener: (
        listener: (changes: Record<string, chrome.storage.StorageChange>, areaName: string) => void
      ) => void
      removeListener: (
        listener: (changes: Record<string, chrome.storage.StorageChange>, areaName: string) => void
      ) => void
    }
    sync: {
      get: (keys: string[], cb: (r: Record<string, unknown>) => void) => void
      set: (items: Record<string, unknown>, cb?: () => void) => void
    }
  }
}

const LINK_SAVE_DEFAULT_URL_PROPERTY_KEY_PREFIX = 'notion_link_default_url_property_'

type DbOption = { id: string; name: string }
type LinkSaveMode = 'auto' | 'ask' | 'off'
type UrlPropertyInfo = { id: string; name: string; urlProperties: string[] }

// OAuth configuration is now managed internally (no manual inputs).

export default function Options() {
  const [databases, setDatabases] = useState<DbOption[]>([])
  const [urlPropertySources, setUrlPropertySources] = useState<UrlPropertyInfo[]>([])
  const [urlPropertyDefaults, setUrlPropertyDefaults] = useState<Record<string, string>>({})
  const [activeIds, setActiveIds] = useState<string[]>([])
  const [loadingDbs, setLoadingDbs] = useState(false)
  const [dbLoadMessage, setDbLoadMessage] = useState<string | null>(null)
  const [savingAccess, setSavingAccess] = useState(false)
  const [reconnectLoading, setReconnectLoading] = useState(false)
const [reconnectMessage, setReconnectMessage] = useState<string | null>(null)
const [linkSaveMode, setLinkSaveMode] = useState<LinkSaveMode>('auto')

  const loadLinkSettings = useCallback(() => {
    chrome.runtime.sendMessage({ type: 'GET_LINK_SAVE_SETTINGS' }, (r: unknown) => {
      const mode = String((r as { mode?: string }).mode || 'auto')
      setLinkSaveMode(mode === 'ask' || mode === 'off' ? (mode as LinkSaveMode) : 'auto')
    })

    chrome.runtime.sendMessage({ type: 'GET_DATA_SOURCES_WITH_URL_PROPERTIES' }, (r: unknown) => {
      const list = ((r as { databases?: UrlPropertyInfo[] }).databases ?? []).map((item) => ({
        id: item.id,
        name: item.name,
        urlProperties: Array.isArray(item.urlProperties) ? item.urlProperties : [],
      }))
      setUrlPropertySources(list)

      const storageKeys = list.map(
        (item) => `${LINK_SAVE_DEFAULT_URL_PROPERTY_KEY_PREFIX}${item.id}`
      )
      if (storageKeys.length === 0) {
        setUrlPropertyDefaults({})
        return
      }
      chrome.storage.sync.get(storageKeys, (res) => {
        const defaults: Record<string, string> = {}
        list.forEach((item) => {
          const key = `${LINK_SAVE_DEFAULT_URL_PROPERTY_KEY_PREFIX}${item.id}`
          const value = String(res[key] || '').trim()
          if (value) {
            defaults[item.id] = value
            return
          }
          if (item.urlProperties.length === 1) {
            defaults[item.id] = item.urlProperties[0]
            chrome.runtime.sendMessage(
              { type: 'SET_DEFAULT_URL_PROPERTY', databaseId: item.id, propertyKey: item.urlProperties[0] },
              () => {}
            )
          }
        })
        setUrlPropertyDefaults(defaults)
      })
    })
  }, [])

  const loadDataSources = useCallback(() => {
    setLoadingDbs(true)
    setDbLoadMessage('Loading Notion data sources...')
    chrome.runtime.sendMessage({ type: 'GET_DATABASES' }, (r: unknown) => {
      setLoadingDbs(false)
      const raw = (r as { databases?: DbOption[] })?.databases ?? []
      const list = Array.from(new Map(raw.map((db) => [db.id, db])).values())
      const hasExplicitActiveIds = Array.isArray((r as { activeIds?: unknown }).activeIds)
      const rawActive = hasExplicitActiveIds
        ? ((r as { activeIds?: string[] }).activeIds ?? [])
        : list.map((db) => db.id)
      const activeSet = new Set(rawActive)
      setDatabases(list)
      setActiveIds(list.map((db) => db.id).filter((id) => activeSet.has(id)))
      setDbLoadMessage(
        list.length === 0 ? 'No accessible data sources were found for this account/token.' : null
      )
      loadLinkSettings()
    })
  }, [loadLinkSettings])

  useEffect(() => {
    loadDataSources()

    const handleStorageChanged = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string
    ) => {
      if (areaName !== 'local') return
      if (changes['notion_token']) {
        const nextValue = changes['notion_token'].newValue
        if (!nextValue) {
          window.close()
        }
      }
    }
    chrome.storage.onChanged?.addListener(handleStorageChanged)
    return () => chrome.storage.onChanged?.removeListener(handleStorageChanged)
  }, [loadDataSources])

  const handleToggleDataSource = (id: string, checked: boolean) => {
    const currentSet = new Set(activeIds)
    if (checked) currentSet.add(id)
    else currentSet.delete(id)
    const next = databases.map((db) => db.id).filter((dbId) => currentSet.has(dbId))
    setActiveIds(next)
    setSavingAccess(true)
    chrome.runtime.sendMessage({ type: 'SET_ACTIVE_DATA_SOURCE_IDS', ids: next }, () => {
      setSavingAccess(false)
    })
  }

  const handleReconnectNotionAccess = () => {
    setReconnectLoading(true)
    setReconnectMessage(null)
    chrome.runtime.sendMessage({ type: 'START_OAUTH' }, (r: unknown) => {
      setReconnectLoading(false)
      if ((r as { ok?: boolean })?.ok) {
        setReconnectMessage('Access updated.')
        loadDataSources()
      } else {
        const error = (r as { error?: string })?.error
        setReconnectMessage(error || 'Could not update access.')
      }
    })
  }

  const handleLinkSaveModeChange = (mode: LinkSaveMode) => {
    setLinkSaveMode(mode)
    chrome.runtime.sendMessage({ type: 'SET_LINK_SAVE_SETTINGS', mode }, () => {})
  }

  const handleDefaultUrlPropertyChange = (databaseId: string, propertyKey: string) => {
    setUrlPropertyDefaults((prev) => ({ ...prev, [databaseId]: propertyKey }))
    chrome.runtime.sendMessage(
      { type: 'SET_DEFAULT_URL_PROPERTY', databaseId, propertyKey },
      () => {}
    )
  }

  return (
    <div className="options-shell">
      <h1 className="options-title">Settings - My Notion List</h1>

      <div className="options-section">
        <label className="options-label">Data source access</label>
        <p className="options-help">
          Enable or disable which accessible data sources should be used in the extension.
        </p>

        <div className="options-card">
          <div className="options-card-head">
            <span className="options-card-title">Detected data sources</span>
            <span className="options-count">{databases.length}</span>
          </div>

          <div className="options-actions">
            <button
              type="button"
              className="options-btn"
              onClick={loadDataSources}
              disabled={loadingDbs || savingAccess}
            >
              {loadingDbs ? 'Refreshing...' : 'Refresh accessible list'}
            </button>
            <button
              type="button"
              className="options-btn"
              onClick={handleReconnectNotionAccess}
              disabled={loadingDbs || savingAccess || reconnectLoading}
            >
              {reconnectLoading ? 'Opening Notion...' : 'Reconnect Notion access'}
            </button>
            {savingAccess && <span className="options-inline-note">Saving...</span>}
          </div>

          {(loadingDbs || dbLoadMessage || reconnectMessage) && (
            <p className="options-note">
              {loadingDbs ? 'Checking access...' : reconnectMessage || dbLoadMessage}
            </p>
          )}

          {databases.length > 0 && (
            <ul className="options-list">
              {databases.map((db) => (
                <li key={db.id} className="options-list-item">
                  <label className="options-list-label">
                    <input
                      type="checkbox"
                      checked={activeIds.includes(db.id)}
                      onChange={(e) => handleToggleDataSource(db.id, e.target.checked)}
                      disabled={savingAccess}
                      className="options-checkbox"
                    />
                    <span>{db.name}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="options-section">
        <label className="options-label">Link saving</label>
        <p className="options-help">
          Choose if the extension should add the current page URL to a URL property.
        </p>
        <div className="options-card">
          <div className="options-radio-group">
            <label className="options-radio">
              <input
                type="radio"
                checked={linkSaveMode === 'auto'}
                onChange={() => handleLinkSaveModeChange('auto')}
              />
              <span>Auto-add the link</span>
            </label>
            <label className="options-radio">
              <input
                type="radio"
                checked={linkSaveMode === 'ask'}
                onChange={() => handleLinkSaveModeChange('ask')}
              />
              <span>Ask before adding the link</span>
            </label>
            <label className="options-radio">
              <input
                type="radio"
                checked={linkSaveMode === 'off'}
                onChange={() => handleLinkSaveModeChange('off')}
              />
              <span>Do not save the link</span>
            </label>
          </div>

          {linkSaveMode !== 'off' && (
            <div className="options-subsection">
              <div className="options-subtitle">Default URL property (per data source)</div>
              {urlPropertySources.filter((item) => item.urlProperties.length > 0).length === 0 ? (
                <p className="options-note">No URL properties detected yet.</p>
              ) : (
                <ul className="options-list">
                  {urlPropertySources
                    .filter((item) => item.urlProperties.length > 0)
                    .map((item) => {
                      const defaultValue =
                        urlPropertyDefaults[item.id] || item.urlProperties[0] || ''
                      return (
                        <li key={item.id} className="options-list-item">
                          <div className="options-url-row">
                            <span className="options-url-name">{item.name}</span>
                            {item.urlProperties.length > 1 ? (
                              <select
                                className="options-select"
                                value={defaultValue}
                                onChange={(e) =>
                                  handleDefaultUrlPropertyChange(item.id, e.target.value)
                                }
                              >
                                {item.urlProperties.map((prop) => (
                                  <option key={prop} value={prop}>
                                    {prop}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="options-url-value">{defaultValue}</span>
                            )}
                          </div>
                        </li>
                      )
                    })}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

    </div>
  )
}
