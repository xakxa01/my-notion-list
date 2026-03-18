import { LinkPromptView } from '@/features/link-prompt/components/LinkPromptView'
import { useLinkPrompt } from '@/features/link-prompt/hooks/useLinkPrompt'

type LinkPromptPageProps = {
  onRequestClose: (cancel: boolean) => void
}

export function LinkPromptPage({ onRequestClose }: LinkPromptPageProps) {
  const controller = useLinkPrompt(onRequestClose)
  return <LinkPromptView state={controller.state} actions={controller.actions} />
}
