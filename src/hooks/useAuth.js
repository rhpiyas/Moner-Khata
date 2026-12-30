import { useSyncExternalStore } from 'react'
import { sessions } from '../services/authService'

export default function useAuth() {
  return useSyncExternalStore(sessions.subscribe, sessions.getSnapshot)
}
