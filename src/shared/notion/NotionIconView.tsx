import { useEffect, useState } from 'react'
import type { NotionIcon } from '@shared/notion/types'
import { getNativeIconUrl, getNotionIconFallback } from '@shared/notion/icons'

type NotionIconViewProps = {
  icon?: NotionIcon
  className?: string
}

export function NotionIconView({ icon, className }: NotionIconViewProps) {
  const [nativeIconFailed, setNativeIconFailed] = useState(false)
  const nativeIconUrl = icon?.type === 'icon' ? getNativeIconUrl(icon.icon) : null

  useEffect(() => {
    setNativeIconFailed(false)
  }, [nativeIconUrl])

  if (icon?.type === 'file') {
    return <img src={icon.file.url} alt="" className={className} />
  }

  if (nativeIconUrl && !nativeIconFailed) {
    return (
      <img
        src={nativeIconUrl}
        alt=""
        className={className}
        onError={() => setNativeIconFailed(true)}
      />
    )
  }

  return <span>{getNotionIconFallback(icon ?? null)}</span>
}
