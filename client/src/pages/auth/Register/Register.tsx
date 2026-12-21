import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Trans, useTranslation } from 'react-i18next'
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
  { value: 'student', title: 'auth.learn', text: 'auth.learnText' },
  { value: 'teacher', title: 'auth.teach', text: 'auth.teachText' },
] as const

function Register() {
  const { t } = useTranslation()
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
      title={t('auth.registerTitle')}
      formState={form.formState}
      onSubmit={onSubmit}
      submitLabel={t('common.createAccount')}
      footer={
        <p>
          <Trans
            i18nKey="auth.haveAccount"
            components={{ login: <Link to="/login" state={state} /> }}
          />
        </p>
      }
    >
      <fieldset className={styles.roles}>
        <legend>{t('auth.iWantTo')}</legend>
        {roles.map(({ value, title, text }) => (
          <label key={value} className={styles.role}>
            <input type="radio" value={value} {...form.register('role')} />
            <span>
              <strong>{t(title)}</strong>
              <span className={styles.roleText}>{t(text)}</span>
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
          label={t('common.firstName')}
          autoComplete="given-name"
          error={errors.first_name?.message}
          {...form.register('first_name')}
        />
        <TextField
          label={t('common.lastName')}
          autoComplete="family-name"
          error={errors.last_name?.message}
          {...form.register('last_name')}
        />
      </div>
      <TextField
        label={t('common.email')}
        type="email"
        autoComplete="username"
        error={errors.email?.message}
        {...form.register('email')}
      />
      <TextField
        label={t('common.password')}
        type="password"
        autoComplete="new-password"
        hint={t('common.passwordHint')}
        error={errors.password?.message}
        {...form.register('password')}
      />
      <TextField
        label={t('common.confirmPassword')}
        type="password"
        autoComplete="new-password"
        error={errors.confirm_password?.message}
        {...form.register('confirm_password')}
      />
    </AuthCard>
  )
}

export default Register
