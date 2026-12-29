import { useRef } from 'react'
import { closeHistory } from '@tiptap/pm/history'
import { AllSelection, Selection } from '@tiptap/pm/state'
import LinkDialog from './LinkDialog'
import { useEditorState } from '@tiptap/react'
import {
  ImagePlus,
  Link2,
  Bold,
  Italic,
  Underline,
  ListChecks,
  Heading2,
  Heading3,
  Pilcrow,
  List,
  ListOrdered,
  Undo2,
  Redo2,
  RemoveFormatting,
  ChevronDown,
} from 'lucide-react'
import ActionMenu from '../dashboard/ActionMenu'
import { IconButton } from '../components/ui/Actions'

const marks = [
  ['Bold', Bold, 'bold', 'toggleBold', 'B'],
  ['Italic', Italic, 'italic', 'toggleItalic', 'I'],
  ['Underline', Underline, 'underline', 'toggleUnderline', 'U'],
]
const lists = [
  ['Checklist', ListChecks, 'taskList', 'toggleTaskList'],
  ['Bullet list', List, 'bulletList', 'toggleBulletList'],
  ['Numbered list', ListOrdered, 'orderedList', 'toggleOrderedList'],
]
const historyTools = [
  ['Undo', Undo2, 'undo', 'Z'],
  ['Redo', Redo2, 'redo', 'Shift+Z'],
]
const styles = [
  ['Normal paragraph', Pilcrow, 0],
  ['Heading 2', Heading2, 2],
  ['Heading 3', Heading3, 3],
]

// A mapped Select All expands to include Tiptap's new trailing paragraph.
// Keep block commands anchored to the original text during repeated conversions.
function formattingChain(editor) {
  const chain = editor.chain().focus()
  const { doc, selection } = editor.state
  if (selection instanceof AllSelection) {
    const last = doc.lastChild
    const trailing =
      doc.childCount > 1 &&
      last.type.name === 'paragraph' &&
      !last.content.size &&
      doc.child(doc.childCount - 2).type.name !== 'paragraph'
    const end = doc.content.size - (trailing ? last.nodeSize : 0)
    const firstText = Selection.findFrom(doc.resolve(0), 1, true)
    const lastText = Selection.findFrom(doc.resolve(end), -1, true)
    if (firstText && lastText) {
      chain.setTextSelection({ from: firstText.from, to: lastText.to })
    }
  }
  return chain
}

function ParagraphStyle({ level, editor }) {
  const [label] = styles.find(([, , value]) => value === level)
  function select(value) {
    const chain = formattingChain(editor)
    if (value) chain.setHeading({ level: value })
    else chain.setParagraph()
    chain.run()
  }
  return (
    <ActionMenu
      label={`Paragraph style: ${label}`}
      icon={
        <>
          <span>{label}</span>
          <ChevronDown />
        </>
      }
    >
      {styles.map(([name, Icon, value]) => (
        <button
          type="button"
          key={name}
          aria-pressed={level === value}
          onClick={() => select(value)}
        >
          <Icon />
          {name}
        </button>
      ))}
    </ActionMenu>
  )
}

export default function Formatting({ editor, pictures, link, setLink }) {
  const picker = useRef(null)
  const current = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      active: Object.fromEntries(
        [...marks, ...lists].map(([, , name]) => [name, e.isActive(name)]),
      ),
      level: [2, 3].find((level) => e.isActive('heading', { level })) ?? 0,
      link: e.isActive('link'),
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  })
  function run(command) {
    const chain = lists.some((tool) => tool[3] === command)
      ? formattingChain(editor)
      : editor.chain().focus()
    if (command === 'clearNodes') {
      // Undo should restore formatting even immediately after applying it.
      chain
        .command(({ tr }) => {
          closeHistory(tr)
          return true
        })
        .unsetAllMarks()
    }
    chain[command]().run()
  }
  const toggles = (tools) =>
    tools.map(([label, Icon, name, command, key]) => (
      <IconButton
        key={name}
        label={label}
        title={key ? label + ' (Ctrl/⌘+' + key + ')' : label}
        aria-pressed={current.active[name]}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => run(command)}
      >
        <Icon />
      </IconButton>
    ))
  const historyButtons = historyTools.map(([label, Icon, command, key]) => (
    <IconButton
      key={command}
      label={label}
      title={label + ' (Ctrl/⌘+' + key + ')'}
      disabled={!current[command]}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => run(command)}
    >
      <Icon />
    </IconButton>
  ))
  return (
    <div className="format-strip paper">
      <div className="format" role="group" aria-label="Text formatting">
        <div className="format-row">
          <div className="format-group">
            <ParagraphStyle editor={editor} level={current.level} />
          </div>
          <div className="format-group">{toggles(marks)}</div>
        </div>
        <div className="format-row">
          <div className="format-group">{toggles(lists)}</div>
          <div className="format-group">
            <IconButton
              label="Insert link"
              title="Insert or edit link (Ctrl/⌘+K)"
              aria-pressed={current.link}
              onClick={() => setLink(true)}
            >
              <Link2 />
            </IconButton>
            {link && (
              <LinkDialog editor={editor} close={() => setLink(false)} />
            )}
            <IconButton
              label="Insert image"
              disabled={pictures.pending}
              onClick={() => picker.current.click()}
            >
              <ImagePlus />
            </IconButton>
            <input
              hidden
              ref={picker}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              aria-label="Choose images"
              onChange={(e) => {
                pictures.insert(Array.from(e.target.files))
                e.target.value = ''
              }}
            />
          </div>
          <div className="format-group history-tool">{historyButtons}</div>
          <div className="format-group">
            <IconButton
              label="Clear formatting"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => run('clearNodes')}
            >
              <RemoveFormatting />
            </IconButton>
          </div>
        </div>
      </div>
    </div>
  )
}
