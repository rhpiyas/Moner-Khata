import { useId, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { IconButton } from './Actions'
import './fields.css'
export function TextInput({
  label,
  helper,
  error,
  leading,
  trailing,
  as: Control = 'input',
  id,
  ...props
}) {
  const fallback = useId()
  const field = id ?? fallback
  return (
    <div className="field">
      <label htmlFor={field}>{label}</label>
      <div className="entry">
        {leading}
        <Control
          id={field}
          aria-invalid={!!error}
          aria-describedby={error || helper ? field + '-hint' : undefined}
          {...props}
        />
        {trailing}
      </div>
      {(error || helper) && (
        <small role={error ? 'alert' : undefined} id={field + '-hint'}>
          {error || helper}
        </small>
      )}
    </div>
  )
}
export function TextArea(props) {
  return <TextInput as="textarea" rows={4} {...props} />
}
export function PasswordInput(props) {
  const [visible, show] = useState(false)
  const name =
    typeof props.label === 'string' ? props.label.toLowerCase() : 'password'
  return (
    <TextInput
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <IconButton
          disabled={props.disabled}
          label={(visible ? 'Hide ' : 'Show ') + name}
          onMouseDown={(event) => {
            // Keep the caret in the input when toggling with a pointer.
            if (event.button === 0) event.preventDefault()
          }}
          onClick={() => show(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </IconButton>
      }
    />
  )
}
export function Checkbox({ label, ...props }) {
  return (
    <label className="check">
      <input type="checkbox" {...props} />
      {label}
    </label>
  )
}
export function ToggleSwitch(props) {
  return <Checkbox role="switch" {...props} />
}
export function SegmentedControl({ label, options, value, onChange }) {
  const name = useId()
  return (
    <div
      className="segments"
      role="radiogroup"
      aria-label={label}
      style={{
        '--count': options.length,
        '--index': options.findIndex((item) => item.value === value),
      }}
    >
      {options.map((item) => (
        <label key={item.value}>
          <input
            type="radio"
            className="sr-only"
            name={name}
            value={item.value}
            checked={item.value === value}
            onChange={() => onChange(item.value)}
          />
          {item.icon}
          {item.label}
        </label>
      ))}
    </div>
  )
}
