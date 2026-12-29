import { collectionScroller } from './useFloatingAction'
import { useFeedback } from './useFeedback'
import { Account, useProfile } from '../account/useAccount'
import { usePreferences } from '../hooks/usePreferences'
import Toast from './Toast'
import { protectPictures } from '../services/imageCleanup'
import { createRepository } from '../services/noteRepository'
import { useSyncExternalStore, useState, useRef, useLayoutEffect } from 'react'
import Modal from '../components/ui/Modal'
import { Button } from '../components/ui/Actions'
import {
  useSubmit,
  useNavigation,
  Link,
  Navigate,
  Outlet,
  useLocation,
} from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import Sidebar, { ProfileMenu } from './Sidebar'
import BrandLogo from '../components/common/BrandLogo'
import { IconButton } from '../components/ui/Actions'
import { authService } from '../services/authService'
import { sampleNotes } from './sampleNotes'
import './layout.css'

function MobileHeader() {
  const drawer = useRef(null)
  useLayoutEffect(() => {
    const dialog = drawer.current
    const desktop = matchMedia('(min-width: 1024px)')
    const close = () => dialog.close()
    desktop.addEventListener('change', close)
    return () => desktop.removeEventListener('change', close)
  }, [])
  return (
    <header className="mobile-bar paper">
      <IconButton
        label="Open navigation"
        aria-haspopup="dialog"
        onClick={() => drawer.current.showModal()}
      >
        <Menu />
      </IconButton>
      <Link to="/notes">
        <BrandLogo variant="compact" />
      </Link>
      <ProfileMenu compact />
      <dialog
        className="drawer"
        ref={drawer}
        aria-label="Navigation"
        onClick={(e) => {
          if (e.target === drawer.current || e.target.closest('a, [data-logout]'))
            drawer.current.close()
        }}
      >
        <IconButton
          label="Close navigation"
          onClick={() => drawer.current.close()}
        >
          <X />
        </IconButton>
        <Sidebar />
      </dialog>
    </header>
  )
}
export default function AppLayout() {
  if (!authService?.getSession()) return <Navigate to="/login" replace />
  return <Workspace />
}
function Workspace() {
  const [confirm, show] = useState(false)
  const submit = useSubmit()
  const { formAction } = useNavigation()
  const account = useProfile()
  const preferences = usePreferences()
  const [repository] = useState(() => createRepository(sampleNotes))
  const notes = useSyncExternalStore(repository.subscribe, repository.read)
  const { pathname } = useLocation()
  const { toast, ...feedback } = useFeedback(repository, pathname)
  useLayoutEffect(() => {
    if (!repository.failed.size) return
    const warn = (event) => {
      if (!repository.failed.size) return
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [repository, notes])
  // Pending saves and undo history can own blobs absent from storage.
  const editing = pathname.startsWith('/notes/') || repository.failed.size > 0
  useLayoutEffect(() => (editing ? protectPictures() : undefined), [editing])
  const main = useRef(null)
  const previous = useRef(null)
  const [collections] = useState(() => new Map())
  useLayoutEffect(() => {
    main.current.toggleAttribute(
      'data-return',
      previous.current?.startsWith('/notes/') && !pathname.startsWith('/notes/'),
    )
    const promoted =
      previous.current === '/notes/new' && pathname.startsWith('/notes/')
    previous.current = pathname
    if (promoted) return
    main.current.focus({ preventScroll: true })
    const scroller = collectionScroller()
    if (scroller !== document.scrollingElement) window.scrollTo(0, 0)
    scroller.scrollTop = collections.get(pathname)?.scroll ?? 0
  }, [pathname, collections])
  return (
    <Account.Provider value={{ ...account, requestLogout: () => show(true) }}>
      <div className="workspace">
        <aside>
          <Sidebar />
        </aside>
        <MobileHeader />
        {confirm && (
          <Modal
            open
            title="Log out?"
            description="Are you sure you want to log out of MonerKhata?"
            onClose={() => show(false)}
          >
            <div className="row account-buttons">
              <Button
                data-initial-focus
                variant="outline"
                onClick={() => show(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  show(false)
                  submit(null, {
                    method: 'post',
                    action: '/logout',
                    replace: true,
                  })
                }}
              >
                Log out
              </Button>
            </div>
          </Modal>
        )}
        {formAction === '/logout' && (
          <Modal open title="Logging out…" onClose={() => {}} />
        )}
        <main ref={main} tabIndex={-1}>
          {repository.warning && (
            <p role="alert">
              {repository.warning}{' '}
              {!editing && <Button variant="outline" onClick={repository.refresh}>Retry</Button>}
            </p>
          )}
          <Outlet
            context={{
              notes,
              repository,
              collections,
              ...feedback,
              ...preferences,
            }}
          />
        </main>
        {toast.item && <Toast key={toast.item.key} {...toast} />}
      </div>
    </Account.Provider>
  )
}
