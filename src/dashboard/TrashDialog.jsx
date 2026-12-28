import { Trash2 } from 'lucide-react'
import { useOutletContext } from 'react-router-dom'
import ConfirmationDialog from '../components/ui/ConfirmationDialog'

export default function TrashDialog({
  targets,
  all = false,
  filtered,
  clear,
  close,
  notify,
}) {
  const { repository } = useOutletContext()
  async function remove() {
    const result = await repository.deleteForever(targets, { all })
    if (result === 'failed')
      return (
        (all ? 'Unable to empty Trash.' : 'Unable to delete note.') +
        ' Check device storage and try again.'
      )
    if (result === 'deleted' && all) clear()
    close()
    notify(
      result === 'changed'
        ? {
            message: 'Trash changed. Review the notes and try again.',
            error: true,
          }
        : { message: all ? 'Trash emptied' : 'Note permanently deleted' },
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
          {all ? 'Empty Trash?' : 'Delete this note forever?'}
        </>
      }
      description={
        all ? (
          <>
            {targets.length === 1
              ? 'The 1 note'
              : 'All ' + targets.length + ' notes'}{' '}
            in Trash will be permanently deleted
            {filtered ? ', including notes hidden by your current search' : ''}.
            This action cannot be undone.
          </>
        ) : (
          <>
            <bdi>“{targets[0].title.trim() || 'Untitled note'}”</bdi>This note
            will be permanently deleted. This action cannot be undone.
          </>
        )
      }
      label={all ? 'Empty Trash' : 'Delete Forever'}
      onClose={close}
      onConfirm={remove}
    />
  )
}
