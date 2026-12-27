import { useState } from 'react'
import { TextCursorInput } from 'lucide-react'
import { Button, IconButton } from '../components/ui/Actions'
import Modal from '../components/ui/Modal'

export default function AlternativeText({ value, change }) {
  const [draft, setDraft] = useState(null)
  function close() {
    setDraft(null)
  }
  return (
    <>
      <IconButton
        label="Edit alternative text"
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true })
          setDraft(value ?? '')
        }}
      >
        <TextCursorInput />
      </IconButton>
      {draft !== null && (
        <Modal open title="Image description" onClose={close}>
          <form
            className="stack link-form"
            onSubmit={(event) => {
              event.preventDefault()
              change('alt', draft.trim())
              close()
            }}
          >
            <label>
              Alternative text
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
              />
            </label>
            <div className="row">
              <Button type="submit">Save</Button>
              <Button variant="outline" onClick={close}>
                Cancel
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
