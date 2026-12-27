import { useState } from 'react'
import useAuthRequest from './useAuthRequest'

export default function useAuthForm(rules, initial = {}) {
  const [values, setValues] = useState(initial)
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
        setValues({ ...values, [name]: event.target.value })
        request.setError('')
      },
      onBlur() {
        setTouched((previous) => ({ ...previous, [name]: true }))
      },
    }
  }

  function submit(action, onSuccess) {
    return (event) => {
      event.preventDefault()
      const names = Object.keys(rules)
      const invalid = names.find(validate)
      if (invalid) {
        setTouched(Object.fromEntries(names.map((name) => [name, true])))
        event.currentTarget.elements.namedItem(invalid)?.focus()
        return
      }
      const data = { ...values }
      if (data.email) data.email = data.email.trim()
      if (data.fullName) data.fullName = data.fullName.trim()
      delete data.confirmation
      request.run(
        'submit',
        (signal) => action(data, signal),
        (result) => onSuccess(data, result),
      )
    }
  }

  return { field, submit, pending: !!request.pending, error: request.error }
}
