import { lazy, Suspense } from 'react'
import {
  Link,
  Navigate,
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
import AppLayout from '../dashboard/AppLayout'
import Library from '../dashboard/Library'
import { PageSkeleton } from '../components/ui/Placeholders'
import { authService } from '../services/authService'

import { EmptyState } from '../components/common/Artwork'
import torn from '../assets/empty-states/not-found.svg'

const Profile = lazy(() => import('../account/Profile'))
const Settings = lazy(() => import('../account/Settings'))
const Preview = lazy(() => import('../pages/DesignSystem/Preview'))
const EditorPage = lazy(() => import('../editor/EditorPage'))

function GuestRoutes() {
  return authService?.getSession() ? (
    <Navigate to="/notes" replace />
  ) : (
    <Outlet />
  )
}

const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route element={<AppLayout />}>
        {['notes', 'favorites', 'trash'].map((scope) => (
          <Route
            key={scope}
            path={'/' + scope}
            element={<Library key={scope} scope={scope} />}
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
            await authService.logout(request.signal)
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
      <Route
        path="*"
        element={
          <main style={{ padding: '10vh var(--page)' }}>
            <EmptyState
              illustration={torn}
              heading="Page not found"
              description="This page is missing from the journal."
              action={<Link to="/design-system">Back to Design System</Link>}
            />
          </main>
        }
      />
    </>,
  ),
)
export default function AppRoutes() {
  return <RouterProvider router={router} />
}
