import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { api } from '../../../api/client'
import { showApiErrors } from '../../../api/formErrors'
import Button from '../../../components/Button/Button'
import TextField from '../../../components/TextField/TextField'
import AuthCard from '../../../features/auth/AuthCard/AuthCard'
import { codeSchema } from '../../../features/auth/schemas'

type CodeStepProps = {
  email: string
  onBack: () => void
  onVerified: (resetToken: string) => void
}

function CodeStep({ email, onBack, onVerified }: CodeStepProps) {
  const { t } = useTranslation()
  const form = useForm({
    resolver: zodResolver(codeSchema),
    defaultValues: { code: '' },
  })

  const onSubmit = form.handleSubmit(async ({ code }) => {
    try {
      const { data } = await api.post<{ reset_token: string }>(
        '/auth/password/verify-code/',
        { email, code },
      )
      onVerified(data.reset_token)
    } catch (error) {
      showApiErrors(error, form)
    }
  })

  return (
    <AuthCard
      title={t('auth.checkEmail')}
      intro={t('auth.codeSent', { email })}
      formState={form.formState}
      onSubmit={onSubmit}
      submitLabel={t('auth.continue')}
      footer={
        <Button variant="secondary" onClick={onBack}>
          {t('auth.newCode')}
        </Button>
      }
    >
      <TextField
        label={t('auth.codeLabel')}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        error={form.formState.errors.code?.message}
        {...form.register('code')}
      />
    </AuthCard>
  )
}

export default CodeStep
