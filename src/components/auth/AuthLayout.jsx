import { Outlet } from 'react-router-dom'
import BrandLogo from '../common/BrandLogo'
import { DecorativeIllustration } from '../common/Artwork'
import { BookmarkRibbon, PaperSurface } from '../layout/Paper'
import journal from '../../assets/illustrations/auth-journal.svg'
import leaf from '../../assets/illustrations/decorative-leaf.svg'
import './journal.css'

function AuthBranding() {
  return (
    <PaperSurface surface="auth" className="auth-cover">
      <BrandLogo />
      <DecorativeIllustration className="auth-journal" src={journal} />
      <p lang="bn">মনের কথা, মনের খাতায়।</p>
    </PaperSurface>
  )
}

export default function AuthLayout() {
  return (
    <main className="auth-book rise">
      <AuthBranding />
      <BookmarkRibbon />
      <DecorativeIllustration src={leaf} className="auth-leaf" />
      <div className="auth-page">
        <Outlet />
      </div>
    </main>
  )
}
