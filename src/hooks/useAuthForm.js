import { signInWithGoogle } from '../services/authService'
import { useState } from 'react'
import { useLocation, useOutletContext } from 'react-router-dom'
import useAuthRequest from './useAuthRequest'

export default function useAuthForm(rules, initial = {}) {
  const drafts = useOutletContext()
  const { pathname } = useLocation()
  const [values, setValues] = useState(() => ({
    ...initial,
    ...drafts.get(pathname),
  }))
  const [touched, setTouched] = useState({})
  const request = useAuthRequest()

  // Derive errors from the current pair of passwords, even when only one changes.
  function validate(name) {
    return rules[name](values[name] ?? '', values)
  }

  function field(name) {
    return {
      name,
      required: true,
      value: values[name] ?? '',
      error: touched[name] ? validate(name) : undefined,
      readOnly: !!request.pending,
      onChange(event) {
        const value = event.target.value
        // Only retain identity fields within this mounted auth spread.
        if (name === 'email' || name === 'fullName')
          drafts.set(pathname, { ...drafts.get(pathname), [name]: value })
        setValues((previous) => ({ ...previous, [name]: value }))
        request.setError('')
      },
      onBlur(event) {
        if (
          request.pending === 'google' ||
          event.relatedTarget?.closest('.google-button')
        )
          return
        setTouched((previous) => ({ ...previous, [name]: true }))
      },
    }
  }

  function submit(action, onSuccess) {
    return (event) => {
      event.preventDefault()
      if (request.pending) return
      const names = Object.keys(rules)
      // Password managers can fill the DOM without dispatching React changes.
      // Read only registered fields and validate the exact values we will send.
      const submitted = Object.fromEntries(
        names.map((name) => [
          name,
          event.currentTarget.elements.namedItem(name).value,
        ]),
      )
      setValues(submitted)
      const invalid = names.find((name) =>
        rules[name](submitted[name], submitted),
      )
      if (invalid) {
        setTouched(Object.fromEntries(names.map((name) => [name, true])))
        event.currentTarget.elements.namedItem(invalid)?.focus()
        return
      }
      const data = { ...submitted }
      if (data.email) data.email = data.email.trim()
      if (data.fullName) data.fullName = data.fullName.trim()
      delete data.confirmation
      request.run(
        'submit',
        (signal) => action(data, signal),
        (result) => {
          drafts.delete(pathname)
          onSuccess(data, result)
        },
      )
    }
  }

  const google = {
    loading: request.pending === 'google',
    onClick: () => request.run('google', signInWithGoogle, () => {}),
  }
  return {
    field,
    submit,
    google,
    pending: request.pending === 'submit',
    error: request.error,
  }
}
