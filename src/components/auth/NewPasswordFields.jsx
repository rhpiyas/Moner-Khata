import { Lock } from 'lucide-react'
import { PasswordInput } from '../ui/Fields'
import { PASSWORD_MIN_LENGTH } from '../../constants/auth'

export default function NewPasswordFields({ field, reset = false }) {
  const common = {
    autoComplete: 'new-password',
    leading: <Lock />,
  }
  return (
    <>
      <PasswordInput
        {...common}
        {...field('password')}
        placeholder={reset ? 'Enter a new password' : 'Create a password'}
        label={reset ? 'New password' : 'Password'}
        helper={`At least ${PASSWORD_MIN_LENGTH} characters`}
      />
      <PasswordInput
        {...common}
        {...field('confirmation')}
        placeholder={
          reset ? 'Confirm your new password' : 'Confirm your password'
        }
        label={reset ? 'Confirm new password' : 'Confirm password'}
      />
    </>
  )
}
