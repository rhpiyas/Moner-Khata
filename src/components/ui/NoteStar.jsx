import { useLayoutEffect, useRef } from 'react'
import { Star } from 'lucide-react'

export default function NoteStar({ selected }) {
  const previous = useRef(selected)
  const icon = useRef(null)
  useLayoutEffect(() => {
    if (previous.current === selected) return
    previous.current = selected
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    icon.current.animate(
      { scale: [1, selected ? 1.15 : 0.9, 1] },
      { duration: 210, easing: 'ease-out' },
    )
  }, [selected])
  return <Star ref={icon} fill={selected ? 'var(--star)' : 'transparent'} />
}
