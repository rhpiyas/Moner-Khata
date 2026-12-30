import useAuth from '../hooks/useAuth'
import ThemeProvider from '../context/ThemeProvider'
import { useLayoutEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'

const titles = new Map([
  ['/auth/callback', 'Sign In'],
  ['/login', 'Login'],
  ['/signup', 'Create Account'],
  ['/verify-email', 'Verify Email'],
  ['/forgot-password', 'Forgot Password'],
  ['/reset-password', 'Reset Password'],
  ['/notes', 'All Notes'],
  ['/notes/new', 'New Note'],
  ['/favorites', 'Favorites'],
  ['/trash', 'Trash'],
  ['/profile', 'My Profile'],
  ['/settings', 'Settings'],
  ['/design-system', 'Design System'],
])

export default function PageTitle() {
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    const path = pathname.replace(/\/+$/, '').toLowerCase()
    const fallback = /^\/notes\/[^/]+$/.test(path)
      ? 'Note Editor'
      : 'Page Not Found'
    document.title = (titles.get(path) ?? fallback) + ' — MonerKhata'
  }, [pathname])
  const scope = useAuth().identity?.scope ?? ''
  return (
    <ThemeProvider key={scope} scope={scope}>
      <Outlet />
    </ThemeProvider>
  )
}
