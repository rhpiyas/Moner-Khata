import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { TaskList, TaskItem } from '@tiptap/extension-list'
import { Placeholder } from '@tiptap/extensions'
import { ReactNodeViewRenderer } from '@tiptap/react'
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
