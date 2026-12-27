import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { TaskList, TaskItem } from '@tiptap/extension-list'
import { Placeholder } from '@tiptap/extensions'
import { Fragment, Slice } from '@tiptap/pm/model'
import { getSchema, ReactNodeViewRenderer } from '@tiptap/react'
import Picture from './Picture'
import { safeLink } from './document'

export const extensions = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
    link: {
      openOnClick: false,
      autolink: false,
      linkOnPaste: false,
      isAllowedUri: safeLink,
      HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' },
    },
  }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Placeholder.configure({ placeholder: 'Start writing your thoughts...' }),
  Image.extend({
    // Intrinsic pixel dimensions and the shared image key never change on resize.
    addAttributes() {
      return {
        ...this.parent(),
        widthPercent: { default: null },
        alignment: { default: 'left' },
      }
    },
    // Only admit images through our validated blob store, never remote paste URLs.
    parseHTML: () => [],
    renderHTML: ({ node }) => [
      'span',
      { 'data-picture': node.attrs.src },
      'Image',
    ],
    addInputRules: () => [],
    addNodeView: () => ReactNodeViewRenderer(Picture),
  }),
]

const schema = getSchema(extensions)
const checked = new WeakSet()
export function checkDocument(doc) {
  if (checked.has(doc)) return true
  try {
    schema.nodeFromJSON(doc).check()
    checked.add(doc)
    return true
  } catch {
    return false
  }
}

// Keep supported inline formatting, but discard external classes and link targets.
export function cleanPaste(slice) {
  function clean(fragment) {
    const nodes = []
    fragment.forEach((node) => {
      const marks = node.marks.map((mark) =>
        mark.type.name === 'link'
          ? mark.type.create({ href: mark.attrs.href })
          : mark,
      )
      nodes.push(node.copy(clean(node.content)).mark(marks))
    })
    return Fragment.fromArray(nodes)
  }
  return new Slice(clean(slice.content), slice.openStart, slice.openEnd)
}
