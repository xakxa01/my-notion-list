import type {
  DbOption,
  LinkSaveMode,
  UrlPropertyInfo,
} from '@/features/settings/types'
import { DataSourceListItem } from '@/features/settings/components/DataSourceListItem'

type DataSourceListProps = {
  databases: DbOption[]
  activeIds: string[]
  savingAccess: boolean
  linkSaveMode: LinkSaveMode
  urlPropertySources: UrlPropertyInfo[]
  urlPropertyDefaults: Record<string, string>
  onToggleDataSource: (id: string, checked: boolean) => void
  onSetDefaultUrlProperty: (databaseId: string, propertyKey: string) => void
}

export function DataSourceList({
  databases,
  activeIds,
  savingAccess,
  linkSaveMode,
  urlPropertySources,
  urlPropertyDefaults,
  onToggleDataSource,
  onSetDefaultUrlProperty,
}: DataSourceListProps) {
  return (
    <ul className="options-list">
      {databases.map((database) => {
        const urlInfo = urlPropertySources.find((item) => item.id === database.id)
        const urlProperties = urlInfo?.urlProperties ?? []
        const defaultUrlProperty = urlPropertyDefaults[database.id] || urlProperties[0] || ''

        return (
          <DataSourceListItem
            key={database.id}
            database={database}
            isActive={activeIds.includes(database.id)}
            savingAccess={savingAccess}
            linkSaveMode={linkSaveMode}
            urlProperties={urlProperties}
            defaultUrlProperty={defaultUrlProperty}
            onToggleDataSource={onToggleDataSource}
            onSetDefaultUrlProperty={onSetDefaultUrlProperty}
          />
        )
      })}
    </ul>
  )
}
