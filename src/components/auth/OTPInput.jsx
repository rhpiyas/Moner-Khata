import { OTP_LENGTH } from '../../constants/auth'
import './otp.css'

export default function OTPInput({
  digits,
  onChange,
  error,
  readOnly,
  groupRef,
}) {
  function focus(index) {
    const input = groupRef.current.children[index]
    input?.focus()
    input?.select()
  }

  function enter(index, value) {
    if (readOnly || !/^\d*$/.test(value)) return
    if (value.length === OTP_LENGTH) {
      onChange([...value])
      focus(OTP_LENGTH - 1)
      return
    }
    if (value.length > 1) return
    const next = [...digits]
    next[index] = value
    onChange(next)
    if (value) focus(index + 1)
  }

  function keyDown(event, index) {
    const { key } = event
    if (readOnly || event.ctrlKey || event.metaKey || event.altKey) return
    // Re-entering the same selected digit doesn't fire a change event.
    if (/^[0-9]$/.test(key)) {
      event.preventDefault()
      enter(index, key)
      return
    }
    if (!['ArrowLeft', 'ArrowRight', 'Backspace', 'Delete'].includes(key))
      return
    event.preventDefault()
    if (key === 'ArrowLeft') return focus(index - 1)
    if (key === 'ArrowRight') return focus(index + 1)
    const target =
      key === 'Backspace' && !digits[index] && index > 0 ? index - 1 : index
    enter(target, '')
    focus(target)
  }

  return (
    <div className="otp-entry">
      <div
        className="otp-slots"
        role="group"
        aria-label="Verification code"
        style={{ '--digits': OTP_LENGTH }}
        ref={groupRef}
      >
        {digits.map((digit, index) => (
          <input
            key={index}
            value={digit}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            aria-label={`Digit ${index + 1} of ${OTP_LENGTH}`}
            aria-invalid={!!error}
            aria-describedby={error ? 'otp-error' : undefined}
            readOnly={readOnly}
            onFocus={(e) => e.target.select()}
            onClick={(e) => e.target.select()}
            onKeyDown={(e) => keyDown(e, index)}
            onChange={(e) => enter(index, e.target.value)}
            onPaste={(e) => {
              e.preventDefault()
              const text = e.clipboardData.getData('text')
              if (text.length === OTP_LENGTH || text.length === 1)
                enter(index, text)
            }}
          />
        ))}
      </div>
      {error && (
        <small id="otp-error" role="alert">
          {error}
        </small>
      )}
    </div>
  )
}
