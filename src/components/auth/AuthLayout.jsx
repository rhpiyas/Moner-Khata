import { useLayoutEffect, useRef, useState } from 'react'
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
  const [drafts] = useState(() => new Map())
  const page = useRef(null)
  useLayoutEffect(() => {
    const previousTitle = document.title
    const title = page.current.querySelector('h1')?.textContent
    if (title) document.title = title + ' — MonerKhata'

    // Leave keyboard focus on the native radio group during tab changes.
    if (!document.activeElement?.closest('.segments')) {
      page.current.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
    return () => {
      document.title = previousTitle
    }
  }, [pathname])
  return (
    <main className="auth-book rise">
      <AuthBranding />
      <BookmarkRibbon />
      <DecorativeIllustration src={leaf} className="auth-leaf" />
      <section
        className="auth-page"
        tabIndex={-1}
        ref={page}
        aria-labelledby="auth-title"
      >
        <AuthTabs />
        <div className="auth-content" key={pathname}>
          <Outlet context={drafts} />
        </div>
      </section>
    </main>
  )
}
