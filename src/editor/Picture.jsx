import { closeHistory } from '@tiptap/pm/history'
import { NodeViewWrapper } from '@tiptap/react'
import { X } from 'lucide-react'
import { sampleNotes } from '../dashboard/sampleNotes'
import LocalImage from '../components/common/LocalImage'
import { IconButton } from '../components/ui/Actions'

export default function Picture({ node, deleteNode, editor }) {
  const { src, alt, width, height } = node.attrs
  const sample = sampleNotes.find((n) => 'sample:' + n.id === src)
  return (
    <NodeViewWrapper className="picture" contentEditable={false}>
      {sample?.image ? (
        <img className="art" src={sample.image} alt={sample.title} />
      ) : (
        <LocalImage
          key={src}
          id={src}
          alt={alt}
          width={Number(width) || undefined}
          height={Number(height) || undefined}
        />
      )}
      <IconButton
        label="Remove image"
        onClick={() => {
          editor.view.dispatch(closeHistory(editor.state.tr))
          deleteNode()
          editor.commands.focus()
        }}
      >
        <X />
      </IconButton>
    </NodeViewWrapper>
  )
}
