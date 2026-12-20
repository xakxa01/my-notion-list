import type { NotionIcon } from './types'

const NATIVE_ICON_COLORS = new Set([
  'gray',
  'lightgray',
  'brown',
  'yellow',
  'orange',
  'green',
  'blue',
  'purple',
  'pink',
  'red',
])

export function getNativeIconUrl(icon: { name: string; color?: string }): string | null {
  if (!/^[a-z0-9_-]+$/i.test(icon.name)) return null

  const requestedColor = (icon.color || 'gray').toLowerCase()
  const color = NATIVE_ICON_COLORS.has(requestedColor) ? requestedColor : 'gray'
  return `https://www.notion.so/icons/${encodeURIComponent(icon.name)}_${color}.svg`
}

const NATIVE_ICON_GLYPHS: Record<string, string> = {
  arrowredirectheavy: '↗️',
  anime: '🎞️',
  airplane: '✈️',
  arrowredirect: '↗️',
  book: '📖',
  bookmark: '🔖',
  calendar: '📅',
  camera: '📷',
  cart: '🛒',
  check: '✅',
  comic: '💬',
  code: '💻',
  coffee: '☕',
  document: '📄',
  file: '📄',
  folder: '📁',
  game: '🎮',
  globe: '🌐',
  heart: '❤️',
  home: '🏠',
  house: '🏠',
  lightbulb: '💡',
  list: '📋',
  manga: '📚',
  manhwa: '📚',
  meeting: '🤝',
  movie: '🎬',
  music: '🎵',
  page: '📄',
  person: '👤',
  pizza: '🍕',
  redirect: '↗️',
  rocket: '🚀',
  serie: '📺',
  star: '⭐',
  starcircle: '🌟',
  token: '🔑',
  television: '📺',
  tv: '📺',
}

function normalizeNativeIconName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '')
}

export function getEmojiForNativeIconName(name: string): string | null {
  return NATIVE_ICON_GLYPHS[normalizeNativeIconName(name)] ?? null
}

export function getNativeIconGlyph(name: string): string {
  return getEmojiForNativeIconName(name) || '📄'
}

export function getNotionIconFallback(icon: NotionIcon): string {
  if (icon?.type === 'emoji') return icon.emoji
  if (icon?.type === 'icon') return getNativeIconGlyph(icon.icon.name)
  return '📄'
}
