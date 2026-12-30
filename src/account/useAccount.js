import { createContext, useContext, useState, useEffect } from 'react'
import { loadImage } from '../services/imageStorage'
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
  const { photo, missing } = usePhoto(profile.avatar, identity.scope)
  async function save(value) {
    const saved = await store.save(value, profile)
    setProfile(saved)
    return saved
  }
  return { identity, profile, save, photo, missing }
}
export function usePhoto(avatar, scope) {
  const [result, set] = useState({})
  useEffect(() => {
    if (!avatar) return
    let active = true,
      url
    async function open() {
      try {
        url =
          avatar instanceof Blob
            ? URL.createObjectURL(avatar)
            : await loadImage(avatar, scope)
        if (!active) return URL.revokeObjectURL(url)
        const image = new Image()
        image.src = url
        await image.decode()
        if (active) set({ avatar, photo: url })
      } catch {
        if (active) set({ avatar, missing: true })
      }
    }
    open()
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [avatar, scope])
  return avatar && result.avatar === avatar ? result : {}
}
