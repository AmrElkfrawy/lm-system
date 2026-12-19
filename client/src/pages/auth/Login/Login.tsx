import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useLocation } from 'react-router'
import { api, logOut } from '../../../api/client'
import { showApiErrors } from '../../../api/formErrors'
import TextField from '../../../components/TextField/TextField'
import AuthCard from '../../../features/auth/AuthCard/AuthCard'
import { sessionChanged } from '../../../features/auth/authSlice'
import GoogleButton from '../../../features/auth/GoogleButton/GoogleButton'
import { loginSchema } from '../../../features/auth/schemas'
import { useAppDispatch } from '../../../store/store'
import type { Session } from '../../../types/auth'

function Login() {
  const dispatch = useAppDispatch()
  const { state } = useLocation()
  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })
  const { errors } = form.formState

  // The email form and Google both end here
  async function logIn(request: Promise<{ data: Session }>) {
    try {
      const { data } = await request
      if (data.user.role === 'admin') {
        logOut()
        form.setError('root', {
          message: 'Admin accounts log in on the Django admin site.',
        })
      } else dispatch(sessionChanged(data))
    } catch (error) {
      showApiErrors(error, form)
    }
  }

  const onSubmit = form.handleSubmit((values) =>
    logIn(api.post<Session>('/auth/login/', values)),
  )

  return (
    <AuthCard
      title="Log in"
      formState={form.formState}
      onSubmit={onSubmit}
      submitLabel="Log in"
      footer={
        <>
          <Link to="/forgot-password">Forgot your password?</Link>
          <p>
            New to Learnloom?{' '}
            <Link to="/register" state={state}>
              Create an account
            </Link>
          </p>
        </>
      }
    >
      <GoogleButton
        onCredential={(credential) =>
          logIn(api.post<Session>('/auth/google/', { credential }))
        }
      />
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
        autoComplete="current-password"
        error={errors.password?.message}
        {...form.register('password')}
      />
    </AuthCard>
  )
}

export default Login
