import { ImageFailures } from './usePictures'
import { useContext, useEffect, useRef } from 'react'
import AlternativeText from './AlternativeText'
import ResizeHandle from './ResizeHandle'
import { closeHistory } from '@tiptap/pm/history'
import { Selection } from '@tiptap/pm/state'
import { NodeViewWrapper } from '@tiptap/react'
import { AlignLeft, AlignCenter, AlignRight, Trash2 } from 'lucide-react'
import { sampleNotes } from '../dashboard/sampleNotes'
import LocalImage from '../components/common/LocalImage'
import { IconButton } from '../components/ui/Actions'
import './picture.css'

const alignments = [
  ['left', AlignLeft],
  ['center', AlignCenter],
  ['right', AlignRight],
]
const sizes = [
  [25, 'Small'],
  [50, 'Medium'],
  [75, 'Large'],
  [100, 'Full'],
]

export default function Picture({
  node,
  deleteNode,
  editor,
  selected,
  getPos,
}) {
  const { src, alt, width, height, widthPercent, alignment } = node.attrs
  const reportMissing = useContext(ImageFailures)
  const sample = sampleNotes.find((n) => 'sample:' + n.id === src)
  const frame = useRef(null)
  const tools = useRef(null)
  function change(attribute, value) {
    const pos = getPos()
    if (typeof pos !== 'number' || node.attrs[attribute] === value) return
    // One attribute transaction per operation, independent of adjacent edits.
    const tr = closeHistory(editor.state.tr)
    editor.view.dispatch(tr.setNodeAttribute(pos, attribute, value))
    editor.view.dispatch(closeHistory(editor.state.tr))
  }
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
          : parent.contains(event.target) ||
            event.target.closest('.history-tool')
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
      // Skip adjacent pictures when leaving image controls.
      const text =
        Selection.findFrom(doc.resolve(pos + node.nodeSize), 1, true) ??
        Selection.findFrom(doc.resolve(pos), -1, true)
      if (text) editor.view.dispatch(tr.setSelection(text))
      if (escape) frame.current?.focus({ preventScroll: true })
    }
    document.addEventListener('click', dismiss, true)
    document.addEventListener('keydown', dismiss, true)
    return () => {
      document.removeEventListener('click', dismiss, true)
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
          {alignments.map(([side, Icon]) => (
            <IconButton
              key={side}
              label={'Align ' + side}
              aria-pressed={side === alignment}
              onClick={() => change('alignment', side)}
            >
              <Icon />
            </IconButton>
          ))}
          <select
            aria-label="Image size"
            title="Image size"
            value={widthPercent ?? ''}
            onChange={(e) =>
              change('widthPercent', Number(e.target.value) || null)
            }
          >
            <option value="">Reset</option>
            {sizes.map(([value, label]) => (
              <option key={label} value={value}>
                {label}
              </option>
            ))}
            {widthPercent &&
              !sizes.some(([value]) => value === widthPercent) && (
                <option value={widthPercent}>{widthPercent}%</option>
              )}
          </select>
          <AlternativeText value={alt ?? sample?.title} change={change} />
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
        data-align={alignment}
        style={{
          width: widthPercent ? widthPercent + '%' : undefined,
          maxWidth: sample
            ? 'min(100%, 480px)'
            : width > 0
              ? 'min(100%, ' + Number(width) + 'px)'
              : undefined,
        }}
        role="group"
        aria-label="Edit image"
        tabIndex={0}
        onClick={(event) => {
          if (!event.target.closest('button')) select()
        }}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return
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
            reportMissing={reportMissing}
            id={src}
            alt={alt}
            width={Number(width) || undefined}
            height={Number(height) || undefined}
          />
        )}
        {selected && <ResizeHandle alignment={alignment} commit={change} />}
      </div>
    </NodeViewWrapper>
  )
}
