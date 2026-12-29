import { Link, NavLink } from 'react-router-dom'
import { FileText, Star, Trash2, Settings, LogOut, User } from 'lucide-react'
import BrandLogo from '../components/common/BrandLogo'
import { initials } from '../services/profile'
import { Avatar } from '../components/ui/Indicators'
import { DecorativeIllustration } from '../components/common/Artwork'
import flower from '../assets/illustrations/sidebar-flower.svg'
import ActionMenu from './ActionMenu'
import { useAccount } from '../account/useAccount'

import './sidebar.css'

export function ProfileMenu({ compact }) {
  const {
    profile: { name },
    photo,
    requestLogout,
  } = useAccount()
  return (
    <>
      <ActionMenu
        label={
          (compact && !photo ? initials(name) + ' · ' : '') +
          'Account menu for ' +
          name
        }
        icon={
          compact ? (
            <span aria-hidden="true">
              <Avatar src={photo} name={name} size={38} />
            </span>
          ) : undefined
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
        <button data-logout onClick={requestLogout}>
          <LogOut />
          Log out
        </button>
      </ActionMenu>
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
