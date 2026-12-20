import { Button } from '@heroui/button'
import { Modal, ModalBody, ModalContent, ModalFooter, ModalHeader } from '@heroui/modal'
import type { ThemeMode } from '@/shared/theme/types'

type ThemeReloadDialogProps = {
  isOpen: boolean
  themeMode: ThemeMode | null
  onCancel: () => void
  onConfirm: () => void
}

export function ThemeReloadDialog({
  isOpen,
  themeMode,
  onCancel,
  onConfirm,
}: ThemeReloadDialogProps) {
  if (!isOpen || !themeMode) return null

  const modeLabel = themeMode === 'dark' ? 'dark mode' : 'light mode'

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onCancel()
      }}
      classNames={{
        backdrop: 'options-dialog-backdrop',
        base: 'options-dialog',
        header: 'options-dialog-header',
        body: 'options-dialog-body',
        footer: 'options-dialog-footer',
        closeButton: 'options-dialog-close',
      }}
      hideCloseButton
      size="md"
    >
      <ModalContent>
        <>
          <ModalHeader className="options-dialog-title">Apply {modeLabel}?</ModalHeader>
          <ModalBody>
            <p className="options-dialog-text">
              The extension will reload so Settings, popup, and modal all reopen with the new
              theme.
            </p>
          </ModalBody>
          <ModalFooter>
            <Button
              className="options-btn options-btn--ghost"
              variant="bordered"
              size="sm"
              onPress={onCancel}
            >
              Cancel
            </Button>
            <Button className="options-btn" size="sm" onPress={onConfirm}>
              Apply and reload
            </Button>
          </ModalFooter>
        </>
      </ModalContent>
    </Modal>
  )
}
