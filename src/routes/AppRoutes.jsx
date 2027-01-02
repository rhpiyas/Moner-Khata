import AuthCallbackPage from '../pages/auth/AuthCallbackPage'
import { callbackPath } from '../services/googleAuth'
import { lazy, Suspense, useEffect, useSyncExternalStore } from 'react'
import {
  Navigate,
  useLocation,
  useOutletContext,
  Outlet,
  Route,
  createBrowserRouter,
  createRoutesFromElements,
  RouterProvider,
  redirect,
} from 'react-router-dom'
import AuthLayout from '../components/auth/AuthLayout'
import LoginPage from '../pages/auth/LoginPage'
import ResetPasswordPage from '../pages/auth/ResetPasswordPage'
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage'
import VerifyEmailPage from '../pages/auth/VerifyEmailPage'
import SignupPage from '../pages/auth/SignupPage'
import { CollectionSkeleton, PageSkeleton } from '../components/ui/Placeholders'
import useAuth from '../hooks/useAuth'
import useRecovery from '../hooks/useRecovery'
import { recoveryChallenge, recoverySession, sessions } from '../services/authService'

import PageTitle from './PageTitle'
import Problem from './Problem'

const Workspace = lazy(() => import('../dashboard/AppLayout'))
const Library = lazy(() => import('../dashboard/Library'))
const Profile = lazy(() => import('../account/Profile'))
const Settings = lazy(() => import('../account/Settings'))
const Preview = lazy(() => import('../pages/DesignSystem/Preview'))
const EditorPage = lazy(() => import('../editor/EditorPage'))

function AppLayout() {
  const { status, identity, message } = useAuth()
  const recovery = useRecovery()
  const pending = useSyncExternalStore(
    recoveryChallenge.subscribe,
    recoveryChallenge.getSnapshot,
  )
  if (recovery) return <Navigate to="/reset-password" replace />
  if (status === 'initializing') return <PageSkeleton page="notebook" />
  if (status === 'unavailable')
    return (
      <main className="problem stack">
        <h1>Couldn’t check your session</h1>
        <p role="alert">{message}</p>
        <button className="button primary" onClick={sessions.retry}>
          Try again
        </button>
      </main>
    )
  if (!identity && pending) return <Navigate to="/verify-email" replace />
  if (!identity) return <Navigate to="/login" replace />
  return (
    <Suspense fallback={<PageSkeleton page="notebook" />}>
      <Workspace key={identity.scope ?? identity.id} identity={identity} />
    </Suspense>
  )
}

function CollectionRoute({ scope }) {
  const { mode } = useOutletContext()
  return (
    <Suspense fallback={<CollectionSkeleton mode={mode} />}>
      <Library key={scope} scope={scope} />
    </Suspense>
  )
}

function GuestRoutes() {
  const { status, identity } = useAuth()
  const recovery = useRecovery()
  const { pathname } = useLocation()
  const expired = recovery === 'expired'
  const completed = recovery === 'completed'
  const finished = expired || completed || recovery === 'cancelled'
  const destination = expired ? '/forgot-password' : '/login'

  useEffect(() => {
    if (finished && pathname === destination) recoverySession.clearOutcome()
  }, [destination, finished, pathname])

  if (finished && pathname !== destination)
    return <Navigate to={destination} replace state={{ reset: completed, expired }} />
  if (recovery && !finished)
    return pathname === '/reset-password' ? <Outlet /> : <Navigate to="/reset-password" replace />
  if (status === 'initializing') return <PageSkeleton page="notebook" />
  return identity ? <Navigate to="/notes" replace /> : <Outlet />
}

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route element={<PageTitle />} errorElement={<Problem failure />}>
      <Route element={<AuthLayout />}>
        <Route
          path={callbackPath}
          element={<AuthCallbackPage exchange={sessions.exchange} />}
        />
      </Route>
      <Route element={<AppLayout />}>
        {['notes', 'favorites', 'trash'].map((scope) => (
          <Route
            key={scope}
            path={'/' + scope}
            element={<CollectionRoute scope={scope} />}
          />
        ))}
        <Route
          path="/notes/:noteId"
          element={
            <Suspense fallback={<PageSkeleton page="editor" />}>
              <EditorPage />
            </Suspense>
          }
        />
        <Route
          path="/profile"
          element={
            <Suspense fallback={<PageSkeleton page="profile" />}>
              <Profile />
            </Suspense>
          }
        />
        <Route
          path="/settings"
          element={
            <Suspense fallback={<PageSkeleton page="settings" />}>
              <Settings />
            </Suspense>
          }
        />
      </Route>
      <Route
        path="/logout"
        element={<Navigate to="/notes" replace />}
        action={async ({ request }) => {
          try {
            await sessions.logout(request.signal)
            return redirect('/login')
          } catch {
            return redirect('/notes?logoutFailed=1')
          }
        }}
      />
      <Route element={<GuestRoutes />}>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route element={<AuthLayout />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="verify-email" element={<VerifyEmailPage />} />
          <Route path="signup" element={<SignupPage />} />
        </Route>
      </Route>
      <Route
        path="/design-system"
        element={
          <Suspense fallback={<PageSkeleton page="preview" />}>
            <Preview />
          </Suspense>
        }
      />
      <Route path="*" element={<Problem />} />
    </Route>,
  ),
)
export default function AppRoutes() {
  return <RouterProvider router={router} />
}
