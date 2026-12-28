import { useRef, useState } from 'react'
import Modal from './Modal'
import { Button } from './Actions'

export default function ConfirmationDialog({
  title,
  description,
  label,
  onConfirm,
  onClose,
}) {
  const submitting = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  function cancel() {
    if (!submitting.current) onClose()
  }
  async function confirm() {
    if (submitting.current) return
    submitting.current = true
    setBusy(true)
    setError('')
    try {
      const failure = await onConfirm()
      if (!failure) return
      setError(failure)
    } catch {
      setError('Unable to save changes. Please try again.')
    }
    submitting.current = false
    setBusy(false)
  }
  return (
    <Modal open title={title} description={description} onClose={cancel}>
      {error && (
        <p role="alert" className="confirmation-error">
          {error}
        </p>
      )}
      <div className="confirmation-actions">
        <Button
          data-initial-focus
          variant="outline"
          disabled={busy}
          onClick={cancel}
        >
          Cancel
        </Button>
        <Button variant="danger" loading={busy} onClick={confirm}>
          {label}
        </Button>
      </div>
    </Modal>
  )
}
