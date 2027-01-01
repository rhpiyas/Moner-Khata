import { useRef, useState } from 'react'
import { Clock } from 'lucide-react'
import { Button } from '../../components/ui/Actions'
import BackLink from './BackLink'
import AuthNotice from './AuthNotice'
import OTPInput from './OTPInput'
import { OTP_LENGTH } from '../../constants/auth'
import useCountdown from '../../hooks/useCountdown'
import useAuthRequest from '../../hooks/useAuthRequest'

function format(seconds) {
  return [Math.floor(seconds / 60), seconds % 60]
    .map((value) => String(value).padStart(2, '0'))
    .join(':')
}

const emptyCode = Array(OTP_LENGTH).fill('')

export default function VerificationForm({
  initial,
  backTo,
  onBack,
  instruction,
  verifyCode,
  resendCode,
  onVerified,
  resendNotice,
  children,
}) {
  const [challenge, setChallenge] = useState(initial)
  const [resentAt, setResentAt] = useState(null)
  const [digits, setDigits] = useState(emptyCode)
  const group = useRef(null)
  const { run, pending, error, setError } = useAuthRequest()
  const { expires, cooldown } = useCountdown(challenge)
  const verifying = pending === 'verify'
  const resending = pending === 'resend'

  function verify(event) {
    event.preventDefault()
    if (!expires || pending) return
    const missing = digits.indexOf('')
    if (missing !== -1) {
      setError(`Please enter the complete ${OTP_LENGTH}-digit code.`)
      group.current.children[missing].focus()
      return
    }
    run(
      'verify',
      (signal) => verifyCode(digits.join(''), signal),
      () => {
        setDigits(emptyCode)
        onVerified?.()
      },
    )
  }

  function resend() {
    if (cooldown || pending) return
    run('resend', resendCode, (next) => {
      setChallenge(next)
      setResentAt(next.issuedAt)
      setDigits(emptyCode)
      group.current.firstElementChild.focus()
    })
  }

  return (
    <>
      <BackLink to={backTo} onClick={onBack}>
        Change email
      </BackLink>
      <form className="auth-form verification" onSubmit={verify}>
        <header>
          <h1 id="auth-title">Verify your email</h1>
          <p>
            {instruction}
            <br />
            <strong>{challenge.maskedEmail}</strong>
          </p>
        </header>
        <OTPInput
          digits={digits}
          onChange={(next) => {
            setDigits(next)
            setError('')
          }}
          groupRef={group}
          readOnly={!!pending}
          error={
            expires ? error : 'This code has expired. Please request a new one.'
          }
        />
        <p className="otp-expiry">
          <Clock aria-hidden="true" /> Code expires in {format(expires)}
        </p>
        <Button
          type="submit"
          loading={verifying}
          disabled={!expires || resending}
        >
          {verifying ? 'Verifying...' : 'Verify code'}
        </Button>
        <Button
          className="resend"
          variant="ghost"
          onClick={resend}
          disabled={!!cooldown || verifying}
          loading={resending}
        >
          {resending
            ? 'Resending...'
            : cooldown
              ? 'Resend code in ' + format(cooldown)
              : 'Resend code'}
        </Button>
        <span role="status" className="sr-only">
          {verifying
            ? 'Verifying...'
            : resending
              ? 'Resending...'
              : !cooldown && 'Resend code is available.'}
        </span>
      </form>
      {resentAt !== null && (
        <AuthNotice key={resentAt}>{resendNotice}</AuthNotice>
      )}
      {children}
    </>
  )
}
