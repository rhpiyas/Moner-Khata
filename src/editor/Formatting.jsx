import { useState, useEffect } from 'react'
import LinkDialog from './LinkDialog'
import { useEditorState } from '@tiptap/react'
import {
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

const tools = [
  ['Bold', Bold, 'bold', 'toggleBold', 'B'],
  ['Italic', Italic, 'italic', 'toggleItalic', 'I'],
  ['Underline', Underline, 'underline', 'toggleUnderline', 'U'],
  ['Checklist', ListChecks, 'taskList', 'toggleTaskList'],
]
const more = [
  ['Heading 2', Heading2, 'heading', 'toggleHeading', { level: 2 }],
  ['Heading 3', Heading3, 'heading', 'toggleHeading', { level: 3 }],
  ['Normal paragraph', Pilcrow, 'paragraph', 'setParagraph'],
  ['Bullet list', List, 'bulletList', 'toggleBulletList'],
  ['Numbered list', ListOrdered, 'orderedList', 'toggleOrderedList'],
  ['Undo', Undo2, null, 'undo'],
  ['Redo', Redo2, null, 'redo'],
  ['Clear formatting', RemoveFormatting, null, 'clearNodes'],
]

export default function Formatting({ editor }) {
  const [link, setLink] = useState(false)
  useEffect(() => {
    const dom = editor.view.dom
    function shortcut(event) {
      if (
        event.isComposing ||
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== 'k'
      )
        return
      event.preventDefault()
      setLink(true)
    }
    dom.addEventListener('keydown', shortcut, true)
    return () => dom.removeEventListener('keydown', shortcut, true)
  }, [editor])
  const current = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      active: tools.map(([, , name]) => e.isActive(name)),
      extra: more.map(([, , name, , attrs]) =>
        name ? e.isActive(name, attrs) : undefined,
      ),
      link: e.isActive('link'),
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  })
  function run(command, attrs) {
    const chain = editor.chain().focus()
    if (command === 'clearNodes') chain.unsetAllMarks()
    chain[command](attrs).run()
  }
  return (
    <div className="format-strip paper">
      <div className="format" role="group" aria-label="Text formatting">
        {tools.map(([label, Icon, name, command, key], i) => (
          <IconButton
            key={name}
            label={label}
            title={key ? label + ' (Ctrl/⌘+' + key + ')' : label}
            aria-pressed={current.active[i]}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => run(command)}
          >
            <Icon />
          </IconButton>
        ))}
        <IconButton
          label="Insert link"
          title="Insert or edit link (Ctrl/⌘+K)"
          aria-pressed={current.link}
          onClick={() => setLink(true)}
        >
          <Link2 />
        </IconButton>
        {link && <LinkDialog editor={editor} close={() => setLink(false)} />}
        <ActionMenu label="More formatting" icon={<ChevronDown />}>
          {more.map(([label, Icon, , command, attrs], i) => (
            <button
              key={label}
              disabled={current[command] === false}
              aria-pressed={current.extra[i]}
              onClick={() => run(command, attrs)}
            >
              <Icon />
              {label}
            </button>
          ))}
        </ActionMenu>
      </div>
    </div>
  )
}
