import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useLocation } from 'react-router'
import { api } from '../../../api/client'
import { showApiErrors } from '../../../api/formErrors'
import TextField from '../../../components/TextField/TextField'
import AuthCard from '../../../features/auth/AuthCard/AuthCard'
import { sessionChanged } from '../../../features/auth/authSlice'
import GoogleButton from '../../../features/auth/GoogleButton/GoogleButton'
import { registerSchema } from '../../../features/auth/schemas'
import { useAppDispatch } from '../../../store/store'
import type { Session } from '../../../types/auth'
import styles from './Register.module.css'

const roles = [
  { value: 'student', title: 'Learn', text: 'Take courses as a student' },
  { value: 'teacher', title: 'Teach', text: 'Create courses as a teacher' },
]

function Register() {
  const dispatch = useAppDispatch()
  const { state } = useLocation()
  const form = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      // The welcome page can ask for the teacher form
      role: (state?.role ?? 'student') as 'student' | 'teacher',
      first_name: '',
      last_name: '',
      email: '',
      password: '',
      confirm_password: '',
    },
  })
  const { errors } = form.formState

  // The form and Google both end here
  async function signUp(request: Promise<{ data: Session }>) {
    try {
      const { data } = await request
      dispatch(sessionChanged(data))
    } catch (error) {
      showApiErrors(error, form)
    }
  }

  const onSubmit = form.handleSubmit((values) =>
    signUp(api.post<Session>('/auth/register/', values)),
  )

  return (
    <AuthCard
      title="Create your account"
      formState={form.formState}
      onSubmit={onSubmit}
      submitLabel="Create account"
      footer={
        <p>
          Already have an account?{' '}
          <Link to="/login" state={state}>
            Log in
          </Link>
        </p>
      }
    >
      <fieldset className={styles.roles}>
        <legend>I want to</legend>
        {roles.map(({ value, title, text }) => (
          <label key={value} className={styles.role}>
            <input type="radio" value={value} {...form.register('role')} />
            <span>
              <strong>{title}</strong>
              <span className={styles.roleText}>{text}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <GoogleButton
        onCredential={(credential) =>
          signUp(
            api.post<Session>('/auth/google/', {
              credential,
              role: form.getValues('role'),
            }),
          )
        }
      />
      <div className={styles.names}>
        <TextField
          label="First name"
          autoComplete="given-name"
          error={errors.first_name?.message}
          {...form.register('first_name')}
        />
        <TextField
          label="Last name"
          autoComplete="family-name"
          error={errors.last_name?.message}
          {...form.register('last_name')}
        />
      </div>
      <TextField
        label="Email"
        type="email"
        autoComplete="username"
        error={errors.email?.message}
        {...form.register('email')}
      />
      <TextField
        label="Password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters, and not a common password."
        error={errors.password?.message}
        {...form.register('password')}
      />
      <TextField
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        error={errors.confirm_password?.message}
        {...form.register('confirm_password')}
      />
    </AuthCard>
  )
}

export default Register
