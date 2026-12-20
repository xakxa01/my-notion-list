import type { NotionIcon } from '@/shared/notion/types'
import { NotionIconView } from '@/shared/notion/NotionIconView'

type DataSourceIconProps = {
  icon?: NotionIcon
}

export function DataSourceIcon({ icon }: DataSourceIconProps) {
  return (
    <span
      className={`options-ds-icon ${icon?.type === 'emoji' ? 'options-ds-icon--emoji' : ''}`}
    >
      <NotionIconView icon={icon} className="options-ds-icon-image" />
    </span>
  )
}
