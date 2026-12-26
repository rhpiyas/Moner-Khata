import logo from '../../assets/branding/logo.svg'
import './brand.css'
export default function BrandLogo({
  variant = 'full',
  tagline = variant === 'auth',
}) {
  return (
    <div className={'brand ' + variant}>
      <div className="signature">
        <span
          role={variant === 'icon' ? 'img' : undefined}
          aria-label={variant === 'icon' ? 'MonerKhata' : undefined}
          style={{ maskImage: 'url(' + logo + ')' }}
        />
        {variant !== 'icon' && (
          <strong>
            MonerKhata
            <svg aria-hidden="true" viewBox="0 0 120 15">
              <path d="M2 13Q43 -4 118 9Q53 2 2 13" fill="currentColor" />
            </svg>
          </strong>
        )}
      </div>
      {tagline && <p lang="bn">মনের কথা, মনের খাতায়।</p>}
    </div>
  )
}
