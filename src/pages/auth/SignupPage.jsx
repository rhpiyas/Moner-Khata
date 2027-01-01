import { User } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { TextInput } from '../../components/ui/Fields'
import { AuthForm, EmailField } from '../../components/auth/AuthForm'
import NewPasswordFields from '../../components/auth/NewPasswordFields'
import useAuthForm from '../../hooks/useAuthForm'
import { signUpWithEmail, signupChallenge } from '../../services/authService'
import {
  fullName,
  email,
  newPassword,
  confirmation,
} from '../../utils/authValidation'

export default function SignupPage() {
  const navigate = useNavigate()
  const { field, submit, google, pending, error } = useAuthForm({
    fullName,
    email,
    password: newPassword,
    confirmation,
  })
  return (
    <AuthForm
      available
      google={google}
      title="Create account"
      className="signup-form"
      pending={pending}
      error={error}
      action="Create account"
      loading="Creating account..."
      onSubmit={submit(signUpWithEmail, (_, registration) =>
        navigate('/verify-email', { replace: true, state: { registration } }),
      )}
    >
      <TextInput
        {...field('fullName')}
        label="Full name"
        autoComplete="name"
        leading={<User />}
      />
      <EmailField
        field={field}
        onInput={() => {
          if (signupChallenge.getSnapshot()) signupChallenge.clear()
        }}
      />
      <NewPasswordFields field={field} />
    </AuthForm>
  )
}
