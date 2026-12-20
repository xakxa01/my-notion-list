import { Switch } from '@heroui/switch'
import type { DbOption, LinkSaveMode } from '@/features/settings/types'
import { DataSourceIcon } from '@/features/settings/components/DataSourceIcon'
import { UrlPropertyControl } from '@/features/settings/components/UrlPropertyControl'

type DataSourceListItemProps = {
  database: DbOption
  isActive: boolean
  savingAccess: boolean
  linkSaveMode: LinkSaveMode
  urlProperties: string[]
  defaultUrlProperty: string
  onToggleDataSource: (id: string, checked: boolean) => void
  onSetDefaultUrlProperty: (databaseId: string, propertyKey: string) => void
}

export function DataSourceListItem({
  database,
  isActive,
  savingAccess,
  linkSaveMode,
  urlProperties,
  defaultUrlProperty,
  onToggleDataSource,
  onSetDefaultUrlProperty,
}: DataSourceListItemProps) {
  return (
    <li
      className="options-list-item options-list-item--toggleable"
      onClick={(event) => {
        if (savingAccess) return
        if (
          event.target instanceof Element &&
          event.target.closest(
            'button, input, select, [role="switch"], [role="combobox"], .options-url-select-shell, .options-url-chip'
          )
        ) {
          return
        }
        onToggleDataSource(database.id, !isActive)
      }}
    >
      <div className="options-list-label">
        <Switch
          isSelected={isActive}
          onValueChange={(checked) => onToggleDataSource(database.id, checked)}
          isDisabled={savingAccess}
          size="sm"
          className="options-switch"
          aria-label={`Toggle ${database.name}`}
        />

        <DataSourceIcon icon={database.icon} />
        <span>{database.name}</span>
      </div>

      {linkSaveMode !== 'off' && (
        <UrlPropertyControl
          databaseId={database.id}
          urlProperties={urlProperties}
          defaultValue={defaultUrlProperty}
          onChange={onSetDefaultUrlProperty}
        />
      )}
    </li>
  )
}
