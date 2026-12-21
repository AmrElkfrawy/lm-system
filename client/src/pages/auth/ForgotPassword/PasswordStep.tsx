import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { api } from '../../../api/client'
import { showApiErrors } from '../../../api/formErrors'
import TextField from '../../../components/TextField/TextField'
import AuthCard from '../../../features/auth/AuthCard/AuthCard'
import { newPasswordSchema } from '../../../features/auth/schemas'

function PasswordStep({ resetToken }: { resetToken: string }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const form = useForm({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { new_password: '', confirm_password: '' },
  })
  const { errors } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await api.post('/auth/password/reset/', {
        reset_token: resetToken,
        ...values,
      })
      toast.success(t('auth.passwordReset'))
      navigate('/login')
    } catch (error) {
      showApiErrors(error, form)
    }
  })

  return (
    <AuthCard
      title={t('auth.choosePassword')}
      formState={form.formState}
      onSubmit={onSubmit}
      submitLabel={t('auth.savePassword')}
      footer={<Link to="/login">{t('common.backToLogIn')}</Link>}
    >
      <TextField
        label={t('common.newPassword')}
        type="password"
        autoComplete="new-password"
        autoFocus
        hint={t('common.passwordHint')}
        error={errors.new_password?.message}
        {...form.register('new_password')}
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

export default PasswordStep
