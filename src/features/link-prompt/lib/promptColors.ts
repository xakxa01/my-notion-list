import type { PromptBadgeColors } from '@/features/link-prompt/types'

const PROMPT_COLORS: Record<string, PromptBadgeColors> = {
  default: { bg: '#f4f4f5', border: '#e4e4e7', text: '#3f3f46' },
  gray: { bg: '#f1f5f9', border: '#e2e8f0', text: '#334155' },
  brown: { bg: '#fef3c7', border: '#fde68a', text: '#92400e' },
  orange: { bg: '#ffedd5', border: '#fed7aa', text: '#9a3412' },
  yellow: { bg: '#fef9c3', border: '#fde047', text: '#854d0e' },
  green: { bg: '#dcfce7', border: '#bbf7d0', text: '#166534' },
  blue: { bg: '#dbeafe', border: '#bfdbfe', text: '#1e40af' },
  purple: { bg: '#ede9fe', border: '#ddd6fe', text: '#5b21b6' },
  pink: { bg: '#fce7f3', border: '#fbcfe8', text: '#9d174d' },
  red: { bg: '#fee2e2', border: '#fecaca', text: '#991b1b' },
}

export function resolvePromptBadgeColors(color?: string): PromptBadgeColors {
  return PROMPT_COLORS[color || ''] || PROMPT_COLORS.default
}
