import type { NotionIcon } from '@/shared/notion/types'

type DataSourceIconProps = {
  icon?: NotionIcon
}

export function DataSourceIcon({ icon }: DataSourceIconProps) {
  return (
    <span
      className={`options-ds-icon ${icon?.type === 'emoji' ? 'options-ds-icon--emoji' : ''}`}
    >
      {icon?.type === 'emoji' ? (
        <span>{icon.emoji}</span>
      ) : icon?.type === 'file' ? (
        <img src={icon.file.url} alt="" className="options-ds-icon-image" />
      ) : (
        <span>📄</span>
      )}
    </span>
  )
}
