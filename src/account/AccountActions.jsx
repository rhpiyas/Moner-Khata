import { useState } from 'react'
import { Lock, LogOut, Trash2, ChevronRight, TriangleAlert } from 'lucide-react'
import { useOutletContext } from 'react-router-dom'
import { newPassword, confirmation } from '../utils/authValidation'
import { Button } from '../components/ui/Actions'
import Modal from '../components/ui/Modal'
import { TextInput, PasswordInput } from '../components/ui/Fields'
import { useAccount } from './useAccount'

function PasswordDemo({ close, finish }) {
  const [errors, set] = useState({})
  function validate(event) {
    event.preventDefault()
    const { current, password, confirm } = Object.fromEntries(
      new FormData(event.currentTarget),
    )
    const issues = {
      current: newPassword(current),
      password:
        newPassword(password) ||
        (password === current ? 'Choose a different new password.' : undefined),
      confirm: confirmation(confirm, { password }),
    }
    const invalid = Object.keys(issues).find((key) => issues[key])
    if (invalid) {
      set(issues)
      event.currentTarget.elements.namedItem(invalid).focus()
      return
    }
    finish('Demo complete. Your password has not changed.')
  }
  return (
    <Modal
      open
      title="Change password"
      onClose={close}
      description="Demo only. Use dummy values. A server is required to check or change passwords."
    >
      <form
        autoComplete="off"
        className="stack password-demo"
        onSubmit={validate}
      >
        {Object.entries({
          current: 'Current password',
          password: 'New password',
          confirm: 'Confirm new password',
        }).map(([key, label]) => (
          <PasswordInput
            key={key}
            name={key}
            label={label}
            data-initial-focus={key === 'current' || undefined}
            autoComplete="off"
            error={errors[key]}
            onChange={() => set({ ...errors, [key]: undefined })}
          />
        ))}
        <div className="row account-buttons">
          <Button variant="outline" data-dismiss>
            Cancel
          </Button>
          <Button type="submit">Update password</Button>
        </div>
      </form>
    </Modal>
  )
}

function DeleteDemo({ close, finish }) {
  const [value, set] = useState('')
  return (
    <Modal
      open
      title={
        <>
          <TriangleAlert /> Delete account?
        </>
      }
      onClose={close}
      description="Account deletion would permanently remove your notes and photos. This demo has no account server. Your data and session will stay intact."
    >
      <TextInput
        label="Type DELETE to try the demo"
        autoComplete="off"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      <div className="confirmation-actions">
        <Button data-initial-focus variant="outline" data-dismiss>
          Cancel
        </Button>
        <Button
          variant="danger"
          disabled={value !== 'DELETE'}
          onClick={() =>
            finish('Demo complete. No account or local data was deleted.')
          }
        >
          Delete account
        </Button>
      </div>
    </Modal>
  )
}
export default function AccountActions() {
  const { requestLogout, identity } = useAccount()
  const { notify } = useOutletContext()
  const [dialog, show] = useState(null)
  const close = () => show(null)
  function finish(message) {
    close()
    notify({ message })
  }
  return (
    <section className="preferences">
      <h2>Account</h2>
      {!identity.scope && (
        <button className="setting" onClick={() => show('password')}>
          <Lock />
          Change password
          <ChevronRight />
        </button>
      )}
      <button className="setting" onClick={requestLogout}>
        <LogOut />
        Log out
        <ChevronRight />
      </button>
      {!identity.scope && (
        <button className="setting destructive" onClick={() => show('delete')}>
          <Trash2 />
          Delete account
          <ChevronRight />
        </button>
      )}
      {dialog === 'password' && <PasswordDemo {...{ close, finish }} />}
      {dialog === 'delete' && <DeleteDemo {...{ close, finish }} />}
    </section>
  )
}
