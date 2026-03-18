import { Skeleton } from '@heroui/skeleton'

export function SettingsLoadingState() {
  return (
    <div className="options-skeleton-list" aria-hidden="true">
      <Skeleton className="options-skeleton-row" />
      <Skeleton className="options-skeleton-row" />
      <Skeleton className="options-skeleton-row" />
    </div>
  )
}
