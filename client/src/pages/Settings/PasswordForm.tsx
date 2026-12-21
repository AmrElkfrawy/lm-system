import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { api } from '../../api/client'
import { showApiErrors } from '../../api/formErrors'
import Button from '../../components/Button/Button'
import TextField from '../../components/TextField/TextField'
import { loggedOut } from '../../features/auth/authSlice'
import { changePasswordSchema } from '../../features/auth/schemas'
import { useAppDispatch } from '../../store/store'
import styles from './Settings.module.css'

function PasswordForm() {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const form = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { old_password: '', new_password: '', confirm_password: '' },
  })
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await api.post('/auth/password/change/', values)
      toast.success(t('settings.passwordChanged'))
      // The API no longer accepts the old tokens
      dispatch(loggedOut())
    } catch (error) {
      showApiErrors(error, form)
    }
  })

  return (
    <form className={styles.form} noValidate onSubmit={onSubmit}>
      <TextField
        label={t('settings.currentPassword')}
        type="password"
        autoComplete="current-password"
        error={errors.old_password?.message}
        {...form.register('old_password')}
      />
      <TextField
        label={t('common.newPassword')}
        type="password"
        autoComplete="new-password"
        hint={t('common.passwordHint')}
        error={errors.new_password?.message}
        {...form.register('new_password')}
      />
      <TextField
        label={t('settings.confirmNewPassword')}
        type="password"
        autoComplete="new-password"
        error={errors.confirm_password?.message}
        {...form.register('confirm_password')}
      />
      {errors.root && (
        <p role="alert" className={styles.error}>
          {errors.root.message}
        </p>
      )}
      <Button type="submit" variant="secondary" disabled={isSubmitting}>
        {t('settings.changePassword')}
      </Button>
    </form>
  )
}

export default PasswordForm
