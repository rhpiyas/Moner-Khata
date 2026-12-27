import { User } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { TextInput } from '../../components/ui/Fields'
import { AuthForm, EmailField } from '../../components/auth/AuthForm'
import NewPasswordFields from '../../components/auth/NewPasswordFields'
import useAuthForm from '../../hooks/useAuthForm'
import { authService } from '../../services/authService'
import {
  fullName,
  email,
  newPassword,
  confirmation,
} from '../../utils/authValidation'

export default function SignupPage() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const { field, submit, pending, error } = useAuthForm(
    {
      fullName,
      email,
      password: newPassword,
      confirmation,
    },
    { fullName: state?.fullName ?? '', email: state?.email ?? '' },
  )
  return (
    <AuthForm
      title="Create account"
      className="signup-form"
      pending={pending}
      error={error}
      action="Create account"
      loading="Creating account..."
      onSubmit={submit(authService?.signup, ({ fullName, email }) =>
        navigate('/verify-email', { state: { fullName, email } }),
      )}
    >
      <TextInput
        {...field('fullName')}
        label="Full name"
        placeholder="Your full name"
        autoComplete="name"
        leading={<User />}
      />
      <EmailField field={field} />
      <NewPasswordFields field={field} />
    </AuthForm>
  )
}
