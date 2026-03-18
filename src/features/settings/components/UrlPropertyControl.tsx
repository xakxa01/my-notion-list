import { Chip } from '@heroui/chip'
import { Select, SelectItem } from '@heroui/select'
import { IconLink } from '@tabler/icons-react'

type UrlPropertyControlProps = {
  databaseId: string
  urlProperties: string[]
  defaultValue: string
  onChange: (databaseId: string, propertyKey: string) => void
}

export function UrlPropertyControl({
  databaseId,
  urlProperties,
  defaultValue,
  onChange,
}: UrlPropertyControlProps) {
  if (urlProperties.length === 0) return null

  const icon = (
    <span className="options-url-icon-wrap">
      <IconLink size={16} stroke={2} className="options-url-icon" />
    </span>
  )

  if (urlProperties.length === 1) {
    return (
      <Chip className="options-url-chip" size="sm" variant="flat" startContent={icon}>
        {defaultValue}
      </Chip>
    )
  }

  return (
    <div className="options-url-select-shell">
      {icon}
      <Select
        aria-label="Default URL property"
        selectedKeys={defaultValue ? new Set([defaultValue]) : new Set()}
        variant="flat"
        size="sm"
        radius="full"
        className="options-url-select"
        style={{ width: 'max-content' }}
        classNames={{
          base: 'options-url-select-base',
          mainWrapper: 'options-url-select-base',
          trigger: 'options-url-select-trigger',
          innerWrapper: 'options-url-select-inner',
          value: 'options-url-select-value',
          selectorIcon: 'options-url-select-caret',
          listboxWrapper: 'options-url-select-listbox',
          listbox: 'options-url-select-listbox',
          popoverContent: 'options-url-select-popover',
        }}
        onSelectionChange={(keys) => {
          if (keys === 'all') return
          const first = Array.from(keys)[0]
          if (first) onChange(databaseId, String(first))
        }}
      >
        {urlProperties.map((propertyName) => (
          <SelectItem key={propertyName} className="options-url-select-item">
            {propertyName}
          </SelectItem>
        ))}
      </Select>
    </div>
  )
}
