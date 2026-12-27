import { useState } from 'react'
import Modal from '../components/ui/Modal'
import { Button } from '../components/ui/Actions'
import { safeLink } from './document'

export default function LinkDialog({ editor, close }) {
  const existing = editor.getAttributes('link').href
  const [url, setUrl] = useState(existing || '')
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const insert = !existing && editor.state.selection.empty
  function dismiss() {
    close()
    editor.commands.focus()
  }
  function apply(event) {
    event.preventDefault()
    const href = url.trim()
    if (!safeLink(href))
      return setError('Enter a complete http:// or https:// address.')
    // The editor retains its selection while focus is in the native dialog.
    const chain = editor.chain()
    if (insert) {
      chain
        .insertContent({
          type: 'text',
          text: text.trim() || href,
          marks: [{ type: 'link', attrs: { href } }],
        })
        .unsetMark('link', { extendEmptyMarkRange: false })
    } else chain.extendMarkRange('link').setLink({ href })
    chain.run()
    dismiss()
  }
  return (
    <Modal
      open
      onClose={dismiss}
      title={existing ? 'Edit link' : 'Insert link'}
    >
      <form className="link-form stack" onSubmit={apply}>
        {insert && (
          <label>
            Display text
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Use address"
            />
          </label>
        )}
        <label>
          URL
          <input
            inputMode="url"
            placeholder="https://"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        {existing && (
          <div className="row">
            <a href={existing} target="_blank" rel="noopener noreferrer">
              Open link
            </a>
            <Button
              variant="ghost"
              onClick={() => {
                editor.chain().extendMarkRange('link').unsetLink().run()
                dismiss()
              }}
            >
              Remove link
            </Button>
          </div>
        )}
        <div className="row">
          <Button type="submit">Apply</Button>
          <Button variant="outline" onClick={dismiss}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  )
}
