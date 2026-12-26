import BrandLogo from '../../components/common/BrandLogo'
import { PaperCard, PaperSurface } from '../../components/layout/Paper'
import { DecorativeIllustration } from '../../components/common/Artwork'
import journal from '../../assets/illustrations/auth-journal.svg'
const files = import.meta.glob(
  '../../assets/{demo,illustrations,empty-states}/*.svg',
  { eager: true, import: 'default' },
)
export function Identity() {
  return (
    <PaperCard ribbon padding="0" className="identity">
      <div className="spread">
        <BrandLogo variant="auth" />
        <DecorativeIllustration
          src={journal}
          alt="An open journal with a fountain pen and flowering sprigs"
        />
      </div>
      <div className="marks">
        <div>
          <BrandLogo variant="compact" />
          <small>Compact logo</small>
        </div>
        <div>
          <BrandLogo variant="icon" />
          <small>Logo mark</small>
        </div>
        <div>
          <img width="40" src="/favicon.svg" alt="MonerKhata" />
          <small>Favicon</small>
        </div>
      </div>
    </PaperCard>
  )
}
const colors = {
  background: 'Paper',
  'sidebar-bg': 'Sidebar',
  card: 'Card',
  text: 'Ink',
  primary: 'Primary',
  secondary: 'Sage',
  accent: 'Accent',
  border: 'Border',
}
export function Colors() {
  return (
    <div className="stack">
      {['paper', 'dark'].map((mode) => (
        <div key={mode}>
          <h3>{mode === 'paper' ? 'Light paper' : 'Dark paper'}</h3>
          <div className="swatches">
            {Object.entries(colors).map(([token, name]) => (
              <div key={token}>
                <span
                  data-theme={mode}
                  style={{ background: 'var(--' + token + ')' }}
                />
                {name}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
export function Typography() {
  return (
    <div className="columns">
      <div className="stack">
        <h3 className="display">Pages of a journal</h3>
        <p>A quiet space for thoughts, sketches and everyday discoveries.</p>
        <small>Lora · Source Serif 4</small>
      </div>
      <div className="stack">
        <h3 className="display" lang="bn">
          মনের খাতা
        </h3>
        <p lang="bn">আজ বিকেলে বৃষ্টি হলো। জানালার পাশে বসে চা খেলাম।</p>
        <small>
          Noto Serif Bengali · <span lang="bn">বাংলা ও ইংরেজি</span>
        </small>
      </div>
    </div>
  )
}
export function Surfaces() {
  return (
    <div className="gallery">
      {Object.entries({
        app: 'Application',
        side: 'Sidebar',
        card: 'Note card',
        editor: 'Ruled editor',
        auth: 'Book spine',
        elevated: 'Elevated panel',
      }).map(([surface, name]) => (
        <PaperSurface key={surface} surface={surface} className="material">
          <div className={surface === 'editor' ? 'ruled' : ''}>{name}</div>
        </PaperSurface>
      ))}
    </div>
  )
}
export function Illustrations() {
  return (
    <div className="gallery artworks">
      {Object.entries(files).map(([path, src]) => (
        <figure key={path}>
          <DecorativeIllustration src={src} />
          <figcaption>
            {path.split('/').pop().replace('.svg', '').replaceAll('-', ' ')}
          </figcaption>
        </figure>
      ))}
    </div>
  )
}
