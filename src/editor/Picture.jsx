import { useEffect, useRef } from 'react'
import { closeHistory } from '@tiptap/pm/history'
import { Selection } from '@tiptap/pm/state'
import { NodeViewWrapper } from '@tiptap/react'
import { Trash2 } from 'lucide-react'
import { sampleNotes } from '../dashboard/sampleNotes'
import LocalImage from '../components/common/LocalImage'
import { IconButton } from '../components/ui/Actions'
import './picture.css'

export default function Picture({
  node,
  deleteNode,
  editor,
  selected,
  getPos,
}) {
  const { src, alt, width, height } = node.attrs
  const sample = sampleNotes.find((n) => 'sample:' + n.id === src)
  const frame = useRef(null)
  const tools = useRef(null)
  function select() {
    const pos = getPos()
    if (typeof pos === 'number') editor.commands.setNodeSelection(pos)
  }

  useEffect(() => {
    if (!selected) return
    const bar = tools.current
    const parent = bar.parentElement
    const bounds = bar.getBoundingClientRect()
    if (bounds.bottom > innerHeight - 88)
      bar.scrollIntoView({ block: 'nearest' })
    function dismiss(event) {
      const escape = event.type === 'keydown'
      if (
        escape
          ? event.key !== 'Escape' || event.target.closest('dialog')
          : parent.contains(event.target)
      )
        return
      const pos = getPos()
      if (
        editor.isDestroyed ||
        typeof pos !== 'number' ||
        editor.state.selection.from !== pos
      )
        return
      const { tr, doc } = editor.state
      editor.view.dispatch(
        tr.setSelection(Selection.near(doc.resolve(pos + node.nodeSize))),
      )
      if (escape) frame.current?.focus({ preventScroll: true })
    }
    document.addEventListener('pointerdown', dismiss, true)
    document.addEventListener('keydown', dismiss, true)
    return () => {
      document.removeEventListener('pointerdown', dismiss, true)
      document.removeEventListener('keydown', dismiss, true)
    }
  }, [selected, editor, getPos, node.nodeSize])

  return (
    <NodeViewWrapper className="picture" contentEditable={false}>
      {selected && (
        <div
          ref={tools}
          role="group"
          aria-label="Image controls"
          className="picture-tools paper elevated"
        >
          <IconButton
            label="Remove image"
            onClick={() => {
              editor.view.dispatch(closeHistory(editor.state.tr))
              deleteNode()
              editor.commands.focus()
            }}
          >
            <Trash2 />
          </IconButton>
        </div>
      )}
      <div
        ref={frame}
        className="picture-frame"
        role="group"
        aria-label="Edit image"
        tabIndex={0}
        onClick={select}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            select()
            requestAnimationFrame(() =>
              tools.current?.querySelector('button')?.focus(),
            )
          }
        }}
      >
        {sample?.image ? (
          <img className="art" src={sample.image} alt={alt ?? sample.title} />
        ) : (
          <LocalImage
            key={src}
            id={src}
            alt={alt}
            width={Number(width) || undefined}
            height={Number(height) || undefined}
          />
        )}
      </div>
    </NodeViewWrapper>
  )
}
