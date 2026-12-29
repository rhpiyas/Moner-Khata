import { useEffect } from 'react'
import { useBlocker } from 'react-router-dom'
import Modal from '../components/ui/Modal'
import { Button } from '../components/ui/Actions'

export default function LeaveGuard({ dirty, pending, save, error }) {
  const blocker = useBlocker(
    ({ nextLocation }) => dirty && nextLocation.pathname !== '/profile',
  )
  useEffect(() => {
    if (!dirty) return
    function warn(event) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  if (blocker.state !== 'blocked') return null
  if (pending || !dirty)
    return (
      <Modal
        open
        title={pending ? 'Saving profile…' : 'Profile saved'}
        onClose={pending ? () => {} : blocker.reset}
      >
        {!pending && <Button onClick={blocker.reset}>Stay here</Button>}
        {!pending && <Button onClick={blocker.proceed}>Continue</Button>}
      </Modal>
    )
  return (
    <Modal
      open
      onClose={blocker.reset}
      title="Save your changes?"
      description="Your profile changes have not been saved."
    >
      {error && <p role="alert">{error}</p>}
      <div className="row account-buttons">
        <Button data-initial-focus variant="outline" onClick={blocker.reset}>
          Keep editing
        </Button>
        <Button variant="danger" onClick={blocker.proceed}>
          Discard changes
        </Button>
        <Button
          disabled={!save}
          onClick={async () => {
            if (await save()) blocker.proceed()
          }}
        >
          Save and leave
        </Button>
      </div>
    </Modal>
  )
}
