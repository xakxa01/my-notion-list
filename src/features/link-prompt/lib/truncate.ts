export function truncate(value: string | undefined, max = 220) {
  if (!value) return ''
  if (value.length <= max) return value
  return `${value.slice(0, max).trim()}...`
}
