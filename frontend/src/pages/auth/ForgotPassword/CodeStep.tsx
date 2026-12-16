import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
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
      title="Check your email"
      intro={`If ${email} has an account, we sent it a code. It works for 10 minutes.`}
      formState={form.formState}
      onSubmit={onSubmit}
      submitLabel="Continue"
      footer={
        <Button variant="secondary" onClick={onBack}>
          Send a new code
        </Button>
      }
    >
      <TextField
        label="6-digit code"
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
