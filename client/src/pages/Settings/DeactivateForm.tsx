import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { api } from '../../api/client'
import { showApiErrors } from '../../api/formErrors'
import Button from '../../components/Button/Button'
import TextField from '../../components/TextField/TextField'
import { loggedOut } from '../../features/auth/authSlice'
import { deactivateSchema } from '../../features/auth/schemas'
import { useAppDispatch } from '../../store/store'
import styles from './Settings.module.css'

function DeactivateForm() {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const form = useForm({
    resolver: zodResolver(deactivateSchema),
    defaultValues: { password: '' },
  })
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await api.post('/auth/deactivate/', values)
      toast.success(t('settings.deactivated'))
      dispatch(loggedOut())
    } catch (error) {
      showApiErrors(error, form)
    }
  })

  return (
    <form className={styles.form} noValidate onSubmit={onSubmit}>
      <TextField
        label={t('settings.yourPassword')}
        type="password"
        autoComplete="current-password"
        hint={t('settings.confirmItsYou')}
        error={errors.password?.message ?? errors.root?.message}
        {...form.register('password')}
      />
      <Button type="submit" variant="secondary" disabled={isSubmitting}>
        {t('settings.deactivate')}
      </Button>
    </form>
  )
}

export default DeactivateForm
