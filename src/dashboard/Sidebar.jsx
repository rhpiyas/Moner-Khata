import { Link, NavLink, useNavigate } from 'react-router-dom'
import { FileText, Star, Trash2, Settings, LogOut, User } from 'lucide-react'
import BrandLogo from '../components/common/BrandLogo'
import { Avatar } from '../components/ui/Indicators'
import { DecorativeIllustration } from '../components/common/Artwork'
import flower from '../assets/illustrations/sidebar-flower.svg'
import ActionMenu from './ActionMenu'
import { useAccount } from '../account/useAccount'
import { authService } from '../services/authService'
import useAuthRequest from '../hooks/useAuthRequest'
import './sidebar.css'

export function ProfileMenu({ compact }) {
  const {
    profile: { name },
    photo,
  } = useAccount()
  const { pending, error, run } = useAuthRequest()
  const navigate = useNavigate()
  return (
    <>
      <ActionMenu
        label={'Account menu for ' + name}
        icon={
          compact ? <Avatar src={photo} name={name} size={38} /> : undefined
        }
      >
        <Link to="/profile">
          <User />
          My Profile
        </Link>
        <Link to="/settings">
          <Settings />
          Settings
        </Link>
        <button
          disabled={!!pending}
          onClick={() =>
            run('logout', authService.logout, () =>
              navigate('/login', { replace: true }),
            )
          }
        >
          <LogOut />
          Log out
        </button>
      </ActionMenu>
      {error && <small role="alert">{error}</small>}
    </>
  )
}

export default function Sidebar() {
  const {
    profile: { name },
    photo,
  } = useAccount()
  return (
    <nav className="journal-nav paper side" aria-label="Notebook">
      <Link className="wordmark" to="/notes">
        <BrandLogo variant="compact" />
      </Link>
      <NavLink to="/notes">
        <FileText />
        All Notes
      </NavLink>
      <NavLink to="/favorites">
        <Star />
        Favorites
      </NavLink>
      <NavLink to="/trash">
        <Trash2 />
        Trash
      </NavLink>
      <DecorativeIllustration src={flower} className="spray" />
      <hr />
      <NavLink to="/settings">
        <Settings />
        Settings
      </NavLink>
      <div className="account-line">
        <NavLink to="/profile" title={name}>
          <Avatar src={photo} name={name} />
          <span>{name}</span>
        </NavLink>
        <ProfileMenu />
      </div>
    </nav>
  )
}
