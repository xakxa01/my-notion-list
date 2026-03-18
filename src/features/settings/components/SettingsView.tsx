import { Button } from '@heroui/button'
import { Chip } from '@heroui/chip'
import { Select, SelectItem } from '@heroui/select'
import { Skeleton } from '@heroui/skeleton'
import { Spinner } from '@heroui/spinner'
import { Switch } from '@heroui/switch'
import { Tab, Tabs } from '@heroui/tabs'
import { IconLink } from '@tabler/icons-react'
import type {
  LinkSaveMode,
  SettingsViewActions,
  SettingsViewState,
} from '@/features/settings/types'

type SettingsViewProps = {
  state: SettingsViewState
  actions: SettingsViewActions
}

export function SettingsView({ state, actions }: SettingsViewProps) {
  return (
    <div className="options-shell">
      <div className="options-container">
        <h1 className="options-title">Settings - My Notion List</h1>

        <div className="options-section">
          <div className="options-card">
            <div className="options-card-head">
              <span className="options-card-title">Detected data sources</span>
              {state.savingAccess && <Spinner size="sm" className="options-inline-spinner" />}
            </div>

            <div className="options-actions-row">
              <div className="options-actions">
                <Button
                  className="options-btn"
                  variant="bordered"
                  size="sm"
                  onPress={actions.refreshDataSources}
                  isDisabled={state.loadingDbs || state.savingAccess}
                >
                  {state.loadingDbs ? 'Refreshing...' : 'Refresh accessible list'}
                </Button>
                <Button
                  className="options-btn"
                  variant="bordered"
                  size="sm"
                  onPress={actions.reconnectNotionAccess}
                  isDisabled={state.loadingDbs || state.savingAccess || state.reconnectLoading}
                  isLoading={state.reconnectLoading}
                >
                  Reconnect Notion access
                </Button>
                <Button
                  className="options-btn"
                  variant="bordered"
                  size="sm"
                  onPress={actions.resetStorage}
                  isDisabled={state.resettingStorage || state.loadingDbs}
                >
                  {state.resettingStorage ? 'Resetting...' : 'Reset storage'}
                </Button>
              </div>
            </div>

            {!state.loadingDbs &&
              (state.dbLoadMessage || state.reconnectMessage || state.storageMessage) && (
                <p className="options-note">
                  {state.storageMessage || state.reconnectMessage || state.dbLoadMessage}
                </p>
              )}

            {state.loadingDbs && (
              <div className="options-skeleton-list" aria-hidden="true">
                <Skeleton className="options-skeleton-row" />
                <Skeleton className="options-skeleton-row" />
                <Skeleton className="options-skeleton-row" />
              </div>
            )}

            {!state.loadingDbs && state.databases.length > 0 && (
              <ul className="options-list">
                {state.databases.map((db) => (
                  <li key={db.id} className="options-list-item">
                    <div className="options-list-label">
                      <Switch
                        isSelected={state.activeIds.includes(db.id)}
                        onValueChange={(checked) => actions.toggleDataSource(db.id, checked)}
                        isDisabled={state.savingAccess}
                        size="sm"
                        className="options-switch"
                        aria-label={`Toggle ${db.name}`}
                      />

                      <span
                        className={`options-ds-icon ${
                          db.icon?.type === 'emoji' ? 'options-ds-icon--emoji' : ''
                        }`}
                      >
                        {db.icon?.type === 'emoji' ? (
                          <span>{db.icon.emoji}</span>
                        ) : db.icon?.type === 'file' ? (
                          <img src={db.icon.file.url} alt="" className="options-ds-icon-image" />
                        ) : (
                          <span>📄</span>
                        )}
                      </span>

                      <span>{db.name}</span>
                    </div>

                    {state.linkSaveMode !== 'off' &&
                      (() => {
                        const urlInfo = state.urlPropertySources.find((item) => item.id === db.id)
                        if (!urlInfo || urlInfo.urlProperties.length === 0) return null

                        const defaultValue =
                          state.urlPropertyDefaults[db.id] || urlInfo.urlProperties[0] || ''

                        return urlInfo.urlProperties.length > 1 ? (
                          <Select
                            aria-label="Default URL property"
                            selectedKeys={defaultValue ? new Set([defaultValue]) : new Set()}
                            variant="flat"
                            size="sm"
                            radius="full"
                            startContent={
                              <span className="options-url-icon-wrap">
                                <IconLink size={16} stroke={2} className="options-url-icon" />
                              </span>
                            }
                            className="options-url-select"
                            style={{ width: 'max-content' }}
                            classNames={{
                              base: 'options-url-select-base',
                              mainWrapper: 'options-url-select-base',
                              trigger: 'options-url-select-trigger',
                              innerWrapper: 'options-url-select-inner',
                              value: 'options-url-select-value',
                              listboxWrapper: 'options-url-select-listbox',
                              listbox: 'options-url-select-listbox',
                              popoverContent: 'options-url-select-popover',
                            }}
                            onSelectionChange={(keys) => {
                              if (keys === 'all') return
                              const first = Array.from(keys)[0]
                              if (first) actions.setDefaultUrlProperty(db.id, String(first))
                            }}
                          >
                            {urlInfo.urlProperties.map((propertyName) => (
                              <SelectItem key={propertyName} className="options-url-select-item">
                                {propertyName}
                              </SelectItem>
                            ))}
                          </Select>
                        ) : (
                          <Chip
                            className="options-url-chip"
                            size="sm"
                            variant="flat"
                            startContent={
                              <span className="options-url-icon-wrap">
                                <IconLink size={16} stroke={2} className="options-url-icon" />
                              </span>
                            }
                          >
                            {defaultValue}
                          </Chip>
                        )
                      })()}
                  </li>
                ))}
              </ul>
            )}

            <div className="options-tabs-row">
              <Tabs
                selectedKey={state.linkSaveMode}
                onSelectionChange={(key) =>
                  actions.setLinkSaveMode(String(key) as LinkSaveMode)
                }
              >
                <Tab key="ask" title="Ask before adding the link" />
                <Tab key="auto" title="Auto-add the link" />
                <Tab key="off" title="Do not save the link" />
              </Tabs>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
