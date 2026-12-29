import { Link, useLocation } from 'react-router-dom'
import { authService } from '../services/authService'
import BrandLogo from '../components/common/BrandLogo'
import { DecorativeIllustration } from '../components/common/Artwork'
import { BookmarkRibbon } from '../components/layout/Paper'
import journal from '../assets/illustrations/auth-journal.svg'
import torn from '../assets/empty-states/not-found.svg'
import './problem.css'

export default function Problem({ failure = false, note = false }) {
  const { state } = useLocation()
  const signedIn = authService?.getSession()
  const favorites = note && state?.from === '/favorites'
  const Container = note ? 'section' : 'main'
  const heading = failure
    ? 'Something went wrong'
    : note
      ? 'Note unavailable'
      : 'This page is missing'
  return (
    <Container className="problem stack rise">
      {!note && <BrandLogo variant="compact" />}
      <div className="problem-illustration">
        <DecorativeIllustration src={note ? torn : journal} />
        {!note && <BookmarkRibbon />}
      </div>
      {!note && !failure && <strong>404</strong>}
      <h1>{heading}</h1>
      <p role={failure ? 'alert' : undefined}>
        {failure
          ? 'We couldn’t load this part of your notebook. Check your browser and try again.'
          : note
            ? 'This note may be in Trash or unavailable on this device.'
            : 'The page you’re looking for may have moved or no longer exists.'}
      </p>
      {failure && (
        <button
          className="button primary"
          onClick={() => window.location.reload()}
        >
          Try again
        </button>
      )}
      <Link
        className={'button ' + (failure ? 'outline' : 'primary')}
        to={!signedIn ? '/login' : favorites ? '/favorites' : '/notes'}
        replace
      >
        {!signedIn
          ? 'Back to Login'
          : favorites
            ? 'Back to Favorites'
            : 'Back to All Notes'}
      </Link>
    </Container>
  )
}
