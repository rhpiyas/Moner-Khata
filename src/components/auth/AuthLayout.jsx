import { useLayoutEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import AuthTabs from './AuthTabs'
import BrandLogo from '../common/BrandLogo'
import { DecorativeIllustration } from '../common/Artwork'
import { BookmarkRibbon, PaperSurface } from '../layout/Paper'
import journal from '../../assets/illustrations/auth-journal.svg'
import leaf from '../../assets/illustrations/decorative-leaf.svg'
import './journal.css'

function AuthBranding() {
  return (
    <PaperSurface surface="auth" className="auth-cover">
      <div className="auth-identity">
        <BrandLogo />
        <DecorativeIllustration className="auth-journal" src={journal} />
        <p lang="bn">মনের কথা, মনের খাতায়।</p>
      </div>
    </PaperSurface>
  )
}

export default function AuthLayout() {
  const { pathname } = useLocation()
  const content = useRef(null)
  useLayoutEffect(() => {
    if (!document.activeElement.closest('.segments')) {
      content.current.querySelector('h1')?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }, [pathname])
  return (
    <main className="auth-book rise">
      <AuthBranding />
      <BookmarkRibbon />
      <DecorativeIllustration src={leaf} className="auth-leaf" />
      <div className="auth-page">
        <AuthTabs />
        <div className="auth-content" ref={content} key={pathname}>
          <Outlet />
        </div>
      </div>
    </main>
  )
}
