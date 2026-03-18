type SettingsNoticeProps = {
  message: string
}

export function SettingsNotice({ message }: SettingsNoticeProps) {
  return <p className="options-note">{message}</p>
}
