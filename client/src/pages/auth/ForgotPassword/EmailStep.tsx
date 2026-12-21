import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { api } from '../../../api/client'
import { showApiErrors } from '../../../api/formErrors'
import TextField from '../../../components/TextField/TextField'
import AuthCard from '../../../features/auth/AuthCard/AuthCard'
import { emailSchema } from '../../../features/auth/schemas'

type EmailStepProps = { email: string; onSent: (email: string) => void }

function EmailStep({ email, onSent }: EmailStepProps) {
  const { t } = useTranslation()
  const form = useForm({
    resolver: zodResolver(emailSchema),
    defaultValues: { email },
  })

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await api.post('/auth/password/forgot/', values)
      onSent(values.email)
    } catch (error) {
      showApiErrors(error, form)
    }
  })

  return (
    <AuthCard
      title={t('auth.resetTitle')}
      intro={t('auth.resetIntro')}
      formState={form.formState}
      onSubmit={onSubmit}
      submitLabel={t('auth.sendCode')}
      footer={<Link to="/login">{t('common.backToLogIn')}</Link>}
    >
      <TextField
        label={t('common.email')}
        type="email"
        autoComplete="username"
        autoFocus
        error={form.formState.errors.email?.message}
        {...form.register('email')}
      />
    </AuthCard>
  )
}

export default EmailStep
