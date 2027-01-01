import { formFeedback } from '../utils/authErrors'
import { useLayoutEffect, useRef, useState } from 'react'

export default function useAuthRequest() {
  const active = useRef(null)
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')

  useLayoutEffect(() => () => active.current?.abort(), [])

  async function run(label, request, onSuccess, onFailure) {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setError('')
    setPending(label)
    try {
      const result = await request(controller.signal)
      if (!controller.signal.aborted) onSuccess(result)
    } catch (error) {
      if (!controller.signal.aborted) {
        setError(formFeedback(error))
        onFailure?.()
      }
    } finally {
      active.current = null
      if (!controller.signal.aborted) setPending('')
    }
  }

  return { run, pending, error, setError }
}
