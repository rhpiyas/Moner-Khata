import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Check, Lock, Pencil } from 'lucide-react'
import { TextInput, TextArea } from '../components/ui/Fields'
import { Button } from '../components/ui/Actions'
import { Avatar, Badge } from '../components/ui/Indicators'
import branch from '../assets/illustrations/profile-branch.svg'
import { validateProfile } from '../services/profile'
import PhotoPicker from './PhotoPicker'
import { useAccount, usePhoto } from './useAccount'
import LeaveGuard from './LeaveGuard'
import AccountPage from './AccountPage'
export default function Profile() {
  const account = useAccount()
  const { identity, profile, save } = account
  const { notify } = useOutletContext()
  const [edits, setEdits] = useState(null)
  const draft = edits ?? profile
  const [pending, busy] = useState(false)
  const [error, report] = useState('')
  const invalid = validateProfile(draft)
  const preview = usePhoto(draft.avatar instanceof Blob ? draft.avatar : null)
  const { photo, missing } =
    draft.avatar && draft.avatar === profile.avatar ? account : preview
  const dirty =
    draft.avatar !== profile.avatar ||
    draft.name.trim() !== profile.name ||
    draft.bio !== profile.bio
  function cancel() {
    setEdits(null)
    report('')
  }
  async function submit(event) {
    event?.preventDefault()
    if (!dirty || invalid || pending) return
    busy(true)
    try {
      await save(draft)
      setEdits(null)
      report('')
      notify({ message: 'Profile updated' })
      return true
    } catch (error) {
      report(
        error?.message?.startsWith('Profile changed')
          ? error.message
          : 'Could not save your profile. Check device storage and try again.',
      )
    } finally {
      busy(false)
    }
  }
  return (
    <AccountPage title="My Profile">
      <LeaveGuard
        dirty={dirty}
        pending={pending}
        save={invalid ? null : submit}
        error={error}
      />
      {profile.unreadable && (
        <p role="alert">
          Your saved profile could not be read. We’ve kept the original data.
          Check storage before retrying.
        </p>
      )}
      <form className="paper card panel stack profile" onSubmit={submit}>
        <header>
          <Avatar
            src={draft.avatar ? photo : identity.photo}
            name={profile.name}
            size={132}
          />
          <div className="stack">
            <h2 dir="auto">{profile.name}</h2>
            <PhotoPicker
              disabled={pending}
              hasPhoto={!!draft.avatar}
              onChange={(avatar) => setEdits({ ...draft, avatar })}
            />
            {missing && (
              <small role="alert">
                Photo unavailable. Choose a replacement or remove it.
              </small>
            )}
          </div>
          <img className="art branch" aria-hidden="true" alt="" src={branch} />
        </header>
        <TextInput
          disabled={pending}
          label="Full name"
          required
          value={draft.name}
          autoComplete="name"
          trailing={<Pencil />}
          error={invalid}
          onChange={(e) => setEdits({ ...draft, name: e.target.value })}
        />
        <TextInput
          label={
            <>
              Email address{' '}
              {identity.verified && (
                <Badge>
                  <Check /> Verified
                </Badge>
              )}
            </>
          }
          readOnly
          value={identity.email}
          placeholder="Unavailable"
          trailing={<Lock />}
        />
        <TextArea
          disabled={pending}
          label="Bio"
          rows={3}
          placeholder="Write a little about yourself..."
          maxLength={250}
          value={draft.bio}
          helper={draft.bio.length + ' / 250'}
          onChange={(e) => setEdits({ ...draft, bio: e.target.value })}
        />
        {error && <p role="alert">{error}</p>}
        <div className="row account-buttons">
          <Button variant="outline" disabled={pending} onClick={cancel}>
            Cancel
          </Button>
          <Button
            type="submit"
            loading={pending}
            disabled={!dirty || !!invalid}
          >
            Save changes
          </Button>
        </div>
      </form>
    </AccountPage>
  )
}
