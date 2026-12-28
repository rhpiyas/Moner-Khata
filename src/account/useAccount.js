import { createContext, useContext, useState } from 'react'
import { authService } from '../services/authService'
import { createProfile } from '../services/profile'
export const Account = createContext(null)
export function useAccount() {
  return useContext(Account)
}
export function useProfile() {
  const [identity] = useState(() => authService.getIdentity())
  const [store] = useState(() => createProfile(identity))
  const [profile, setProfile] = useState(store.read)
  function save(value) {
    setProfile(store.write(value))
  }
  return { identity, profile, save }
}
