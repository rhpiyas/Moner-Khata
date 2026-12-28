import { Check } from 'lucide-react'
import { useTheme } from '../hooks/useTheme'
import flower from '../assets/illustrations/sidebar-flower.svg'
import mountain from '../assets/demo/mountain.svg'
import logo from '../assets/branding/logo.svg'
const cards = [
  'Weekly priorities',
  'Book ideas',
  'Weekend trip',
  'Reading list',
  'Garden notes',
  'My journal',
]
function Miniature({ mode }) {
  return (
    <span className="mini paper" data-theme={mode}>
      <span className="mini-nav">
        <strong>
          <img className="art" src={logo} alt="" />
          MonerKhata
        </strong>
        ▣ All Notes
        <br />
        ☆ Favorites
        <br />
        ♧ Trash
        <img className="art" src={flower} alt="" />
      </span>
      <span className="mini-notes">
        <strong>All Notes</strong>
        {cards.map((title, i) => (
          <span key={title}>
            <b>{title}</b>
            {i === 2 ? (
              <img className="art" src={mountain} alt="" />
            ) : (
              <>
                Review notes
                <br />
                Plan the week
                <br />
                New ideas
              </>
            )}
          </span>
        ))}
      </span>
    </span>
  )
}
export default function Appearance() {
  const { theme, setTheme } = useTheme()
  return (
    <div className="appearance" role="radiogroup" aria-label="Appearance">
      {['Paper', 'Dark', 'System'].map((label) => {
        const value = label.toLowerCase()
        return (
          <label key={value}>
            <input
              type="radio"
              className="sr-only"
              name="appearance"
              value={value}
              checked={theme === value}
              onChange={() => setTheme(value)}
            />
            <span className="preview" aria-hidden="true">
              {value !== 'dark' && <Miniature mode="paper" />}
              {value !== 'paper' && <Miniature mode="dark" />}
            </span>
            {theme === value && <Check />}
            {label}
          </label>
        )
      })}
    </div>
  )
}
