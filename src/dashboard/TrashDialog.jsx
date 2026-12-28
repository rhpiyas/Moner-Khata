import { Trash2 } from 'lucide-react'
import { useOutletContext } from 'react-router-dom'
import ConfirmationDialog from '../components/ui/ConfirmationDialog'

export default function TrashDialog({ targets, close, notify }) {
  const { repository } = useOutletContext()
  async function remove() {
    const result = await repository.deleteForever(targets)
    if (result === 'failed')
      return 'Unable to delete note. Check device storage and try again.'
    close()
    notify(
      result === 'changed'
        ? {
            message: 'Trash changed. Review the notes and try again.',
            error: true,
          }
        : { message: 'Note permanently deleted' },
    )
    requestAnimationFrame(() =>
      document
        .querySelector('.notes-tools input')
        ?.focus({ preventScroll: true }),
    )
  }
  return (
    <ConfirmationDialog
      title={
        <>
          <Trash2 />
          Delete this note forever?
        </>
      }
      description={
        <>
          <bdi>“{targets[0].title.trim() || 'Untitled note'}”</bdi>This note
          will be permanently deleted. This action cannot be undone.
        </>
      }
      label="Delete Forever"
      onClose={close}
      onConfirm={remove}
    />
  )
}
