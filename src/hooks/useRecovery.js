import { useSyncExternalStore } from 'react'
import { recoverySession } from '../services/authService'

export default function useRecovery() {
  return useSyncExternalStore(recoverySession.subscribe, recoverySession.getSnapshot)
}
