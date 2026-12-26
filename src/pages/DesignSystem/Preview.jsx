import { useEffect, useState } from 'react'
import {
  BookOpen,
  Palette,
  Type,
  Layers,
  Flower2,
  MousePointerClick,
  TextCursorInput,
  SlidersHorizontal,
  Notebook,
  SunMoon,
  Menu,
  X,
} from 'lucide-react'
import BrandLogo from '../../components/common/BrandLogo'
import { DecorativeIllustration } from '../../components/common/Artwork'
import { Divider } from '../../components/layout/Paper'
import { IconButton } from '../../components/ui/Actions'
import flower from '../../assets/illustrations/sidebar-flower.svg'
import { Themes, Buttons, Forms, Controls, Cards } from './Examples'
import {
  Identity,
  Colors,
  Typography,
  Surfaces,
  Illustrations,
} from './Specimens'
import './preview.css'

const sections = [
  ['identity', 'Brand Identity', BookOpen, Identity],
  ['colors', 'Colors', Palette, Colors],
  ['type', 'Typography', Type, Typography],
  ['surfaces', 'Paper Surfaces', Layers, Surfaces],
  ['art', 'Illustrations', Flower2, Illustrations],
  ['buttons', 'Buttons', MousePointerClick, Buttons],
  ['forms', 'Form Components', TextCursorInput, Forms],
  ['controls', 'Interactive Controls', SlidersHorizontal, Controls],
  ['cards', 'Sample Paper Cards', Notebook, Cards],
  ['theme', 'Theme Testing', SunMoon, Themes],
]
function Contents() {
  const [open, set] = useState(false)
  const [active, select] = useState('identity')
  useEffect(() => {
    function track() {
      const current = sections.findLast(
        ([id]) =>
          document.getElementById(id).getBoundingClientRect().top <= 130,
      )
      select(
        window.scrollY + innerHeight >=
          document.documentElement.scrollHeight - 2
          ? 'theme'
          : (current?.[0] ?? 'identity'),
      )
    }
    track()
    window.addEventListener('scroll', track, { passive: true })
    return () => window.removeEventListener('scroll', track)
  }, [])
  return (
    <aside
      className="paper side contents"
      onKeyDown={(e) => {
        if (e.key === 'Escape') set(false)
      }}
    >
      <div className="mast">
        <BrandLogo variant="compact" />
        <IconButton
          label="Contents"
          aria-expanded={open}
          onClick={() => set(!open)}
        >
          {open ? <X /> : <Menu />}
        </IconButton>
      </div>
      <nav aria-label="Preview sections" className={open ? 'expanded' : ''}>
        {sections.map(([id, title, Icon]) => (
          <a
            key={id}
            href={'#' + id}
            aria-current={active === id ? 'location' : undefined}
            onClick={() => set(false)}
          >
            <Icon />
            {title}
          </a>
        ))}
      </nav>
      <DecorativeIllustration src={flower} className="flowers" />
    </aside>
  )
}
export default function Preview() {
  return (
    <div className="preview">
      <Contents />
      <main>
        <header>
          <h1>Design System</h1>
          <Themes label="Preview theme" />
        </header>
        {sections.map(([id, title, , Example]) => (
          <section id={id} key={id}>
            <Divider>
              <h2>{title}</h2>
            </Divider>
            <Example />
          </section>
        ))}
      </main>
    </div>
  )
}
